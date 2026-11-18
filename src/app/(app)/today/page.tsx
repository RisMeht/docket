"use client";
import { CALM_EASE, MOTION, CALM_TRANSITION } from "@/lib/motion";

import { AnimatedNumber } from "@/components/motion/animated-number";
import { PageHeading } from "@/components/page-heading";
import { UpNext } from "@/components/today/up-next";
import { formatMinutes, usePlan } from "@/lib/plan";
import { openUi } from "@/lib/ui-bus";
import { DueStyleContext, dueStyleFor } from "@/components/today/due-style";
import { WeekProgress } from "@/components/today/week-progress";
import { WeekStrip, type StripDay } from "@/components/today/week-strip";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { PushPrompt } from "@/components/push/push-controls";
import { InstallPrompt } from "@/components/install-prompt";
import { CanvasHealthAlert } from "@/components/canvas-health-alert";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { useInboxFeed, feedItemHref, feedKindLabel, markFeedItemOpened } from "@/lib/inbox-feed";
import { useCallback, useMemo, useState, useEffect } from "react";
import { useLinger } from "@/lib/use-linger";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Clock, SlidersHorizontal, Star, Mail } from "@/components/icons";
import { DateTime } from "luxon";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { priorityRank } from "@/components/priority-flag";
import { RowList, FadeSwap, Collapse } from "@/components/motion/presence";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { GreetingProgress } from "@/components/rewards/greeting-progress";
import { PlanTomorrowTrigger } from "@/components/plan-tomorrow/plan-tomorrow-dialog";
import { ShareWeekButton } from "@/components/share/share-week";
import { InvitePrompt } from "@/components/share/invite-prompt";
import { useAssignmentActions, useTasks, useMe } from "@/lib/hooks";
import { countDoneThisWeek, countMissing, isMissingLike } from "@/lib/counts";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";
import { useUiStyle } from "@/lib/appearance-prefs";

/** Rows gliding into the space a finished row left: a calm ease, no spring
 * overshoot (the old spring made the list bounce). */
const ROW_GLIDE = { layout: { duration: 0.36, ease: CALM_EASE } };


type Row = { kind: "assignment"; item: AssignmentDTO } | { kind: "task"; item: TaskDTO };

