"use client";
import { friendlyCourseName } from "@/lib/course-name";
import { CALM_EASE, MOTION } from "@/lib/motion";

import { AnimatedNumber } from "@/components/motion/animated-number";
import { WhatsNext } from "@/components/today/whats-next";
import { TodayHero, type HeroFigure } from "@/components/today/today-hero";
import { formatMinutes, usePlan } from "@/lib/plan";
import { openUi } from "@/lib/ui-bus";
import { openAssignment as openAssignmentWindow, openTask as openTaskWindow } from "@/lib/open-item";
import { setAssignmentHidden } from "@/lib/hide-assignment";
import { needsCanvasSubmission } from "@/lib/status";
import { primarySubmissionType } from "@/lib/submission-types";
import { CatchUpFocus, lateLabel, type CatchUpItem } from "@/components/today/catch-up";
import { DueStyleContext, dueStyleFor } from "@/components/today/due-style";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { PushPrompt } from "@/components/push/push-controls";
import { InstallPrompt } from "@/components/install-prompt";
import { InvitePrompt } from "@/components/share/invite-prompt";
import { CanvasHealthAlert } from "@/components/canvas-health-alert";
import { daysUntil, useChristmas } from "@/lib/use-christmas";
import { useCallback, useMemo, useState, useEffect } from "react";
import { useLinger } from "@/lib/use-linger";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronsUpDown } from "@/components/icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useWorkItems } from "@/lib/use-work-items";
import { workload } from "@/lib/planner";
import { DateTime } from "luxon";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { priorityRank } from "@/components/priority-flag";
import { RowList, FadeSwap } from "@/components/motion/presence";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PlanTomorrowTrigger } from "@/components/plan-tomorrow/plan-tomorrow-dialog";
import { revalidateSoon, useAssignmentActions, useTasks, useMe } from "@/lib/hooks";
import { countDoneThisWeek, isMissingLike } from "@/lib/counts";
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
/** The list's one segmented control: the three horizons, then Missing and Done. */
const LIST_TABS = [
  ...HORIZONS.map(({ value, label, short }) => ({ value, label, short })),
  { value: "missing", label: "Missing", short: "Missing" },
  { value: "completed", label: "Done", short: "Done" },
];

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
  const workMinutes = useWorkMinutes();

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

  const completedThisWeekCount = useMemo(() => countDoneThisWeek(assignments, tasks, tz), [assignments, tasks, tz]);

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

  // Today's plan (from Plan tonight, or yesterday's Plan tomorrow), in order,
  // skipping anything already done. It lives in the hero's menu now, and
  // Up next works through it first.
  const todayIso = now.toISODate();
  const planRows = planEntries
    .filter((p) => p.plannedFor === todayIso)
    .map((p) => (p.kind === "assignment" ? (assignments.find((a) => a.id === p.id) as { status?: string; estimateMinutes?: number | null } | undefined) : (tasks.find((t) => t.id === p.id) as { completed?: boolean; estimateMinutes?: number | null } | undefined)))
    .filter((item) => item && !("status" in item && item.status === "completed") && !("completed" in item && item.completed));
  // Items without an estimate count as 30 minutes, like the timeline.
  const planMinutes = planRows.reduce((n, item) => n + (item?.estimateMinutes ?? 30), 0);

  // Everything: this week day by day, next week day by day, then later weeks
  // and anything with no due date. (Missing has its own tab.)
  const everythingByDate: Group[] = [...thisWeek, ...nextWeek, ...later];
  const horizonByDate: Record<string, Group[]> = { todo: thisWeek, next: nextWeek, later: everythingByDate };
  const byClass = (gs: Group[]): Group[] => {
    const map = new Map<string, Group>();
    const own: TaskDTO[] = [];
    for (const g of gs) {
      for (const a of g.assignments) {
        if (!map.has(a.courseId)) map.set(a.courseId, { key: `c-${a.courseId}`, title: friendlyCourseName(a.course.courseCode, a.course.name), date: "", assignments: [], tasks: [], color: a.course.color });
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
  // Catch up: every missing thing, newest first (the likeliest to still be
  // accepted), then tasks that slipped past their date.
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
  const catchUpLine = oldestDue ? (calmMissing === 1 ? lateLabel(oldestDue, now) : `oldest is ${lateLabel(oldestDue, now)}`) : "";
  // The Missing tab, grouped by class (most missing first), then your tasks.
  const missingByClass = (() => {
    const map = new Map<string, { key: string; title: string; color: string; items: AssignmentDTO[] }>();
    for (const a of missingAll) {
      if (!map.has(a.courseId)) map.set(a.courseId, { key: a.courseId, title: friendlyCourseName(a.course.courseCode, a.course.name), color: a.course.color, items: [] });
      map.get(a.courseId)!.items.push(a);
    }
    return [...map.values()].sort((x, y) => y.items.length - x.items.length || x.title.localeCompare(y.title));
  })();

  const pickTab = (v: string) => {
    releaseLinger();
    setTab(v);
    try {
      localStorage.setItem("docket-today-tab", v);
    } catch {
      // fine: it just won't be remembered
    }
  };
  const toList = (v: string) => {
    pickTab(v);
    requestAnimationFrame(() => document.getElementById("today-list")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const pickSort = (v: "date" | "class") => {
    releaseLinger();
    setGroupBy(v);
    try {
      localStorage.setItem("docket-everything-by", v);
    } catch {
      // fine
    }
  };
  // One quiet line: due today, this week's hours of work, and what's done.
  const figures: HeroFigure[] = widgets.stats
    ? [
        { key: "due", label: `${calmDueToday} due today`, onClick: () => jumpToDay(todayIso ?? "") },
        ...(workMinutes ? [{ key: "work", label: <>{formatMinutes(workMinutes)} of work<span className="max-sm:hidden"> this week</span></>, onClick: () => openUi("planner-workload"), title: "Homework in the next 7 days. Tap to see each day." }] : []),
        { key: "done", label: `${completedThisWeekCount} done`, onClick: () => toList("completed"), title: "Finished this week" },
      ]
    : [];
  const listCount = (v: string) => (v === "missing" ? calmMissing : v === "completed" ? completedRows.length : (horizonCount[v] ?? 0));

  return (
    <div className="today-page mx-auto w-full max-w-[760px] px-4 pb-16 pt-5 md:px-6 md:pt-9">
      <TodayHero
        dateLine={now.toFormat("cccc, LLLL d")}
        countdown={toXmas > 0 ? `${toXmas} ${toXmas === 1 ? "day" : "days"} to Christmas` : null}
        greeting={`${greeting}${firstName ? `, ${firstName}` : ""}`}
        figures={figures}
        missing={widgets.missingAlerts ? calmMissing : 0}
        catchUpLine={catchUpLine}
        onCatchUp={() => setFocusItems(catchUpItems)}
        plan={planRows.length ? { count: planRows.length, time: `about ${formatMinutes(planMinutes)}` } : null}
        hour={now.hour}
      />
      <CatchUpFocus open={!!focusItems} onOpenChange={(v) => !v && setFocusItems(null)} items={focusItems ?? []} now={now} onOpenItem={(item) => { setFocusItems(null); openCatchUpItem(item); }} onDone={finishCatchUpItem} onHide={hideCatchUpItem} />
      {/* Plan tonight opens from the hero's menu and Up next; this only listens. */}
      <PlanTomorrowTrigger headless />

      <WhatsNext className="mt-4" />
      <div className="mt-4 flex flex-col empty:hidden">
        <CanvasHealthAlert />
      </div>

      <Tabs
        value={tab}
        onValueChange={pickTab}
        id="today-list"
        className="calm-list glass relative mt-6 scroll-mt-24 rounded-[var(--r-xl)] p-2 sm:p-3"
        {...linger.pointerProps}
      >
        {/* One segmented control for what to show, and the sort tucked into
            a small menu beside it. Only the open view and Missing show a count. */}
        <div className="flex items-center gap-2 px-1 pt-1">
          <TabsList data-tour="today-tabs" className="today-tabs max-w-full [&_button]:whitespace-nowrap max-sm:[&_button]:px-2 max-sm:[&_button]:text-[13px]">
            {LIST_TABS.map((h) => {
              const n = listCount(h.value);
              const showCount = n > 0 && (h.value === tab || h.value === "missing");
              return (
                <TabsTrigger key={h.value} value={h.value}>
                  <span className="sm:hidden">{h.short}</span><span className="max-sm:hidden">{h.label}</span>
                  {showCount && <span className={cn("t-num ml-1.5 text-[12px] font-medium", h.value === "missing" ? "text-danger" : "text-foreground-subtle max-sm:hidden")}>{n}</span>}
                </TabsTrigger>
              );
            })}
          </TabsList>
          {(tab === "todo" || tab === "next" || tab === "later") && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label={`Sort by ${groupBy}`} title="Sort" className="lg-hit ml-auto grid size-9 max-sm:size-8 shrink-0 place-items-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
                  <ChevronsUpDown className="size-[18px]" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuLabel>Sort by</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={groupBy} onValueChange={(v) => pickSort(v === "class" ? "class" : "date")}>
                  <DropdownMenuRadioItem value="date">Date</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="class">Class</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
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
                  onNext={() => pickTab("next")}
                  onCatchUp={() => setFocusItems(catchUpItems)}
                  onFinished={() => pickTab("completed")}
                />
              ) : groups.length === 0 ? (
                <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
                  <p className="text-[16px] font-medium text-foreground">{h.empty}</p>
                  <button type="button" onClick={() => openUi("new-task")} className="glass-control inline-flex h-10 items-center rounded-full px-4 text-[14px] font-semibold text-foreground">Add a task</button>
                </div>
              ) : (
                <div className="flex flex-col">
                  <AnimatePresence initial={false}>
                    {groups.map((g) => (
                      <motion.section key={g.key} id={`${h.value}-${g.key}`} className="scroll-mt-24" layout="position" initial={{ transform: "translateY(4px)" }} animate={{ transform: "translateY(0)" }} exit={{ height: 0, overflow: "hidden", transition: { duration: MOTION.exit / 1000, ease: CALM_EASE } }} transition={{ ...ROW_GLIDE, transform: { duration: MOTION.content / 1000, ease: CALM_EASE } }}>
                        <div className="relative pb-2">
                          <CalmDayHeader title={g.title} date={g.highlight ? "" : /^\d{4}-\d{2}-\d{2}$/.test(g.key) && !g.title.startsWith("Week of") ? DateTime.fromISO(g.key).toFormat(g.title === DateTime.fromISO(g.key).toFormat("cccc") ? "LLL d" : "cccc, LLL d") : g.date} count={g.assignments.length + g.tasks.length} tone={g.highlight ? "accent" : undefined} color={g.color} />
                          <DueStyleContext.Provider value={groupBy === "class" || g.title.startsWith("Week of") || g.key === "undated" ? "full" : dueStyleFor([...g.assignments.map((a) => a.dueAt), ...g.tasks.map((t) => t.dueAt)], tz)}>
                            <RowList className="relative flex flex-col">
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
              <p className="text-[16px] font-medium text-foreground">Nothing finished yet.</p>
            </div>
          ) : (
            <RowList className="relative flex flex-col pt-2">{completedRows.map(renderRow)}</RowList>
          )}
          </FadeSwap>
        </TabsContent>

        <TabsContent value="missing" className="mt-1">
          <FadeSwap quiet id={missingAll.length + overdueTaskList.length === 0 ? "empty" : "list"}>
          {missingAll.length + overdueTaskList.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-[16px] font-medium text-foreground">Nothing missing. Everything is turned in, excused or not due yet.</p>
            </div>
          ) : (
            <div className="flex flex-col">
              {calmMissing > 0 && (
                <div className="flex justify-start px-3 pt-3">
                  <button type="button" onClick={() => setFocusItems(catchUpItems)} className="flex h-9 items-center rounded-full bg-danger px-4 text-[14px] font-semibold text-white transition-[filter] hover:brightness-110">
                    Catch up on {calmMissing}
                  </button>
                </div>
              )}
              <DueStyleContext.Provider value="full">
                {missingByClass.map((g) => (
                  <section key={g.key} className="pb-2">
                    <CalmDayHeader title={g.title} date="" count={g.items.length} color={g.color} />
                    <RowList className="relative flex flex-col">{g.items.map((a) => renderRow({ kind: "assignment", item: a }))}</RowList>
                  </section>
                ))}
                {overdueTaskList.length > 0 && (
                  <section className="pb-2">
                    <CalmDayHeader title="Your tasks" date="Past their date" count={overdueTaskList.length} />
                    <RowList className="relative flex flex-col">{overdueTaskList.map((t) => renderRow({ kind: "task", item: t }))}</RowList>
                  </section>
                )}
              </DueStyleContext.Provider>
            </div>
          )}
          </FadeSwap>
        </TabsContent>
      </Tabs>
      {/* Nudges (install, notifications, invite) wait under the list, one at a time. */}
      <div className="mt-4 flex flex-col gap-3 empty:hidden [&>*~*]:hidden">
        <InstallPrompt /><PushPrompt /><InvitePrompt />
      </div>
    </div>
  );
}

/** "About 6h of work": the next seven days of homework in minutes, from
 * each piece's own estimate (or a guess from its kind), rounded so it reads
 * calmly. Null under 15 minutes. */
function useWorkMinutes() {
  const { items, today } = useWorkItems();
  const minutes = useMemo(() => workload(items, today, 7).reduce((n, d) => n + d.minutes, 0), [items, today]);
  if (minutes < 15) return null;
  return minutes < 60 ? Math.round(minutes / 5) * 5 : Math.round(minutes / 30) * 30;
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
    <div className="flex items-baseline gap-2 px-3 pb-1.5 pt-5">
      {color && <span aria-hidden className="size-2.5 shrink-0 self-center rounded-full" style={{ background: color }} />}
      <h3 className={cn("min-w-0 truncate text-[20px] font-semibold leading-tight tracking-[-0.02em]", tone === "danger" ? "text-danger" : tone === "accent" ? "text-accent" : "text-foreground")}>{title}</h3>
      {date && <span className="shrink-0 text-[14px] text-foreground-muted">{date}</span>}
      <span className="t-num ml-auto shrink-0 text-[14px] font-medium text-foreground-subtle">
        <AnimatedNumber value={count} />
      </span>
    </div>
  );
}
