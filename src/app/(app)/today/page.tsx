"use client";
import { friendlyCourseName } from "@/lib/course-name";
import { CALM_EASE, MOTION } from "@/lib/motion";

import { AnimatedNumber } from "@/components/motion/animated-number";
import { PageHeading } from "@/components/page-heading";
import { GreetingProgress } from "@/components/rewards/greeting-progress";
import { WhatsNext } from "@/components/today/whats-next";
import { WeekStrip } from "@/components/today/week-strip";
import { formatMinutes, usePlan } from "@/lib/plan";
import { openUi } from "@/lib/ui-bus";
import { openAssignment as openAssignmentWindow, openTask as openTaskWindow } from "@/lib/open-item";
import { setAssignmentHidden } from "@/lib/hide-assignment";
import { needsCanvasSubmission } from "@/lib/status";
import { primarySubmissionType } from "@/lib/submission-types";
import { CatchUpFocus, CatchUpRow, lateLabel, type CatchUpItem } from "@/components/today/catch-up";
import { DueStyleContext, dueStyleFor } from "@/components/today/due-style";
import type { StripDay } from "@/components/today/week-strip";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { PushPrompt } from "@/components/push/push-controls";
import { InstallPrompt } from "@/components/install-prompt";
import { InvitePrompt } from "@/components/share/invite-prompt";
import { CanvasHealthAlert } from "@/components/canvas-health-alert";
import { daysUntil, useChristmas } from "@/lib/use-christmas";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { useInboxFeed, feedItemHref, feedKindLabel, markFeedItemOpened } from "@/lib/inbox-feed";
import { useCallback, useMemo, useState, useEffect } from "react";
import { useLinger } from "@/lib/use-linger";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, SlidersHorizontal, Star, Mail, Target } from "@/components/icons";
import { useWorkItems } from "@/lib/use-work-items";
import { workload } from "@/lib/planner";
import { DateTime } from "luxon";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { priorityRank } from "@/components/priority-flag";
import { RowList, FadeSwap, Collapse } from "@/components/motion/presence";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { PlanTomorrowTrigger } from "@/components/plan-tomorrow/plan-tomorrow-dialog";
import { ShareWeekButton } from "@/components/share/share-week";
import { revalidateSoon, useAssignmentActions, useTasks, useMe } from "@/lib/hooks";
import { countDoneThisWeek, countMissing, isMissingLike } from "@/lib/counts";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";

/** Rows gliding into the space a finished row left: a calm ease, no spring
 * overshoot (the old spring made the list bounce). */
const ROW_GLIDE = { layout: { duration: 0.36, ease: CALM_EASE } };


type Row = { kind: "assignment"; item: AssignmentDTO } | { kind: "task"; item: TaskDTO };

// "todo" is This week (the id is kept so saved choices and links still land).
const TODAY_TABS = ["todo", "next", "later", "missing", "completed"];
/** Saved or linked tab names, mapped onto today's tabs (Everything was folded into This week). */
const toTab = (v: string | null | undefined) => (v && TODAY_TABS.includes(v) ? v : "todo");

const HORIZONS = [
  { value: "todo", label: "This week", short: "Week", empty: "" },
  { value: "next", label: "Next week", short: "Next", empty: "Nothing due next week yet." },
  // "later" stays the id (saved choices and links), but it's Everything now.
  { value: "later", label: "Everything", short: "All", empty: "Nothing left to do. You're all caught up." },
] as const;

const dueCache = new Map<string, DateTime>();
/** A due date in the student's timezone, parsed once and reused. */
function dueIn(iso: string | null | undefined, tz: string, utc: boolean): DateTime | null {
  if (!iso) return null;
  const key = `${iso}|${tz}`;
  let dt = dueCache.get(key);
  if (!dt) {
    dt = (utc ? DateTime.fromISO(iso, { zone: "utc" }) : DateTime.fromISO(iso)).setZone(tz);
    if (dueCache.size > 5000) dueCache.clear();
    dueCache.set(key, dt);
  }
  return dt;
}
const dayKeys = new WeakMap<DateTime, string>();
/** "2026-11-17" for a date, cached per DateTime. */
function dayKeyOf(d: DateTime) {
  let k = dayKeys.get(d);
  if (!k) {
    k = d.toISODate() ?? "";
    dayKeys.set(d, k);
  }
  return k;
}

function rowKey(r: Row) {
  return `${r.kind}:${r.item.id}`;
}