const TODAY_TABS = ["todo", "missing", "completed"];
/** How many missing items To do previews before "See all". */
const MISSING_PREVIEW = 3;
/** Refined: how many days show before the rest folds under "Later". */
const CALM_DAYS = 7;
/** How many days To do lists one by one before grouping by week. */
const DAY_HORIZON = 14;
/** Old tab names (This week, Next week, Later, Everything) all live in To do now. */
const toTab = (v: string | null | undefined) => (v === "missing" || v === "completed" ? v : "todo");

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
  // Refined style: one calm column (Missing inside the list, a week ahead,
  // the rest folded away). Original keeps the full layout.
  const refined = useUiStyle() === "refined";
  const [allMissing, setAllMissing] = useState(false);
  const [showLater, setShowLater] = useState(false);
  const [tab, setTab] = useState(() => {
    try {
      return toTab(localStorage.getItem("docket-today-tab"));
    } catch {
      return "todo";
    }
  });
  // New (one card) or Classic (the old tabs). Remembered on this device.
  const [view, setView] = useState<"card" | "classic">(() => {
    try {
      return localStorage.getItem("docket-today-view") === "classic" ? "classic" : "card";
    } catch {
      return "card";
    }
  });
  const [classicTab, setClassicTab] = useState(() => {
    try {
      return localStorage.getItem("docket-today-tab-classic") ?? "todo";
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
      setClassicTab(urlTab === "done" ? "completed" : urlTab);
    }
  }
  function chooseView(next: "card" | "classic") {
    releaseLinger();
    setView(next);
    try { localStorage.setItem("docket-today-view", next); } catch {}
  }
  // Customize > Today can switch the layout too (it's tucked away there in
  // the Refined style).
  useEffect(() => {
    const onPick = (e: Event) => {
      const next = (e as CustomEvent<"card" | "classic">).detail;
      if (next === "card" || next === "classic") setView(next);
    };
    window.addEventListener("docket:today-view", onPick);
    return () => window.removeEventListener("docket:today-view", onPick);
  }, []);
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
  const greeting = now.hour < 12 ? "Good morning" : now.hour < 18 ? "Good afternoon" : "Good evening";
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
  const assignmentDue = (a: AssignmentDTO) => (a.dueAt ? DateTime.fromISO(a.dueAt, { zone: "utc" }).setZone(tz) : null);
  const taskDue = (t: TaskDTO) => (t.dueAt ? DateTime.fromISO(t.dueAt).setZone(tz) : null);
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
        assignments: byPriority(openAssignments.filter((a) => assignmentDue(a)?.hasSame(d, "day"))),
        tasks: byPriority(openTasks.filter((t) => taskDue(t)?.hasSame(d, "day"))),
      };
      if (g.assignments.length + g.tasks.length) list.push(g);
    }
    return list;
  };
  const thisWeek = dayGroups(now, thisWeekEnd);
  // This week's scorecard (live items, so it moves the instant you check one).
  // Done: anything due this week (Mon to Sun) that's finished. Left: missing
  // work due this week plus everything due from today through Sunday.
  const weekStart = now.startOf("week");
  const weekEndAt = now.endOf("week");
  const inWeek = (d: DateTime | null) => !!d && d >= weekStart && d <= weekEndAt;
  const weekAssignments = [...liveAssignments.values()].filter((a) => !a.hidden && inWeek(assignmentDue(a)));
  const weekTasks = [...liveTasks.values()].filter((t) => inWeek(taskDue(t)));
  const weekDone = weekAssignments.filter((a) => !isActive(a)).length + weekTasks.filter((t) => t.completed).length;
  const today0 = now.startOf("day");
  const weekLeft = weekAssignments.filter((a) => isActive(a) && (isMissingLike(a) || (assignmentDue(a) ?? now) >= today0)).length + weekTasks.filter((t) => !t.completed).length;
  const weekTotal = weekDone + weekLeft;
  // Everything still to do, in one organized list: by date (missing first,
  // then today, tomorrow, the rest of this week, next week, later, no date)
  // or by class (each class's work in due order, own tasks at the end).
  const everything: Group[] = (() => {
    const dueKey = (d: DateTime | null) => (d ? d.toMillis() : Number.MAX_SAFE_INTEGER);
    const sortA = (list: AssignmentDTO[]) => [...list].sort((x, y) => dueKey(assignmentDue(x)) - dueKey(assignmentDue(y)) || priorityRank(x.priority) - priorityRank(y.priority));
    const sortT = (list: TaskDTO[]) => [...list].sort((x, y) => dueKey(taskDue(x)) - dueKey(taskDue(y)) || priorityRank(x.priority) - priorityRank(y.priority));
    const missingOpen = missingAll.filter((a) => isActive(a) && !a.hidden);
    if (groupBy === "class") {
      const byCourse = new Map<string, Group & { color?: string }>();
      for (const a of [...missingOpen, ...openAssignments]) {
        const id = a.courseId;
        if (!byCourse.has(id)) byCourse.set(id, { key: `c-${id}`, title: a.course.courseCode ?? a.course.name, date: a.course.courseCode && a.course.name !== a.course.courseCode ? a.course.name : "", assignments: [], tasks: [], color: a.course.color });
        byCourse.get(id)!.assignments.push(a);
      }
      const ownTasks: TaskDTO[] = [];
      for (const t of openTasks) {
        const g = t.courseId ? byCourse.get(t.courseId) : undefined;
        if (g) g.tasks.push(t);
        else ownTasks.push(t);
      }
      const out = [...byCourse.values()].sort((x, y) => x.title.localeCompare(y.title)).map((g) => ({ ...g, assignments: sortA(g.assignments), tasks: sortT(g.tasks) }));
      if (ownTasks.length) out.push({ key: "own", title: "Your tasks", date: "Not tied to a class", assignments: [], tasks: sortT(ownTasks) });
      return out;
    }
    // Day by day for the next two weeks (Today, Tomorrow, then each day by
    // name), so a student sees exactly what lands when. After that, one
    // group per week, then anything with no due date.
    const out: Group[] = [];
    // Tasks that slipped past their date sit with Today so they aren't lost
    // (in Refined they're missing, like any past-due work that isn't done).
    const overdueTasks = openTasks.filter((t) => { const d = taskDue(t); return !!d && d < now.startOf("day"); });
    if (missingOpen.length || (refined && overdueTasks.length)) out.push({ key: "missing", title: "Missing", date: "Past due, not done yet", assignments: sortA(missingOpen), tasks: refined ? sortT(overdueTasks) : [] });
    const horizon = now.startOf("day").plus({ days: DAY_HORIZON });
    for (let i = 0; i < DAY_HORIZON; i++) {
      const d = now.startOf("day").plus({ days: i });
      const as = openAssignments.filter((a) => assignmentDue(a)?.hasSame(d, "day"));
      const ts = [...openTasks.filter((t) => taskDue(t)?.hasSame(d, "day")), ...(i === 0 && !refined ? overdueTasks : [])];
      if (!as.length && !ts.length) continue;
      out.push({
        key: d.toISODate()!,
        title: i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toFormat("cccc"),
        date: d.toFormat(i < 2 ? "ccc, LLL d" : "LLL d"),
        highlight: i === 0,
        assignments: sortA(as),
        tasks: sortT(ts),
      });
    }
    const weeks = new Map<string, Group>();
    const weekOf = (d: DateTime) => {
      const start = d.startOf("week");
      const key = `w-${start.toISODate()}`;
      if (!weeks.has(key)) weeks.set(key, { key, title: `Week of ${start.toFormat("LLL d")}`, date: "", assignments: [], tasks: [] });
      return weeks.get(key)!;
    };
    for (const a of openAssignments) { const d = assignmentDue(a); if (d && d >= horizon) weekOf(d).assignments.push(a); }
    for (const t of openTasks) { const d = taskDue(t); if (d && d >= horizon) weekOf(d).tasks.push(t); }
    out.push(...[...weeks.values()].sort((x, y) => x.key.localeCompare(y.key)).map((g) => ({ ...g, assignments: sortA(g.assignments), tasks: sortT(g.tasks) })));
    const undatedA = openAssignments.filter((a) => !a.dueAt);
    const undatedT = openTasks.filter((t) => !t.dueAt);
    if (undatedA.length + undatedT.length) out.push({ key: "none", title: "No due date", date: "Anytime", assignments: sortA(undatedA), tasks: sortT(undatedT) });
    return out;
  })();
  // The week strip: how much is due on each of the next seven days.
  const stripDays: StripDay[] = Array.from({ length: 7 }, (_, i) => {
    const d = now.startOf("day").plus({ days: i });
    const count =
      openAssignments.filter((a) => assignmentDue(a)?.hasSame(d, "day")).length +
      openTasks.filter((t) => { const due = taskDue(t); return !!due && (due.hasSame(d, "day") || (i === 0 && due < now.startOf("day"))); }).length;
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
  // Everything still to do, in one organized list: by date (missing first,
  // then today, tomorrow, the rest of this week, next week, later, no date)
  // or by class (each class's work in due order, own tasks at the end).
  const classicEverything: Group[] = (() => {
    const dueKey = (d: DateTime | null) => (d ? d.toMillis() : Number.MAX_SAFE_INTEGER);
    const sortA = (list: AssignmentDTO[]) => [...list].sort((x, y) => dueKey(assignmentDue(x)) - dueKey(assignmentDue(y)) || priorityRank(x.priority) - priorityRank(y.priority));
    const sortT = (list: TaskDTO[]) => [...list].sort((x, y) => dueKey(taskDue(x)) - dueKey(taskDue(y)) || priorityRank(x.priority) - priorityRank(y.priority));
    const missingOpen = missingAll.filter((a) => isActive(a));
    if (groupBy === "class") {
      const byCourse = new Map<string, Group & { color?: string }>();
      for (const a of [...missingOpen, ...openAssignments]) {
        const id = a.courseId;
        if (!byCourse.has(id)) byCourse.set(id, { key: `c-${id}`, title: a.course.courseCode ?? a.course.name, date: a.course.courseCode && a.course.name !== a.course.courseCode ? a.course.name : "", assignments: [], tasks: [], color: a.course.color });
        byCourse.get(id)!.assignments.push(a);
      }
      const ownTasks: TaskDTO[] = [];
      for (const t of openTasks) {
        const g = t.courseId ? byCourse.get(t.courseId) : undefined;
        if (g) g.tasks.push(t);
        else ownTasks.push(t);
      }
      const out = [...byCourse.values()].sort((x, y) => x.title.localeCompare(y.title)).map((g) => ({ ...g, assignments: sortA(g.assignments), tasks: sortT(g.tasks) }));
      if (ownTasks.length) out.push({ key: "own", title: "Your tasks", date: "Not tied to a class", assignments: [], tasks: sortT(ownTasks) });
      return out;
    }
    const buckets: { key: string; title: string; date: string; highlight?: boolean; test: (d: DateTime | null) => boolean }[] = [
      { key: "today", title: "Today", date: now.toFormat("ccc, LLL d"), highlight: true, test: (d) => !!d && d.hasSame(now, "day") },
      { key: "tomorrow", title: "Tomorrow", date: now.plus({ days: 1 }).toFormat("ccc, LLL d"), test: (d) => !!d && d.hasSame(now.plus({ days: 1 }), "day") },
      { key: "week", title: "Later this week", date: `Through ${thisWeekEnd.toFormat("ccc")}`, test: (d) => !!d && d > now.plus({ days: 1 }).endOf("day") && d <= thisWeekEnd },
      { key: "next", title: "Next week", date: `${thisWeekEnd.plus({ days: 1 }).toFormat("LLL d")} to ${nextWeekEnd.toFormat("LLL d")}`, test: (d) => !!d && d > thisWeekEnd && d <= nextWeekEnd },
      { key: "later", title: "Later", date: `After ${nextWeekEnd.toFormat("LLL d")}`, test: (d) => !!d && d > nextWeekEnd },
      { key: "none", title: "No due date", date: "Anytime", test: (d) => !d },
    ];
    const out: Group[] = [];
    if (missingOpen.length) out.push({ key: "missing", title: "Missing", date: "Past due, not turned in", assignments: sortA(missingOpen), tasks: [] });
    // Tasks that slipped past their date sit with "Today" so they aren't lost.
    const overdueTasks = openTasks.filter((t) => { const d = taskDue(t); return !!d && d < now.startOf("day"); });
    for (const b of buckets) {
      const as = openAssignments.filter((a) => b.test(assignmentDue(a)));
      const ts = [...openTasks.filter((t) => b.test(taskDue(t))), ...(b.key === "today" ? overdueTasks : [])];
      if (as.length + ts.length) out.push({ key: b.key, title: b.title, date: b.date, highlight: b.highlight, assignments: sortA(as), tasks: sortT(ts) });
    }
    return out;
  })();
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
      { optimisticData: computeUpdated, rollbackOnError: true, revalidate: true }
    );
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
      { optimisticData: (current) => (current ? { tasks: current.tasks.filter((t) => t.id !== id) } : { tasks: [] }), rollbackOnError: true, revalidate: true }
    );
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
      { optimisticData: computeUpdated, rollbackOnError: true, revalidate: true }
    );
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
  const missingPreview = missingAlerts.slice(0, 5);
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
  const hasSide = planRows.length > 0 || (!refined && widgets.missingAlerts && missingAlerts.length > 0) || (widgets.starred && starredCount > 0) || newFromTeachers.length > 0;

  // Refined: the next week day by day, everything after it folded under one
  // "Later" row (opened on demand, or right away when the week is empty).
  const calmSplit = refined && groupBy === "date";
  const laterFrom = now.startOf("day").plus({ days: CALM_DAYS }).toISODate()!;
  const isNear = (g: Group) => g.key === "missing" || (/^\d{4}-\d{2}-\d{2}$/.test(g.key) && g.key < laterFrom);
  const nearGroups = calmSplit ? everything.filter(isNear) : everything;
  const laterCount = calmSplit ? groupCount(everything.filter((g) => !isNear(g))) : 0;
  const shownGroups = calmSplit && !showLater && nearGroups.length > 0 ? nearGroups : everything;
  const activeTab = refined && tab === "missing" ? "todo" : tab;
  const calmDueToday = openAssignments.filter((a) => assignmentDue(a)?.hasSame(now, "day")).length + openTasks.filter((t) => taskDue(t)?.hasSame(now, "day")).length;
  const calmMissing = missingAlerts.filter(isActive).length + openTasks.filter((t) => { const d = taskDue(t); return !!d && d < now.startOf("day"); }).length;

  return (
    <div className="mx-auto w-full max-w-6xl @container/today px-4 pb-10 pt-6 md:px-8 md:pt-8">

      {/* Two columns need 720 + 32 + 330 = 1082px of actual content
          space. Keep a useful main column before introducing the side panel;
          the sidebar and browser zoom are already reflected by this container. */}
      <div className={cn("grid grid-cols-1 gap-8 @min-[68rem]/today:items-start", hasSide && "@min-[68rem]/today:grid-cols-[minmax(0,720px)_330px] @min-[68rem]/today:justify-between")}>
        <AnimatePresence initial={false} mode="popLayout">
        {hasSide && (
        <motion.aside
          key="side"
          initial={{ transform: "translateX(12px)" }}
          animate={{ transform: "translateX(0)" }}
          // Leaves quickly so the main column isn't sliding back under it.
          exit={{ opacity: 0, transform: "translateX(12px)", transition: { duration: 0.16, ease: CALM_EASE } }}
          transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
          // side-enter: its cards fade in just after the main column starts
          // moving aside, instead of landing on top of it (Oct 28 recording).
          className="side-enter order-2 flex flex-col @min-[68rem]/today:sticky @min-[68rem]/today:top-6"
        >
          <AnimatePresence initial={false}>
            {planRows.length > 0 && (
              <Collapse key="plan" group className="pb-5">
                <SidePanel
                  tone="accent"
                  icon={<Clock className="size-3.5" />}
                  title={now.hour >= 15 ? "Tonight's plan" : "Today's plan"}
                  count={planRows.length}
                  action={{ label: `About ${formatMinutes(planMinutes)} · Edit`, onClick: () => openUi("plan-tonight") }}
                >
                  <RowList className="flex flex-col gap-0.5 p-1">
                    {planRows.map((r) => (
                      <Collapse key={`${r.kind}:${r.item.id}`}>
                        {r.kind === "assignment" ? (
                          <AssignmentRow compact glideOnMove={false} assignment={r.item} timezone={tz} onToggleComplete={toggleComplete} onToggleStar={toggleStar} onUpdated={update} />
                        ) : (
                          <TaskRow glideOnMove={false} task={r.item} timezone={tz} onToggleComplete={toggleTask} onToggleStar={toggleTaskStar} onDelete={deleteTask} onUpdated={updateTask} />
                        )}
                      </Collapse>
                    ))}
                  </RowList>
                </SidePanel>
              </Collapse>
            )}

            {!refined && widgets.missingAlerts && missingAlerts.length > 0 && (
              <Collapse key="missing-alerts" group className="pb-5">
                <SidePanel
                  tone="danger"
                  icon={<AlertTriangle className="size-3.5" />}
                  title="Needs attention"
                  count={missingAlerts.length}
                  action={missingAlerts.length > missingPreview.length ? { label: "See all", onClick: () => setTab("missing") } : undefined}
                >
                  <RowList className="flex flex-col gap-0.5 p-1">
                    {missingPreview.map((a) => (
                      <Collapse key={a.id}>
                        <AssignmentRow compact glideOnMove={false} assignment={a} timezone={tz} onToggleComplete={toggleComplete} onToggleStar={toggleStar} onUpdated={update} />
                      </Collapse>
                    ))}
                  </RowList>
                </SidePanel>
              </Collapse>
            )}

            {widgets.starred && starredCount > 0 && (
              <Collapse key="starred" group className="pb-5">
                <SidePanel tone="warning" icon={<Star className="size-3.5 fill-current" />} title="Starred" count={starredCount}>
                  <RowList className="flex flex-col gap-0.5 p-1">
                    {starredAssignments.slice(0, 5).map((a) => (
                      <Collapse key={a.id}>
                        <AssignmentRow compact glideOnMove={false} assignment={a} timezone={tz} onToggleComplete={toggleComplete} onToggleStar={toggleStar} onUpdated={update} />
                      </Collapse>
                    ))}
                    {starredTasks.slice(0, 5).map((t) => (
                      <Collapse key={`task:${t.id}`}>
                        <TaskRow glideOnMove={false} task={t} timezone={tz} onToggleComplete={toggleTask} onToggleStar={toggleTaskStar} onDelete={deleteTask} onUpdated={updateTask} />
                      </Collapse>
                    ))}
                  </RowList>
                </SidePanel>
              </Collapse>
            )}

            {newFromTeachers.length > 0 && (
              <Collapse key="teacher-updates" group className="pb-5">
                <SidePanel
                  tone="accent"
                  icon={<Mail className="size-3.5" />}
                  title="From your teachers"
                  count={newFromTeachers.length}
                  action={{ label: "Inbox", href: "/inbox" }}
                >
                  <RowList className="flex flex-col gap-0.5 p-1">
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
                              {i.course ? ` · ${i.course.courseCode ?? i.course.name}` : ""}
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
        </motion.aside>
        )}
        </AnimatePresence>

        <motion.div
          layout="position"
          transition={{ ...CALM_TRANSITION }}
          className={cn("order-1 w-full min-w-0 @min-[68rem]/today:max-w-[720px]", !hasSide && "@min-[68rem]/today:mx-auto")}
        >
        <PageHeading
          eyebrow={now.toFormat("cccc, LLLL d")}
          title={<>{greeting}{firstName ? `, ${firstName}` : ""}</>}
          subtitle={showStats && refined ? (
            <div className="-ml-2 mt-0.5 flex flex-wrap items-center gap-x-1">
              <StatTile value={calmDueToday} label="due today" onClick={() => jumpToDay(stripDays[0].iso)} />
              {calmMissing > 0 && <StatTile value={calmMissing} label="missing" alert onClick={() => { setAllMissing(true); jumpToDay("missing"); }} />}
              <StatTile value={completedThisWeekCount} label={<><span className="sm:hidden">done</span><span className="max-sm:hidden">done this week</span></>} onClick={() => setTab("completed")} />
            </div>
          ) : showStats ? (
            <div className="-ml-2 mt-0.5 flex flex-wrap items-center gap-x-1">
              <StatTile value={groupCount(thisWeek)} label="due this week" onClick={() => setTab("todo")} />
              <StatTile value={missingCount} label="missing" alert={missingCount > 0} onClick={() => setTab("missing")} />
              <StatTile value={completedThisWeekCount} label="done" onClick={() => setTab("completed")} />
            </div>
          ) : undefined}
          aside={<div className="refined:hidden"><GreetingProgress /></div>}
          actions={<><PlanTomorrowTrigger /><span className="contents refined:max-sm:hidden"><ShareWeekButton /></span><button onClick={() => openUi("customize-today")} aria-label="Customize Today" title="Customize" className="glass-control flex size-9 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground refined:max-sm:hidden"><SlidersHorizontal className="size-4" /></button></>}
        />
        <UpNext />
        <div className="mt-4 flex flex-col gap-3 empty:hidden refined:[&>*~*]:hidden">
          <CanvasHealthAlert /><InstallPrompt /><PushPrompt /><InvitePrompt />
        </div>
{view === "classic" ? (
        <Tabs
          value={classicTab}
          onValueChange={(v) => {
            releaseLinger();
            setClassicTab(v);
            try {
              localStorage.setItem("docket-today-tab-classic", v);
            } catch {
              // fine: it just won't be remembered
            }
          }}
          className="mt-6"
          {...linger.pointerProps}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList className="today-tabs max-w-full [&_button]:whitespace-nowrap max-sm:[&_button]:px-2.5 max-sm:[&_button]:text-[13px]">
            <TabsTrigger value="todo"><span className="sm:hidden">Week</span><span className="max-sm:hidden">This week</span></TabsTrigger>
            <TabsTrigger value="next"><span className="sm:hidden">Next</span><span className="max-sm:hidden">Next week</span></TabsTrigger>
            <TabsTrigger value="later">Later</TabsTrigger>
            <TabsTrigger value="everything"><span className="sm:hidden">All</span><span className="max-sm:hidden">Everything</span></TabsTrigger>
            {/* Always there (it used to appear only while open, so it popped
                in and out of the bar). */}
            <TabsTrigger value="missing">
              Missing
              {missingCount > 0 && <span className="ml-1.5 rounded-full bg-danger/12 px-1.5 text-[11px] font-semibold tabular-nums text-danger">{missingCount}</span>}
            </TabsTrigger>
            <TabsTrigger value="completed">Done</TabsTrigger>
          </TabsList>
          <ViewSwitch view={view} onChange={chooseView} />
          </div>

          {(
            [
              { value: "todo", groups: thisWeek, empty: "Nothing else due this week." },
              { value: "next", groups: nextWeek, empty: "Nothing due next week yet." },
              { value: "later", groups: later, empty: "Nothing further out." },
              { value: "everything", groups: classicEverything, empty: "You're all caught up. Nothing left to do." },
            ] as const
          ).map(({ value, groups, empty }) => (
            <TabsContent key={value} value={value} className="mt-5">
              {value === "everything" && (
                <div className="glass-lite mb-4 flex w-fit max-w-full items-center gap-2 rounded-full py-1 pl-3.5 pr-1">
                  <span className="text-[13px] font-medium text-foreground-muted">Organize by</span>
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
                      { value: "date" as const, label: <span className="px-1 text-[13px]">Date</span> },
                      { value: "class" as const, label: <span className="px-1 text-[13px]">Class</span> },
                    ]}
                  />
                  <span className="px-2 text-[13px] font-semibold tabular-nums text-foreground-muted">{groupCount(classicEverything)} to do</span>
                </div>
              )}
              <FadeSwap quiet id={groups.length === 0 ? "empty" : value === "everything" ? `list-${groupBy}` : "list"}>
                {groups.length === 0 ? (
                  <div className="glass rounded-[var(--radius-lg)] px-6 py-12 text-center">
                    <p className="text-[14px] text-foreground-muted">{empty}</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    <AnimatePresence initial={false}>
                      {groups.map((g) => (
                        <motion.section key={g.key} layout="position" initial={{ transform: "translateY(4px)" }} animate={{ transform: "translateY(0)" }} exit={{ height: 0, marginTop: -28, overflow: "hidden", transition: { duration: MOTION.exit / 1000, ease: CALM_EASE } }} transition={{ ...ROW_GLIDE, transform: { duration: MOTION.content / 1000, ease: CALM_EASE } }}>
                          <div className="glass relative rounded-[var(--radius-lg)]">
                            <ClassicDayHeader title={g.title} date={g.date} count={g.assignments.length + g.tasks.length} highlight={g.highlight} color={g.color} />
                            <DueStyleContext.Provider value={value === "everything" && groupBy === "class" ? "full" : dueStyleFor([...g.assignments.map((a) => a.dueAt), ...g.tasks.map((t) => t.dueAt)], tz)}>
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
          ))}

          <TabsContent value="completed" className="mt-5">
            <FadeSwap quiet id={completedRows.length === 0 ? "empty" : "list"}>
            {completedRows.length === 0 ? (
              <div className="glass rounded-[var(--radius-lg)] px-6 py-12 text-center">
                <p className="text-[14px] text-foreground-muted">Nothing completed yet.</p>
              </div>
            ) : (
              <RowList className="glass relative flex flex-col rounded-[var(--radius-lg)] p-1">{completedRows.map(renderRow)}</RowList>
            )}
            </FadeSwap>
          </TabsContent>

          <TabsContent value="missing" className="mt-5">
            <FadeSwap quiet id={missingAll.length === 0 ? "empty" : "list"}>
            {missingAll.length === 0 ? (
              <div className="glass rounded-[var(--radius-lg)] px-6 py-12 text-center">
                <p className="text-[14px] text-foreground-muted">Nothing missing. Everything is turned in, excused or not due yet.</p>
              </div>
            ) : (
              <RowList className="glass relative flex flex-col rounded-[var(--radius-lg)] p-1">
                {missingAll.map((a) => renderRow({ kind: "assignment", item: a }))}
              </RowList>
            )}
            </FadeSwap>
          </TabsContent>
        </Tabs>
        ) : (
        <Tabs
          value={activeTab}
          onValueChange={(v) => {
            releaseLinger();
            setTab(v);
            try {
              localStorage.setItem("docket-today-tab", v);
            } catch {
              // fine: it just won't be remembered
            }
          }}
          className="glass relative mt-5 rounded-[var(--radius-xl)] p-2 sm:p-3"
          {...linger.pointerProps}
        >
          {/* Your week lives in one glass card: the tabs, a row of days, then
              each day as a section, the way Things and Reminders do it. */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
          <TabsList className="today-tabs max-w-full [&_button]:whitespace-nowrap max-sm:[&_button]:px-2.5 max-sm:[&_button]:text-[13px]">
            <TabsTrigger value="todo">To do</TabsTrigger>
            <TabsTrigger value="missing" className={refined ? "hidden" : undefined}>
              Missing
              {missingCount > 0 && <span className="ml-1.5 rounded-full bg-danger/12 px-1.5 text-[11px] font-semibold tabular-nums text-danger">{missingCount}</span>}
            </TabsTrigger>
            <TabsTrigger value="completed">Done</TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-2">
          <ViewSwitch view={view} onChange={chooseView} />
          {activeTab === "todo" && everything.length > 0 && (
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
                { value: "date" as const, label: <span className="px-1 text-[13px]">By date</span> },
                { value: "class" as const, label: <span className="px-1 text-[13px]">By class</span> },
              ]}
            />
            </div>
          )}
          </div>
          </div>

          {!refined && tab === "todo" && <WeekProgress done={weekDone} total={weekTotal} weekKey={weekStart.toISODate()!} />}
          {!refined && tab === "todo" && groupBy === "date" && (
            <div className="mt-2 border-b border-border/70 pb-1">
              <WeekStrip days={stripDays} onPick={jumpToDay} />
            </div>
          )}
          {(
            [
              { value: "todo", groups: shownGroups, empty: "You're all caught up. Nothing left to do.", then: { tab: "completed", label: "See what you finished" } },
            ] as const
          ).map(({ value, groups, empty, then }) => (
            <TabsContent key={value} value={value} className="mt-1">
              <FadeSwap quiet id={groups.length === 0 ? "empty" : `list-${groupBy}`}>
                {groups.length === 0 ? (
                  <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
                    <p className="text-[15px] font-medium text-foreground">{empty}</p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button type="button" onClick={() => setTab(then.tab)} className="glass-control inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold text-foreground">{then.label}</button>
                      <button type="button" onClick={() => openUi("new-task")} className="glass-control inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold text-foreground">Add a task</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col">
                    <AnimatePresence initial={false}>
                      {groups.map((g) => (
                        <motion.section key={g.key} id={`todo-${g.key}`} className={cn("scroll-mt-24", !refined && g.key === "missing" && widgets.missingAlerts && missingAlerts.length > 0 && "@min-[68rem]/today:hidden")} layout="position" initial={{ transform: "translateY(4px)" }} animate={{ transform: "translateY(0)" }} exit={{ height: 0, overflow: "hidden", transition: { duration: MOTION.exit / 1000, ease: CALM_EASE } }} transition={{ ...ROW_GLIDE, transform: { duration: MOTION.content / 1000, ease: CALM_EASE } }}>
                          <div className="relative border-b border-border/70 pb-1 last:border-b-0">
                            {refined ? (
                              <CalmDayHeader title={g.title} date={g.highlight ? "" : g.key === "missing" ? "Past due, not done yet" : /^\d{4}-\d{2}-\d{2}$/.test(g.key) ? DateTime.fromISO(g.key).toFormat(g.title === DateTime.fromISO(g.key).toFormat("cccc") ? "LLL d" : "cccc, LLL d") : g.date} count={g.assignments.length + g.tasks.length} tone={g.key === "missing" ? "danger" : g.highlight ? "accent" : undefined} color={g.color} />
                            ) : (
                            <DayHeader title={g.title} date={/^\d{4}-\d{2}-\d{2}$/.test(g.key) ? DateTime.fromISO(g.key).toFormat(g.title === DateTime.fromISO(g.key).toFormat("cccc") ? "LLLL d" : "cccc, LLLL d") : g.date} count={g.assignments.length + g.tasks.length} highlight={g.highlight} color={g.color} day={/^\d{4}-\d{2}-\d{2}$/.test(g.key) ? g.key : g.key.startsWith("w-") ? g.key.slice(2) : undefined} week={g.key.startsWith("w-")} icon={g.key === "missing" ? <AlertTriangle className="size-[18px] text-danger" /> : undefined} />
                            )}
                            <DueStyleContext.Provider value={groupBy === "class" || g.key === "missing" ? "full" : dueStyleFor([...g.assignments.map((a) => a.dueAt), ...g.tasks.map((t) => t.dueAt)], tz)}>
                              <RowList className="relative flex flex-col px-1 pb-1">
                                {(() => {
                                  const rows: Row[] = [...g.assignments.map((item): Row => ({ kind: "assignment", item })), ...g.tasks.map((item): Row => ({ kind: "task", item }))];
                                  if (g.key !== "missing" || (refined && allMissing)) return rows.map(renderRow);
                                  return (refined ? rows.slice(0, MISSING_PREVIEW) : [...rows.filter((x) => x.kind === "assignment").slice(0, MISSING_PREVIEW), ...rows.filter((x) => x.kind === "task")]).map(renderRow);
                                })()}
                              </RowList>
                              {g.key === "missing" && (refined ? g.assignments.length + g.tasks.length : g.assignments.length) > MISSING_PREVIEW && (
                                <button type="button" onClick={() => (refined ? setAllMissing((v) => !v) : setTab("missing"))} className="mx-2 mb-2 flex h-9 w-[calc(100%-1rem)] items-center justify-center rounded-[12px] text-[13px] font-semibold text-danger transition-colors hover:bg-overlay-hover">
                                  {refined && allMissing ? "Show fewer" : `See all ${refined ? g.assignments.length + g.tasks.length : g.assignments.length} missing`}
                                </button>
                              )}
                            </DueStyleContext.Provider>
                          </div>
                        </motion.section>
                      ))}
                    </AnimatePresence>
                    {calmSplit && laterCount > 0 && nearGroups.length > 0 && (
                      <button
                        type="button"
                        onClick={() => { releaseLinger(); setShowLater((v) => !v); }}
                        aria-expanded={showLater}
                        className="mx-1 mb-1 mt-2 flex h-11 items-center justify-between rounded-[12px] px-3 text-[14px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground"
                      >
                        <span>{showLater ? "Show less" : "Later"}</span>
                        {!showLater && <span className="text-[13px] font-medium tabular-nums text-foreground-subtle">{laterCount} more</span>}
                      </button>
                    )}
                  </div>
                )}
              </FadeSwap>
            </TabsContent>
          ))}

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

          <TabsContent value="missing" className="mt-2">
            <FadeSwap quiet id={missingAll.length === 0 ? "empty" : "list"}>
            {missingAll.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-[15px] font-medium text-foreground">Nothing missing. Everything is turned in, excused or not due yet.</p>
              </div>
            ) : (
              <RowList className="relative flex flex-col p-1">
                {missingAll.map((a) => renderRow({ kind: "assignment", item: a }))}
              </RowList>
            )}
            </FadeSwap>
          </TabsContent>
        </Tabs>
        )}
        </motion.div>
      </div>
    </div>
  );
}

/** One quiet figure in the greeting: number, then what it counts. Only
 * missing work earns a color. */
function StatTile({ value, label, alert, onClick }: { value: number; label: React.ReactNode; alert?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex shrink-0 items-baseline gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-left transition-colors duration-200 hover:bg-overlay-hover"
    >
      {alert && <span aria-hidden className="size-1.5 shrink-0 -translate-y-0.5 self-center rounded-full bg-danger" />}
      <span className={cn("text-[15px] font-semibold tabular-nums tracking-tight", alert ? "text-danger" : "text-foreground")}>
        <AnimatedNumber value={value} />
      </span>
      <span className="text-[14px] text-foreground-muted">{label}</span>
    </button>
  );
}

/** A day's heading, at the top of that day's card. */
function DayHeader({ title, date, count, highlight, color, icon, day, week }: { title: string; date: string; count: number; highlight?: boolean; color?: string; icon?: React.ReactNode; day?: string; week?: boolean }) {
  // Day groups get a little calendar tile (weekday over the date, like the
  // Calendar app icon); Today's is filled in the accent color.
  const d = day ? DateTime.fromISO(day) : null;
  return (
    <div className="flex items-center gap-3 px-3 pb-2 pt-5">
      {d ? (
        <span aria-hidden className={cn("flex w-11 shrink-0 flex-col items-center overflow-hidden rounded-[11px] border shadow-[0_6px_14px_-10px_rgba(0,0,0,0.45)]", highlight ? "border-transparent bg-accent text-accent-foreground" : "border-border bg-surface/80 text-foreground")}>
          <span className={cn("w-full py-[3px] text-center text-[10px] font-bold uppercase leading-none tracking-[0.06em]", highlight ? "bg-black/10" : week ? "bg-foreground/75 text-background" : "bg-danger/90 text-white")}>{d.toFormat(week ? "LLL" : "ccc")}</span>
          <span className="py-1 text-[19px] font-bold leading-none tabular-nums tracking-[-0.03em]">{d.toFormat("d")}</span>
        </span>
      ) : icon ? (
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[11px] bg-overlay-hover">{icon}</span>
      ) : color ? (
        <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: color }} />
      ) : null}
      <span className="min-w-0 flex-1">
        <h3 className={cn("text-[19px] font-bold leading-tight tracking-[-0.02em]", highlight ? "text-accent" : "text-foreground")}>{title}</h3>
        {date && <span className="block text-[13px] font-medium leading-tight text-foreground-muted">{date}</span>}
      </span>
      <span className={cn("flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-2 text-[12px] font-bold tabular-nums", highlight ? "bg-accent text-accent-foreground" : "bg-overlay-hover-strong text-foreground-muted")}>
        <AnimatedNumber value={count} />
      </span>
    </div>
  );
}

