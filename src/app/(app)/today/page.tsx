"use client";
import { CALM_EASE, MOTION, CALM_TRANSITION } from "@/lib/motion";

import { AnimatedNumber } from "@/components/motion/animated-number";
import { PageHeading } from "@/components/page-heading";
import { UpNext } from "@/components/today/up-next";
import { formatMinutes, usePlan } from "@/lib/plan";
import { openUi } from "@/lib/ui-bus";
import { DueStyleContext } from "@/components/today/due-style";
import { cn } from "@/lib/utils";
import { PushPrompt } from "@/components/push/push-controls";
import { InstallPrompt } from "@/components/install-prompt";
import { CanvasHealthAlert } from "@/components/canvas-health-alert";
import Link from "next/link";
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
import { CustomizeDashboardDialog } from "@/components/dashboard/customize-dialog";
import { useAssignmentActions, useTasks, useMe, useCourses } from "@/lib/hooks";
import { countDoneThisWeek, countMissing, isMissingLike } from "@/lib/counts";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { matchesTodayClass, filterTodayGroups } from "@/lib/today-filter";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";

/** Rows gliding into the space a finished row left: a calm ease, no spring
 * overshoot (the old spring made the list bounce). */
const ROW_GLIDE = { layout: { duration: 0.36, ease: CALM_EASE } };