export default function TodayPage() {
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions({ excludeHidden: true });
  const { items: planEntries } = usePlan();
  const { items: inboxFeed } = useInboxFeed();
  const newFromTeachers = inboxFeed.filter((i) => i.unread);
  const { tasks, mutate: mutateTasks } = useTasks();
  const { data: me } = useMe();
  // Catch up mode: a snapshot of what's missing, gone through one at a time.
  const [focusItems, setFocusItems] = useState<CatchUpItem[] | null>(null);
  const [tab, setTab] = useState(() => {
    try {
      return toTab(localStorage.getItem("docket-today-tab"));
    } catch {
      return "todo";
    }
  });
  // Links like /today?tab=missing land on that tab.
  const urlTab = useSearchParams().get("tab");
  const [seenUrlTab, setSeenUrlTab] = useState<string | null>(null);
  if (urlTab !== seenUrlTab) {
    setSeenUrlTab(urlTab);
    if (urlTab && (TODAY_TABS.includes(urlTab) || ["next", "later", "everything", "done"].includes(urlTab))) {
      setTab(urlTab === "done" ? "completed" : toTab(urlTab));
    }
  }
  const [groupBy, setGroupBy] = useState<"date" | "class">(() => {
    try {
      return localStorage.getItem("docket-everything-by") === "class" ? "class" : "date";
    } catch {
      return "date";
    }
  });


  const [widgets] = useDashboardWidgets();

  const tz = timezone ?? "America/New_York";
  const now = DateTime.now().setZone(tz);
  const xmas = useChristmas();
  const md = now.toFormat("MM-dd");
  const greeting = xmas.on && md === "12-25" ? "Merry Christmas" : xmas.on && md === "12-24" ? "Merry Christmas Eve" : xmas.on && (md === "12-31" || md === "01-01") ? "Happy New Year" : now.hour < 12 ? "Good morning" : now.hour < 18 ? "Good afternoon" : "Good evening";
  // Christmas mode: a countdown in the date line until the 25th.
  const toXmas = xmas.on && now.month === 12 && now.day < 25 ? 25 - now.day : xmas.on && now.month === 11 ? daysUntil(`${now.year}-12-25`) : 0;
  const firstName = me?.user?.name?.split(" ")[0];

  // Checked-off rows hold their place until you're done with the list.
  const linger = useLinger(assignments, tasks);
  const { listAssignments, listTasks, liveAssignments, liveTasks, release: releaseLinger, wrapAssignment, wrapTask } = linger;

  // Missing tab keeps hidden items visible (grayed out, per AssignmentRow) so
  // they can still be found and unhidden — only the alert banner and the
  // notification count (topbar) should stop surfacing them.
  const missingAll = useMemo(() => listAssignments.filter(isMissingLike), [listAssignments]);
  const missingAlerts = useMemo(() => missingAll.filter((a) => !a.hidden), [missingAll]);

  const starredAssignments = useMemo(() => assignments.filter((a) => a.starred), [assignments]);
  const starredTasks = useMemo(() => tasks.filter((t) => t.starred), [tasks]);
  const starredCount = starredAssignments.length + starredTasks.length;

  const completedThisWeekCount = useMemo(() => countDoneThisWeek(assignments, tasks, tz), [assignments, tasks, tz]);
  const missingCount = useMemo(() => countMissing(assignments), [assignments]);

  const isActive = (a: AssignmentDTO) => a.status !== "completed" && a.status !== "excused";
  const isTaskActive = (t: TaskDTO) => !t.completed;

  // Three plain time buckets. "This week" runs from today through Sunday
  // (undated work lives in Later, never cluttering the week), "Next week" is
  // the following Monday to Sunday, and "Later" is everything after, grouped
  // by week, with undated items at the end. Missing work has its own view.
  const thisWeekEnd = now.endOf("week");
  // Each due date is parsed once (timezone math is the slow part, and these
  // ran for every item on every day of every list on every render).
  const assignmentDue = (a: AssignmentDTO) => dueIn(a.dueAt, tz, true);
  const taskDue = (t: TaskDTO) => dueIn(t.dueAt, tz, false);
  const onDay = (due: DateTime | null, day: DateTime) => !!due && dayKeyOf(due) === dayKeyOf(day);
  const openAssignments = listAssignments.filter((a) => isActive(a) && !isMissingLike(a));
  const openTasks = listTasks.filter(isTaskActive);
  const byPriority = <T extends { priority: AssignmentDTO["priority"] }>(list: T[]) => [...list].sort((x, y) => priorityRank(x.priority) - priorityRank(y.priority));

  type Group = { key: string; title: string; date: string; highlight?: boolean; color?: string; assignments: AssignmentDTO[]; tasks: TaskDTO[] };
  const dayGroups = (from: DateTime, to: DateTime): Group[] => {
    const list: Group[] = [];
    for (let d = from.startOf("day"); d <= to; d = d.plus({ days: 1 })) {
      const isToday = d.hasSame(now, "day");
      const isTomorrow = d.hasSame(now.plus({ days: 1 }), "day");
      const g: Group = {
        key: d.toISODate() ?? d.toString(),
        title: isToday ? "Today" : isTomorrow ? "Tomorrow" : d.toFormat("EEEE"),
        date: d.toFormat(isToday || isTomorrow ? "ccc, LLL d" : "LLL d"),
        highlight: isToday,
        assignments: byPriority(openAssignments.filter((a) => onDay(assignmentDue(a), d))),
        tasks: byPriority(openTasks.filter((t) => onDay(taskDue(t), d))),
      };
      if (g.assignments.length + g.tasks.length) list.push(g);
    }
    return list;
  };
  const thisWeek = dayGroups(now, thisWeekEnd);
  // The week strip: how much is due on each of the next seven days.
  const stripDays: StripDay[] = Array.from({ length: 7 }, (_, i) => {
    const d = now.startOf("day").plus({ days: i });
    const count =
      openAssignments.filter((a) => onDay(assignmentDue(a), d)).length +
      openTasks.filter((t) => { const due = taskDue(t); return !!due && (onDay(due, d) || (i === 0 && due < now.startOf("day"))); }).length;
    return { iso: d.toISODate()!, weekday: d.toFormat("ccc"), day: d.toFormat("d"), count, today: i === 0 };
  });
  function jumpToDay(iso: string) {
    releaseLinger();
    setTab("todo");
    setGroupBy("date");
    // Wait for the list to be on screen, then glide to that day.
    setTimeout(() => document.getElementById(`todo-${iso}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
  }
  // The classic Today (production's tabs): This week, Next week, Later, Everything.
  const nextWeekEnd = thisWeekEnd.plus({ weeks: 1 });
  const nextWeek = dayGroups(thisWeekEnd.plus({ days: 1 }).startOf("day"), nextWeekEnd);
  const later: Group[] = [];
  {
    const weeks = new Map<string, Group>();
    const weekOf = (d: DateTime) => {
      const start = d.startOf("week");
      const key = start.toISODate() ?? "";
      if (!weeks.has(key)) weeks.set(key, { key, title: `Week of ${start.toFormat("LLL d")}`, date: `${start.toFormat("LLL d")} to ${start.endOf("week").toFormat("LLL d")}`, assignments: [], tasks: [] });
      return weeks.get(key)!;
    };
    for (const a of openAssignments) {
      const d = assignmentDue(a);
      if (d && d > nextWeekEnd) weekOf(d).assignments.push(a);
    }
    for (const t of openTasks) {
      const d = taskDue(t);
      if (d && d > nextWeekEnd) weekOf(d).tasks.push(t);
    }
    later.push(...[...weeks.values()].sort((x, y) => x.key.localeCompare(y.key)).map((g) => ({ ...g, assignments: byPriority(g.assignments), tasks: byPriority(g.tasks) })));
    const undatedA = byPriority(openAssignments.filter((a) => !a.dueAt));
    const undatedT = byPriority(openTasks.filter((t) => !t.dueAt));
    if (undatedA.length + undatedT.length) later.push({ key: "undated", title: "No due date", date: "Anytime", assignments: undatedA, tasks: undatedT });
  }
  const groupCount = (gs: Group[]) => gs.reduce((n, g) => n + g.assignments.length + g.tasks.length, 0);

  // "Completed": most recently finished first.
  const completedAssignments = assignments.filter((a) => a.status === "completed");
  const completedTasks = tasks.filter((t) => t.completed);
  const completedRows: Row[] = useMemo(() => {
    const rows: Row[] = [
      ...completedAssignments.map((item): Row => ({ kind: "assignment", item })),
      ...completedTasks.map((item): Row => ({ kind: "task", item })),
    ];
    rows.sort((ra, rb) => {
      const dateA = (ra.kind === "assignment" ? ra.item.completedAt ?? ra.item.submittedAt : ra.item.completedAt) ?? "";
      const dateB = (rb.kind === "assignment" ? rb.item.completedAt ?? rb.item.submittedAt : rb.item.completedAt) ?? "";
      return dateB.localeCompare(dateA);
    });
    return rows;
  }, [completedAssignments, completedTasks]);

  const toggleTask = useCallback(async (id: string, completed: boolean) => {
    function computeUpdated(current: { tasks: TaskDTO[] } | undefined) {
      if (!current) return { tasks: [] };
      // Mirrors the server: marking something done clears its flag/star
      // immediately instead of waiting on revalidation to catch up.
      const clears = completed ? { priority: null, starred: false } : {};
      return { tasks: current.tasks.map((t) => (t.id === id ? { ...t, completed, ...clears } : t)) };
    }
    await mutateTasks(
      async (current) => {
        await fetch(`/api/tasks/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completed }),
        });
        return computeUpdated(current);
      },
      { optimisticData: computeUpdated, rollbackOnError: true, revalidate: false }
    );
    revalidateSoon(mutateTasks);
  }, [mutateTasks]);
  const toggleTaskStar = useCallback(async (id: string, starred: boolean) => {
    await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ starred }),
    });
    mutateTasks();
  }, [mutateTasks]);
  const deleteTask = useCallback(async (id: string) => {
    // Optimistic, so the row starts leaving the instant you click.
    await mutateTasks(
      async (current) => {
        await fetch(`/api/tasks/${id}`, { method: "DELETE" });
        return current ? { tasks: current.tasks.filter((t) => t.id !== id) } : current;
      },
      { optimisticData: (current) => (current ? { tasks: current.tasks.filter((t) => t.id !== id) } : { tasks: [] }), rollbackOnError: true, revalidate: false }
    );
    revalidateSoon(mutateTasks);
  }, [mutateTasks]);
  const updateTask = useCallback(async (id: string, patch: Partial<TaskDTO>) => {
    function computeUpdated(current: { tasks: TaskDTO[] } | undefined) {
      return current ? { tasks: current.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) } : { tasks: [] };
    }
    await mutateTasks(
      async (current) => {
        await fetch(`/api/tasks/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        return computeUpdated(current);
      },
      { optimisticData: computeUpdated, rollbackOnError: true, revalidate: false }
    );
    revalidateSoon(mutateTasks);
  }, [mutateTasks]);

  const completeAssignment = useMemo(() => wrapAssignment(toggleComplete), [wrapAssignment, toggleComplete]);
  const completeTask = useMemo(() => wrapTask(toggleTask), [wrapTask, toggleTask]);
  // Marking a task done from its window lands here, so the row shows done and
  // folds like a check-off from the list (task-detail.tsx).
  useEffect(() => {
    const onComplete = (e: Event) => {
      const id = (e as CustomEvent<{ id: string }>).detail.id;
      if (!liveTasks.has(id)) return;
      e.preventDefault();
      completeTask(id, true);
    };
    window.addEventListener("docket:complete-task", onComplete);
    return () => window.removeEventListener("docket:complete-task", onComplete);
  }, [completeTask, liveTasks]);

  function renderRow(r: Row) {
    const key = rowKey(r);
    const assignment = r.kind === "assignment" ? (liveAssignments.get(r.item.id) ?? r.item) : null;
    const task = r.kind === "task" ? (liveTasks.get(r.item.id) ?? r.item) : null;
    return (
      <motion.div
        key={key}
        layout="position"
        initial={false}
        data-lingering={linger.isHeld(key) || undefined}
        className="today-row"
        // Leaving: fold away (height and fade together) instead of popping
        // out and letting the rest spring into place, which bounced.
        // Leaving: glide right and fade, then the gap closes. Clipping only
        // while leaving: a permanent overflow clip cut the glass card's
        // shadow into a hard rectangle behind its rounded corners.
        exit={{
          transform: "translateX(6px)",
          opacity: 0,
          height: 0,
          overflow: "hidden",
          transition: { transform: { duration: MOTION.exit / 1000, ease: CALM_EASE }, opacity: { duration: MOTION.exit / 1000, ease: CALM_EASE }, height: { duration: MOTION.exit / 1000, ease: CALM_EASE } },
        }}
        transition={ROW_GLIDE}
      >
        {assignment ? (
          <AssignmentRow animateLayout assignment={assignment} timezone={tz} onToggleComplete={completeAssignment} onToggleStar={toggleStar} onUpdated={update} />
        ) : (
          <TaskRow animateLayout task={task!} timezone={tz} onToggleComplete={completeTask} onToggleStar={toggleTaskStar} onDelete={deleteTask} onUpdated={updateTask} />
        )}
      </motion.div>
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1240px] px-4 pt-5 md:px-8 md:pt-7">
        <div className="h-3 w-40 animate-pulse rounded-full bg-overlay-hover" />
        <div className="mt-3 h-9 w-80 max-w-full animate-pulse rounded-full bg-overlay-hover" />
      </div>
    );
  }

  const showStats = widgets.stats && (groupCount(thisWeek) > 0 || missingCount > 0 || completedThisWeekCount > 0);
  // Today's plan (from Plan tonight, or yesterday's Plan tomorrow), in order,
  // skipping anything already done.
  const todayIso = now.toISODate();
  const planRows = planEntries
    .filter((p) => p.plannedFor === todayIso)
    .sort((a, b) => a.position - b.position)
    .map((p) => (p.kind === "assignment" ? { kind: "assignment" as const, item: assignments.find((a) => a.id === p.id) } : { kind: "task" as const, item: tasks.find((t) => t.id === p.id) }))
    .filter((r) => r.item && !(r.kind === "assignment" ? (r.item as AssignmentDTO).status === "completed" : (r.item as TaskDTO).completed)) as ({ kind: "assignment"; item: AssignmentDTO } | { kind: "task"; item: TaskDTO })[];
  // Items without an estimate count as 30 minutes, like the timeline.
  const planMinutes = planRows.reduce((n, r) => n + ((r.item as { estimateMinutes?: number | null }).estimateMinutes ?? 30), 0);

  // The list's three horizons, the way students think about school: this
  // week (today through Sunday), next week, and later (by week, then no
  // date). Each is a tab with its real count; nothing is folded away.
  // Everything: this week day by day, next week day by day, then later weeks
  // and anything with no due date. (Missing has its own tab.)
  const everythingByDate: Group[] = [...thisWeek, ...nextWeek, ...later];
  const horizonByDate: Record<string, Group[]> = { todo: thisWeek, next: nextWeek, later: everythingByDate };
  const byClass = (gs: Group[]): Group[] => {
    const map = new Map<string, Group>();
    const own: TaskDTO[] = [];
    for (const g of gs) {
      for (const a of g.assignments) {
        if (!map.has(a.courseId)) map.set(a.courseId, { key: `c-${a.courseId}`, title: a.course.courseCode ?? a.course.name, date: "", assignments: [], tasks: [], color: a.course.color });
        map.get(a.courseId)!.assignments.push(a);
      }
      for (const t of g.tasks) {
        const cg = t.courseId ? map.get(t.courseId) : undefined;
        if (cg) cg.tasks.push(t);
        else own.push(t);
      }
    }
    const out = [...map.values()].sort((x, y) => x.title.localeCompare(y.title));
    if (own.length) out.push({ key: "own", title: "Your tasks", date: "Not tied to a class", assignments: [], tasks: own });
    return out;
  };
  const horizonGroups = (h: string) => (groupBy === "class" ? byClass(horizonByDate[h]) : horizonByDate[h]);
  const horizonCount: Record<string, number> = { todo: groupCount(thisWeek), next: groupCount(nextWeek), later: groupCount(everythingByDate) };
  const calmDueToday = openAssignments.filter((a) => assignmentDue(a)?.hasSame(now, "day")).length + openTasks.filter((t) => taskDue(t)?.hasSame(now, "day")).length;
  // Past due and not done is missing, your own tasks included.
  const overdueTaskList = openTasks.filter((t) => { const d = taskDue(t); return !!d && d < now.startOf("day"); });
  const missingOpenList = missingAlerts.filter(isActive);
  const calmMissing = missingOpenList.length + overdueTaskList.length;
  // Catch up: every missing thing, right there (no "See all" to find),
  // newest first (the likeliest to still be accepted), then tasks that
  // slipped past their date.
  const catchUpItems: CatchUpItem[] = [
    ...[...missingOpenList]
      .sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""))
      .map((a): CatchUpItem => ({
        kind: "assignment",
        id: a.id,
        title: a.name,
        course: a.course.courseCode ?? a.course.name,
        color: a.course.color,
        due: assignmentDue(a) ?? now,
        needsSubmission: needsCanvasSubmission({ ...a, dueAt: a.dueAt ? new Date(a.dueAt) : null }),
        how: primarySubmissionType(a.submissionTypes)?.label ?? null,
      })),
    ...overdueTaskList.map((t): CatchUpItem => ({ kind: "task", id: t.id, title: t.title, course: null, color: null, due: taskDue(t) ?? now, needsSubmission: false, how: null })),
  ];
  const openCatchUpItem = (item: CatchUpItem) => (item.kind === "assignment" ? openAssignmentWindow(item.id) : openTaskWindow(item.id));
  const finishCatchUpItem = (item: CatchUpItem) => (item.kind === "assignment" ? toggleComplete(item.id, true) : toggleTask(item.id, true));
  const hideCatchUpItem = (item: CatchUpItem) => item.kind === "assignment" && setAssignmentHidden(item.id, item.title, true, update);
  const oldestDue = [...missingOpenList.map((a) => assignmentDue(a)), ...overdueTaskList.map((t) => taskDue(t))].flatMap((d) => (d ? [d] : [])).sort((x, y) => x.toMillis() - y.toMillis())[0];
  const catchUpLine = oldestDue ? (calmMissing === 1 ? lateLabel(oldestDue, now) : `Oldest is ${lateLabel(oldestDue, now)}`) : "";
  // The Missing tab, grouped by class (most missing first), then your tasks.
  const missingByClass = (() => {
    const map = new Map<string, { key: string; title: string; color: string; items: AssignmentDTO[] }>();
    for (const a of missingAll) {
      if (!map.has(a.courseId)) map.set(a.courseId, { key: a.courseId, title: a.course.courseCode ?? a.course.name, color: a.course.color, items: [] });
      map.get(a.courseId)!.items.push(a);
    }
    return [...map.values()].sort((x, y) => y.items.length - x.items.length || x.title.localeCompare(y.title));
  })();
  const sideOthers = planRows.length > 0 || (widgets.starred && starredCount > 0) || newFromTeachers.length > 0;
  const hasSide = sideOthers || (widgets.missingAlerts && calmMissing > 0);

  return (
    <div className="mx-auto w-full max-w-6xl @container/today px-4 pb-10 pt-6 md:px-8 md:pt-8">
        <PageHeading
          className="today-hero"
          eyebrow={toXmas > 0 ? `${now.toFormat("cccc, LLLL d")} · ${toXmas} ${toXmas === 1 ? "day" : "days"} to Christmas` : now.toFormat("cccc, LLLL d")}
          title={<>{greeting}{firstName ? `, ${firstName}` : ""}</>}
          glow
          aside={<GreetingProgress />}
          subtitle={showStats ? (
            <div className="-ml-2 mt-0.5 flex flex-wrap items-center gap-x-1">
              <StatTile value={calmDueToday} label="due today" onClick={() => jumpToDay(stripDays[0].iso)} />
              {calmMissing > 0 && <StatTile value={calmMissing} label="missing" alert onClick={() => { releaseLinger(); setTab("missing"); document.getElementById("today-list")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} />}
              <WorkHours />
              <StatTile value={completedThisWeekCount} label="done this week" onClick={() => setTab("completed")} className="max-sm:hidden" />
            </div>
          ) : undefined}
          actions={<>{widgets.missingAlerts && calmMissing > 0 && <button type="button" onClick={() => setFocusItems(catchUpItems)} className="flex h-9 shrink-0 items-center rounded-full bg-danger px-3.5 text-[14px] font-semibold text-white transition-[filter] hover:brightness-110 @min-[68rem]/today:hidden">Catch up</button>}<PlanTomorrowTrigger /><button type="button" onClick={() => openUi("focus")} title="A timer and calm sound for your next thing" aria-label="Focus timer" className="glass-control flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium text-foreground transition-colors hover:text-accent max-sm:hidden"><Target className="size-3.5" /><span className="max-sm:hidden">Focus timer</span></button><span className="contents max-sm:hidden"><ShareWeekButton /></span><button onClick={() => openUi("customize-today")} aria-label="Customize Today" title="Customize" className="glass-control flex size-9 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground max-sm:hidden"><SlidersHorizontal className="size-4" /></button></>}
        />
        <CatchUpFocus open={!!focusItems} onOpenChange={(v) => !v && setFocusItems(null)} items={focusItems ?? []} now={now} onOpenItem={(item) => { setFocusItems(null); openCatchUpItem(item); }} onDone={finishCatchUpItem} onHide={hideCatchUpItem} />

      {/* Two columns from 68rem of real content width: the work on the left
          (What's next, then the list), and a rail on the right with your
          week at a glance and what needs you (Catch up, plan, starred,
          teachers). The rail is sticky and never runs off the screen. */}
      <div className="mt-4 grid grid-cols-1 gap-5 @min-[68rem]/today:grid-cols-[minmax(0,1fr)_340px] @min-[68rem]/today:items-start">
        <div className="order-1 min-w-0">
        <WhatsNext />
        <div className="mt-4 flex flex-col gap-3 empty:hidden [&>*~*]:hidden">
          <CanvasHealthAlert /><InstallPrompt /><PushPrompt /><InvitePrompt />
        </div>
        <Tabs
          value={tab}
          onValueChange={(v) => {
            releaseLinger();
            setTab(v);
            try {
              localStorage.setItem("docket-today-tab", v);
            } catch {
              // fine: it just won't be remembered
            }
          }}
          id="today-list"
          className="glass relative mt-5 scroll-mt-24 rounded-[var(--radius-xl)] p-2 sm:p-3"
          {...linger.pointerProps}
        >
          {/* Your week lives in one glass card: the tabs, a row of days, then
              each day as a section, the way Things and Reminders do it. */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
          <TabsList data-tour="today-tabs" className="today-tabs max-w-full [&_button]:whitespace-nowrap max-sm:[&_button]:px-2.5 max-sm:[&_button]:text-[13px]">
            {HORIZONS.map((h) => (
              <TabsTrigger key={h.value} value={h.value}>
                <span className="sm:hidden">{h.short}</span><span className="max-sm:hidden">{h.label}</span>
                {horizonCount[h.value] > 0 && <span className="ml-1.5 text-[12px] font-medium tabular-nums text-foreground-subtle">{horizonCount[h.value]}</span>}
              </TabsTrigger>
            ))}
            <TabsTrigger value="missing">
              Missing
              {calmMissing > 0 && <span className="ml-1.5 rounded-full bg-danger/12 px-1.5 text-[11px] font-semibold tabular-nums text-danger">{calmMissing}</span>}
            </TabsTrigger>
            <TabsTrigger value="completed">Done</TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-2">
          {(tab === "todo" || tab === "next" || tab === "later") && (
            <div className="max-sm:hidden">
            <SlidingSegment
              value={groupBy}
              onChange={(v) => {
                releaseLinger();
                setGroupBy(v);
                try {
                  localStorage.setItem("docket-everything-by", v);
                } catch {
                  // fine
                }
              }}
              options={[
                { value: "date" as const, label: <span className="px-0.5 text-[13px]" title="Group by date">Date</span> },
                { value: "class" as const, label: <span className="px-0.5 text-[13px]" title="Group by class">Class</span> },
              ]}
            />
            </div>
          )}
          </div>
          </div>

          {HORIZONS.map((h) => {
            const groups = horizonGroups(h.value);
            return (
            <TabsContent key={h.value} value={h.value} className="mt-1">
              <FadeSwap quiet id={groups.length === 0 ? "empty" : `list-${groupBy}`}>
                {groups.length === 0 && h.value === "todo" ? (
                  <WeekDone
                    finished={completedThisWeekCount}
                    missing={calmMissing}
                    next={horizonCount.next}
                    onNext={() => { releaseLinger(); setTab("next"); }}
                    onCatchUp={() => setFocusItems(catchUpItems)}
                    onFinished={() => setTab("completed")}
                  />
                ) : groups.length === 0 ? (
                  <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
                    <p className="text-[15px] font-medium text-foreground">{h.empty}</p>
                    <button type="button" onClick={() => openUi("new-task")} className="glass-control inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold text-foreground">Add a task</button>
                  </div>
                ) : (
                  <div className="flex flex-col">
                    <AnimatePresence initial={false}>
                      {groups.map((g) => (
                        <motion.section key={g.key} id={`${h.value}-${g.key}`} className="scroll-mt-24" layout="position" initial={{ transform: "translateY(4px)" }} animate={{ transform: "translateY(0)" }} exit={{ height: 0, overflow: "hidden", transition: { duration: MOTION.exit / 1000, ease: CALM_EASE } }} transition={{ ...ROW_GLIDE, transform: { duration: MOTION.content / 1000, ease: CALM_EASE } }}>
                          <div className="relative border-b border-border/70 pb-1 last:border-b-0">
                            <CalmDayHeader title={g.title} date={g.highlight ? "" : /^\d{4}-\d{2}-\d{2}$/.test(g.key) && !g.title.startsWith("Week of") ? DateTime.fromISO(g.key).toFormat(g.title === DateTime.fromISO(g.key).toFormat("cccc") ? "LLL d" : "cccc, LLL d") : g.date} count={g.assignments.length + g.tasks.length} tone={g.highlight ? "accent" : undefined} color={g.color} />
                            <DueStyleContext.Provider value={groupBy === "class" || g.title.startsWith("Week of") || g.key === "undated" ? "full" : dueStyleFor([...g.assignments.map((a) => a.dueAt), ...g.tasks.map((t) => t.dueAt)], tz)}>
                              <RowList className="relative flex flex-col px-1 pb-1">
                                {g.assignments.map((a) => renderRow({ kind: "assignment", item: a }))}
                                {g.tasks.map((t) => renderRow({ kind: "task", item: t }))}
                              </RowList>
                            </DueStyleContext.Provider>
                          </div>
                        </motion.section>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </FadeSwap>
            </TabsContent>
            );
          })}

          <TabsContent value="completed" className="mt-1">
            <FadeSwap quiet id={completedRows.length === 0 ? "empty" : "list"}>
            {completedRows.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-[15px] font-medium text-foreground">Nothing finished yet.</p>
              </div>
            ) : (
              <RowList className="relative flex flex-col p-1">{completedRows.map(renderRow)}</RowList>
            )}
            </FadeSwap>
          </TabsContent>

          <TabsContent value="missing" className="mt-1">
            <FadeSwap quiet id={missingAll.length + overdueTaskList.length === 0 ? "empty" : "list"}>
            {missingAll.length + overdueTaskList.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-[15px] font-medium text-foreground">Nothing missing. Everything is turned in, excused or not due yet.</p>
              </div>
            ) : (
              <div className="flex flex-col">
                <DueStyleContext.Provider value="full">
                  {missingByClass.map((g) => (
                    <section key={g.key} className="border-b border-border/70 pb-1 last:border-b-0">
                      <CalmDayHeader title={g.title} date="" count={g.items.length} color={g.color} />
                      <RowList className="relative flex flex-col px-1 pb-1">{g.items.map((a) => renderRow({ kind: "assignment", item: a }))}</RowList>
                    </section>
                  ))}
                  {overdueTaskList.length > 0 && (
                    <section className="pb-1">
                      <CalmDayHeader title="Your tasks" date="Past their date" count={overdueTaskList.length} />
                      <RowList className="relative flex flex-col px-1 pb-1">{overdueTaskList.map((t) => renderRow({ kind: "task", item: t }))}</RowList>
                    </section>
                  )}
                </DueStyleContext.Provider>
              </div>
            )}
            </FadeSwap>
          </TabsContent>
        </Tabs>
        </div>

        <aside className={cn("side-enter order-2 flex min-h-0 flex-col gap-4 @min-[68rem]/today:sticky @min-[68rem]/today:top-6 @min-[68rem]/today:max-h-[calc(100dvh-3rem)]", !sideOthers && "@max-[68rem]/today:hidden")}>
          <WeekGlance days={stripDays} left={horizonCount.todo} done={completedThisWeekCount} onPick={jumpToDay} />
          <AnimatePresence initial={false}>
          {hasSide && (
          <motion.div key="side" className="lg-fade flex min-h-0 flex-col" initial={{ "--lg-fade": 0, transform: "translateY(6px)" }} animate={{ "--lg-fade": 1, transform: "translateY(0)" }} exit={{ "--lg-fade": 0, transition: { duration: 0.16, ease: CALM_EASE } }} transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}>
          <div className="glass flex min-h-0 flex-col overflow-hidden rounded-[var(--radius-xl)] [&>*+*]:border-t [&>*+*]:border-[var(--hairline)]">
          <AnimatePresence initial={false}>
            {widgets.missingAlerts && calmMissing > 0 && (
              <Collapse key="catch-up" group className="flex min-h-0 flex-col overflow-hidden @max-[68rem]/today:hidden">
                <section className="relative flex min-h-0 flex-1 flex-col">
                  {/* Missing work is meant to be seen: a tinted header with the
                      count and how late the oldest is, and one button to go
                      through it. */}
                  <div className="m-2 mb-1 flex shrink-0 items-center gap-3 rounded-[16px] bg-danger/10 px-3.5 py-3">
                    <span className="text-[30px] font-semibold leading-none tabular-nums tracking-[-0.03em] text-danger">{calmMissing}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold leading-tight text-foreground">missing</span>
                      {catchUpLine && <span className="block truncate text-[12px] text-foreground-muted">{catchUpLine}</span>}
                    </span>
                    <button type="button" onClick={() => setFocusItems(catchUpItems)} className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-danger px-3.5 text-[13px] font-semibold text-white transition-[filter] hover:brightness-110">
                      Catch up
                    </button>
                  </div>
                  {/* All of it. The panel never runs off the screen: this list
                      scrolls inside when it's long. */}
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-1.5">
                    <AnimatePresence initial={false}>
                      {catchUpItems.map((item) => (
                        <Collapse key={`${item.kind}:${item.id}`}>
                          <CatchUpRow item={item} now={now} onOpen={() => openCatchUpItem(item)} onDone={() => finishCatchUpItem(item)} onHide={item.kind === "assignment" ? () => hideCatchUpItem(item) : undefined} />
                        </Collapse>
                      ))}
                    </AnimatePresence>
                  </div>
                </section>
              </Collapse>
            )}
            {planRows.length > 0 && (
              <Collapse key="plan" group className="flex min-h-0 shrink-[0.2] flex-col overflow-hidden">
                <SidePanel
                  tone="accent"
                  icon={<Clock className="size-3.5" />}
                  title={now.hour >= 15 ? "Tonight's plan" : "Today's plan"}
                  count={planRows.length}
                  action={{ label: `About ${formatMinutes(planMinutes)} · Edit`, onClick: () => openUi("plan-tonight") }}
                >
                  <RowList className="flex min-h-[4.25rem] flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain p-1">
                    {planRows.map((r) => (
                      <Collapse key={`${r.kind}:${r.item.id}`}>
                        {r.kind === "assignment" ? (
                          <AssignmentRow compact glideOnMove={false} assignment={r.item} timezone={tz} onToggleComplete={toggleComplete} onToggleStar={toggleStar} onUpdated={update} />
                        ) : (
                          <TaskRow compact glideOnMove={false} task={r.item} timezone={tz} onToggleComplete={toggleTask} onToggleStar={toggleTaskStar} onDelete={deleteTask} onUpdated={updateTask} />
                        )}
                      </Collapse>
                    ))}
                  </RowList>
                </SidePanel>
              </Collapse>
            )}

            {widgets.starred && starredCount > 0 && (
              <Collapse key="starred" group className="flex min-h-0 shrink-[0.2] flex-col overflow-hidden">
                <SidePanel tone="warning" icon={<Star className="size-3.5 fill-current" />} title="Starred" count={starredCount}>
                  <RowList className="flex min-h-[4.25rem] flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain p-1">
                    {starredAssignments.slice(0, 5).map((a) => (
                      <Collapse key={a.id}>
                        <AssignmentRow compact glideOnMove={false} assignment={a} timezone={tz} onToggleComplete={toggleComplete} onToggleStar={toggleStar} onUpdated={update} />
                      </Collapse>
                    ))}
                    {starredTasks.slice(0, 5).map((t) => (
                      <Collapse key={`task:${t.id}`}>
                        <TaskRow compact glideOnMove={false} task={t} timezone={tz} onToggleComplete={toggleTask} onToggleStar={toggleTaskStar} onDelete={deleteTask} onUpdated={updateTask} />
                      </Collapse>
                    ))}
                  </RowList>
                </SidePanel>
              </Collapse>
            )}

            {newFromTeachers.length > 0 && (
              <Collapse key="teacher-updates" group className="flex min-h-0 shrink-[0.25] flex-col overflow-hidden">
                <SidePanel
                  tone="accent"
                  icon={<Mail className="size-3.5" />}
                  title="From your teachers"
                  count={newFromTeachers.length}
                  action={{ label: "Inbox", href: "/inbox" }}
                >
                  <RowList className="flex min-h-[4.25rem] flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain p-1">
                    {newFromTeachers.slice(0, 3).map((i) => (
                      <Collapse key={i.id}>
                        <Link
                          href={feedItemHref(i, "/today")}
                          scroll={false}
                          onClick={() => markFeedItemOpened(i)}
                          className="flex items-start gap-2.5 rounded-[var(--radius-md)] px-3 py-2.5 transition-colors hover:bg-overlay-hover"
                        >
                          <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] font-semibold text-foreground">{i.title}</span>
                            <span className="block truncate text-[12px] text-foreground-muted">
                              {i.kind === "comment" ? `${i.from ?? "Teacher"} commented` : (i.from ?? feedKindLabel(i.kind))}
                              {i.course ? ` · ${friendlyCourseName(i.course.courseCode, i.course.name)}` : ""}
                            </span>
                          </span>
                        </Link>
                      </Collapse>
                    ))}
                  </RowList>
                </SidePanel>
              </Collapse>
            )}

          </AnimatePresence>
          </div>
          </motion.div>
          )}
          </AnimatePresence>
        </aside>
      </div>
    </div>
  );
}

/** The rail's top card: the next seven days (tap one to jump to it in the
 * list) and how much of this week is done, as one filling line. */
function WeekGlance({ days, left, done, onPick }: { days: StripDay[]; left: number; done: number; onPick: (iso: string) => void }) {
  const total = left + done;
  return (
    <section aria-label="Your week" className="glass shrink-0 rounded-[var(--radius-xl)] px-3 pb-3 pt-3.5 @max-[68rem]/today:hidden">
      <div className="flex items-baseline justify-between gap-3 px-1.5">
        <h2 className="text-[14px] font-semibold text-foreground">This week</h2>
        <p className="text-[13px] tabular-nums text-foreground-muted">
          {total === 0 ? "Nothing due" : left === 0 ? "All done" : <><span className="font-semibold text-foreground"><AnimatedNumber value={left} /></span> left · {done} done</>}
        </p>
      </div>
      <div className="mt-2">
        <WeekStrip days={days} onPick={onPick} />
      </div>
      {total > 0 && (
        <div className="mx-1.5 mt-2 h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
          <motion.div className={cn("h-full origin-left rounded-full", left === 0 ? "bg-success" : "bg-accent")} initial={false} animate={{ scaleX: done / total }} transition={{ duration: 0.6, ease: CALM_EASE }} />
        </div>
      )}
    </section>
  );
}

/** "About 6h of work": the next seven days of homework in hours, from
 * each piece's own estimate (or a guess from its kind). Opens the Next two
 * weeks chart, where a heavy day can be spread out. */
function WorkHours() {
  const { items, today } = useWorkItems();
  const minutes = useMemo(() => workload(items, today, 7).reduce((n, d) => n + d.minutes, 0), [items, today]);
  if (minutes < 15) return null;
  const rounded = minutes < 60 ? Math.round(minutes / 5) * 5 : Math.round(minutes / 30) * 30;
  return (
    <button type="button" onClick={() => openUi("planner-workload")} title="Homework in the next 7 days. Tap to see each day." className="flex shrink-0 items-baseline gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-left transition-colors duration-200 hover:bg-overlay-hover">
      <span className="text-[15px] font-semibold tabular-nums tracking-tight text-foreground">{formatMinutes(rounded)}</span>
      <span className="text-[14px] text-foreground-muted">of work<span className="max-sm:hidden"> this week</span></span>
    </button>
  );
}

/** One quiet figure in the greeting: number, then what it counts. Only
 * missing work earns a color. */
function StatTile({ value, label, alert, onClick, className }: { value: number; label: React.ReactNode; alert?: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("flex shrink-0 items-baseline gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-left transition-colors duration-200", alert ? "bg-danger/10 px-2.5 hover:bg-danger/15" : "hover:bg-overlay-hover", className)}
    >

      <span className={cn("text-[15px] font-semibold tabular-nums tracking-tight", alert ? "text-danger" : "text-foreground")}>
        <AnimatedNumber value={value} />
      </span>
      <span className={cn("text-[14px]", alert ? "font-medium text-danger" : "text-foreground-muted")}>{label}</span>
    </button>
  );
}

/** The end of the week: everything due through Sunday is done. A real
 * finish line (the empty list is the reward), with next week one tap away
 * instead of sliding in on its own. */
function WeekDone({ finished, missing, next, onNext, onCatchUp, onFinished }: { finished: number; missing: number; next: number; onNext: () => void; onCatchUp: () => void; onFinished: () => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: CALM_EASE }} className="flex flex-col items-center px-6 pb-10 pt-12 text-center">
      <span className="relative flex size-16 items-center justify-center">
        <motion.span aria-hidden className="absolute inset-0 rounded-full bg-success/15" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5, ease: CALM_EASE }} />
        <svg viewBox="0 0 24 24" className="relative size-8 text-success" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.25, ease: CALM_EASE }} />
        </svg>
      </span>
      <p className="mt-5 text-[24px] font-semibold tracking-[-0.025em] text-foreground">You&apos;re done for the week</p>
      <p className="mt-1.5 max-w-[34ch] text-[15px] leading-relaxed text-foreground-muted">
        {finished > 0 ? `${finished} thing${finished === 1 ? "" : "s"} finished this week. ` : "Nothing left due through Sunday. "}
        {missing > 0 ? `When you're ready, ${missing} missing ${missing === 1 ? "thing is" : "things are"} waiting in Catch up.` : "Enjoy it."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {missing > 0 && (
          <button type="button" onClick={onCatchUp} className="flex h-10 items-center rounded-full bg-danger px-4 text-[14px] font-semibold text-white transition-[filter] hover:brightness-110">
            Catch up on {missing}
          </button>
        )}
        {next > 0 && (
          <button type="button" onClick={onNext} className="glass-control inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-foreground">
            Next week <span className="tabular-nums text-foreground-subtle">{next}</span>
          </button>
        )}
        {finished > 0 && (
          <button type="button" onClick={onFinished} className="inline-flex h-10 items-center rounded-full px-4 text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
            See what you finished
          </button>
        )}
      </div>
    </motion.div>
  );
}