/** Refined's day heading: the day in words, its date, and a quiet count.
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

/** The classic view's day heading (production's). */
function ClassicDayHeader({ title, date, count, highlight, color }: { title: string; date: string; count: number; highlight?: boolean; color?: string }) {
  return (
    <div className="flex items-baseline gap-2 px-4 pb-1.5 pt-3.5">
      {(highlight || color) && <span aria-hidden className="size-2 shrink-0 -translate-y-px self-center rounded-full bg-accent" style={color ? { background: color } : undefined} />}
      <h3 className="text-[15px] font-semibold tracking-tight text-foreground">{title}</h3>
      {date && <span className="min-w-0 truncate text-[13px] text-foreground-muted">{date}</span>}
      <span className="ml-auto text-[13px] font-medium tabular-nums text-foreground-subtle">
        <AnimatedNumber value={count} /> {count === 1 ? "item" : "items"}
      </span>
    </div>
  );
}

/** New (one card with your week) or Classic (the old tabs). */
function ViewSwitch({ view, onChange }: { view: "card" | "classic"; onChange: (v: "card" | "classic") => void }) {
  return (
    <div role="radiogroup" aria-label="Today layout" className="glass-control flex shrink-0 items-center rounded-full p-1 text-[12px] font-semibold refined:hidden">
      {(["card", "classic"] as const).map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={view === v}
          onClick={() => onChange(v)}
          title={v === "card" ? "Your week in one card" : "The old tabs: This week, Next week, Later, Everything"}
          className={cn("h-7 rounded-full px-3 transition-colors", view === v ? "bg-surface text-foreground shadow-sm" : "text-foreground-muted hover:text-foreground")}
        >
          {v === "card" ? "New" : "Classic"}
        </button>
      ))}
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
    <section className="glass relative overflow-hidden rounded-[var(--radius-lg)]">
      <div className="flex items-center gap-2 px-4 pb-1 pt-3.5">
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