type Row = { kind: "assignment"; item: AssignmentDTO } | { kind: "task"; item: TaskDTO };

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
  const { courses } = useCourses();
  const [tab, setTab] = useState(() => {
    try {
      return localStorage.getItem("docket-today-tab") ?? "todo";
    } catch {
      return "todo";
    }
  });
  const [groupBy, setGroupBy] = useState<"date" | "class">(() => {
    try {
      return localStorage.getItem("docket-everything-by") === "class" ? "class" : "date";
    } catch {
      return "date";
    }
  });


  const [classFilter, setClassFilter] = useState("all");
  const [customizeOpen, setCustomizeOpen] = useState(false);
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

  // This control scopes the list only. Greeting totals and attention panels
  // stay global, so focusing on one class cannot conceal another's warning.
  const filterCourses = useMemo(() => {
    const available = new Map(courses.filter(course => !course.archived).map(course => [course.id, course]));
    for (const assignment of assignments) available.set(assignment.courseId, assignment.course);
    return [...available.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [assignments, courses]);
  const visibleMissing = missingAll.filter(a => matchesTodayClass(a, classFilter));

  const completedThisWeekCount = useMemo(() => countDoneThisWeek(assignments, tasks, tz), [assignments, tasks, tz]);
  const missingCount = useMemo(() => countMissing(assignments), [assignments]);

  const isActive = (a: AssignmentDTO) => a.status !== "completed" && a.status !== "excused";
  const isTaskActive = (t: TaskDTO) => !t.completed;

  // Three plain time buckets. "This week" runs from today through Sunday
  // (undated work lives in Later, never cluttering the week), "Next week" is
  // the following Monday to Sunday, and "Later" is everything after, grouped
  // by week, with undated items at the end. Missing work has its own view.
  const thisWeekEnd = now.endOf("week");
  const nextWeekEnd = thisWeekEnd.plus({ weeks: 1 });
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
  const everything: Group[] = (() => {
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

  const visibleCompleted = completedRows.filter(row => matchesTodayClass(row.item, classFilter));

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
  const hasSide = planRows.length > 0 || (widgets.missingAlerts && missingAlerts.length > 0) || (widgets.starred && starredCount > 0) || newFromTeachers.length > 0;

  return (
    <div className="mx-auto w-full max-w-6xl @container/today px-4 pb-10 pt-6 md:px-8 md:pt-8">
      <CustomizeDashboardDialog open={customizeOpen} onOpenChange={setCustomizeOpen} />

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
          exit={{ transform: "translateX(12px)", transition: { duration: MOTION.exit / 1000, ease: CALM_EASE } }}
          transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
          className="order-2 flex flex-col @min-[68rem]/today:sticky @min-[68rem]/today:top-6"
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

            {widgets.missingAlerts && missingAlerts.length > 0 && (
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
          subtitle={showStats ? (
            <div className="-ml-2 mt-0.5 flex flex-wrap items-center gap-x-1">
              <StatTile value={groupCount(thisWeek)} label="due this week" onClick={() => setTab("todo")} />
              <StatTile value={missingCount} label="missing" alert={missingCount > 0} onClick={() => setTab("missing")} />
              <StatTile value={completedThisWeekCount} label="done" onClick={() => setTab("completed")} />
            </div>
          ) : undefined}
          aside={<GreetingProgress />}
          actions={<><PlanTomorrowTrigger /><button onClick={() => setCustomizeOpen(true)} aria-label="Customize Today" title="Customize" className="glass-control flex size-9 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground"><SlidersHorizontal className="size-4" /></button></>}
        />
        <UpNext />
        <div className="mt-4 flex flex-col gap-3 empty:hidden">
          <CanvasHealthAlert /><InstallPrompt /><PushPrompt />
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
          className="mt-6"
          {...linger.pointerProps}
        >
          <TabsList className="today-tabs max-w-full [&_button]:whitespace-nowrap max-sm:[&_button]:px-2.5 max-sm:[&_button]:text-[13px]">
            <TabsTrigger value="todo"><span className="sm:hidden">Week</span><span className="max-sm:hidden">This week</span></TabsTrigger>
            <TabsTrigger value="next"><span className="sm:hidden">Next</span><span className="max-sm:hidden">Next week</span></TabsTrigger>
            <TabsTrigger value="later">Later</TabsTrigger>
            <TabsTrigger value="everything"><span className="sm:hidden">All</span><span className="max-sm:hidden">Everything</span></TabsTrigger>
            {/* Always there (it used to appear only while open, so it popped
                in and out of the bar). */}
            <TabsTrigger value="missing">
              Missing
              {visibleMissing.length > 0 && <span className="ml-1.5 rounded-full bg-danger/12 px-1.5 text-[11px] font-semibold tabular-nums text-danger">{visibleMissing.length}</span>}
            </TabsTrigger>
            <TabsTrigger value="completed">Done</TabsTrigger>
          </TabsList>

          <div className="glass-lite mt-3 flex min-w-0 flex-wrap items-center gap-2 rounded-[18px] p-2">
            <span className="pl-2 text-[13px] font-medium text-foreground-muted">Task list</span>
            <Select value={classFilter} onValueChange={value => { releaseLinger(); setClassFilter(value); }}>
              <SelectTrigger aria-label="Filter task list by class" className="h-9 w-auto min-w-0 flex-1 rounded-xl border-0 bg-transparent text-[13px] sm:max-w-[280px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All classes &amp; tasks</SelectItem>
                <SelectItem value="personal">Personal tasks</SelectItem>
                {filterCourses.map(course => <SelectItem key={course.id} value={course.id}>{course.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {classFilter !== "all" && <button type="button" onClick={() => { releaseLinger(); setClassFilter("all"); }} className="shrink-0 rounded-full px-3 py-2 text-[13px] font-medium text-accent hover:bg-overlay-hover">Clear filter</button>}
          </div>
          {classFilter !== "all" && <p className="glass-lite mt-2 w-fit max-w-full rounded-xl px-3 py-2 text-[12px] text-foreground-muted">List filtered. Summary and reminders still include every class.</p>}

          {(
            [
              { value: "todo", groups: thisWeek, empty: "Nothing else due this week." },
              { value: "next", groups: nextWeek, empty: "Nothing due next week yet." },
              { value: "later", groups: later, empty: "Nothing further out." },
              { value: "everything", groups: everything, empty: "You're all caught up. Nothing left to do." },
            ] as const
          ).map(({ value, groups: allGroups, empty }) => {
            const groups = filterTodayGroups(allGroups, classFilter);
            return (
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
                  <span className="px-2 text-[13px] font-semibold tabular-nums text-foreground-muted">{groupCount(groups)} to do</span>
                </div>
              )}
              <FadeSwap quiet id={groups.length === 0 ? "empty" : value === "everything" ? `list-${groupBy}` : "list"}>
                {groups.length === 0 ? (
                  <div className="glass rounded-[var(--radius-lg)] px-6 py-12 text-center">
                    <p className="text-[14px] text-foreground-muted">{classFilter === "all" ? empty : "No matching work in this view. Try another tab or clear the filter."}</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    <AnimatePresence initial={false}>
                      {groups.map((g) => (
                        <motion.section key={g.key} layout="position" initial={{ transform: "translateY(4px)" }} animate={{ transform: "translateY(0)" }} exit={{ height: 0, marginTop: -28, overflow: "hidden", transition: { duration: MOTION.exit / 1000, ease: CALM_EASE } }} transition={{ ...ROW_GLIDE, transform: { duration: MOTION.content / 1000, ease: CALM_EASE } }}>
                          <div className="glass relative rounded-[var(--radius-lg)]">
                            <DayHeader title={g.title} date={g.date} count={g.assignments.length + g.tasks.length} highlight={g.highlight} color={g.color} />
                            <DueStyleContext.Provider value={value === "everything" && groupBy === "class" ? "full" : "time"}>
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
          ); })}

          <TabsContent value="completed" className="mt-5">
            <FadeSwap quiet id={visibleCompleted.length === 0 ? "empty" : "list"}>
            {visibleCompleted.length === 0 ? (
              <div className="glass rounded-[var(--radius-lg)] px-6 py-12 text-center">
                <p className="text-[14px] text-foreground-muted">{classFilter === "all" ? "Nothing completed yet." : "No completed work matches this filter."}</p>
              </div>
            ) : (
              <RowList className="glass relative flex flex-col rounded-[var(--radius-lg)] p-1">{visibleCompleted.map(renderRow)}</RowList>
            )}
            </FadeSwap>
          </TabsContent>

          <TabsContent value="missing" className="mt-5">
            <FadeSwap quiet id={visibleMissing.length === 0 ? "empty" : "list"}>
            {visibleMissing.length === 0 ? (
              <div className="glass rounded-[var(--radius-lg)] px-6 py-12 text-center">
                <p className="text-[14px] text-foreground-muted">{classFilter === "all" ? "Nothing missing. Everything is turned in, excused or not due yet." : "No missing assignments match this filter. Clear the filter to see every class."}</p>
              </div>
            ) : (
              <RowList className="glass relative flex flex-col rounded-[var(--radius-lg)] p-1">
                {visibleMissing.map((a) => renderRow({ kind: "assignment", item: a }))}
              </RowList>
            )}
            </FadeSwap>
          </TabsContent>
        </Tabs>
        </motion.div>
      </div>
    </div>
  );
}

/** One quiet figure in the greeting: number, then what it counts. Only
 * missing work earns a color. */
function StatTile({ value, label, alert, onClick }: { value: number; label: string; alert?: boolean; onClick: () => void }) {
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
function DayHeader({ title, date, count, highlight, color }: { title: string; date: string; count: number; highlight?: boolean; color?: string }) {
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
            <Link href={action.href} prefetch className="ml-auto text-[13px] font-medium text-accent hover:underline">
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