/** A day's heading: the day in words, its date, and a quiet count.
 * No tile, no badge (the greeting already says what day it is). */
function CalmDayHeader({ title, date, count, tone, color }: { title: string; date: string; count: number; tone?: "danger" | "accent"; color?: string }) {
  return (
    <div className="flex items-baseline gap-2 px-3 pb-1 pt-5">
      {color && <span aria-hidden className="size-2.5 shrink-0 self-center rounded-full" style={{ background: color }} />}
      <h3 className={cn("text-[17px] font-semibold leading-tight tracking-[-0.015em]", tone === "danger" ? "text-danger" : tone === "accent" ? "text-accent" : "text-foreground")}>{title}</h3>
      {date && <span className="min-w-0 truncate text-[13px] text-foreground-muted">{date}</span>}
      <span className="ml-auto text-[13px] font-medium tabular-nums text-foreground-subtle">
        <AnimatedNumber value={count} />
      </span>
    </div>
  );
}

const TONES = {
  danger: "var(--danger)",
  warning: "var(--warning)",
  accent: "var(--accent)",
} as const;

function SidePanel({
  tone,
  icon,
  title,
  count,
  action,
  children,
}: {
  tone: keyof typeof TONES;
  icon: React.ReactNode;
  title: string;
  count: number;
  action?: { label: string; onClick?: () => void; href?: string };
  children: React.ReactNode;
}) {
  const color = TONES[tone];
  return (
    <section className="relative flex min-h-0 flex-1 flex-col pb-1">
      <div className="flex shrink-0 items-center gap-2 px-4 pb-1 pt-3.5">
        <span className="flex items-center" style={{ color }}>
          {icon}
        </span>
        <h2 className="text-[14px] font-semibold text-foreground">{title}</h2>
        <span className="text-[13px] font-medium tabular-nums text-foreground-subtle">{count}</span>
        {action &&
          (action.href ? (
            <Link href={action.href} className="ml-auto text-[13px] font-medium text-accent hover:underline">
              {action.label}
            </Link>
          ) : (
            <button type="button" onClick={action.onClick} className="ml-auto text-[13px] font-medium text-accent hover:underline">
              {action.label}
            </button>
          ))}
      </div>
      {children}
    </section>
  );
}
