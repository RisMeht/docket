"use client";

import { AnimatedNumber } from "@/components/motion/animated-number";
import { PushPrompt } from "@/components/push/push-controls";
import { InstallPrompt } from "@/components/install-prompt";
import Link from "next/link";
import { useInboxFeed } from "@/lib/inbox-feed";
import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Sunrise, Sun, MoonStar, SlidersHorizontal, Star, CalendarClock, CheckCircle2, Mail } from "lucide-react";
import { DateTime } from "luxon";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { priorityRank } from "@/components/priority-flag";
import { RowList, ExitGroup, GroupList, FadeSwap, EASE } from "@/components/motion/presence";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PlanTomorrowTrigger } from "@/components/plan-tomorrow/plan-tomorrow-dialog";
import { CustomizeDashboardDialog } from "@/components/dashboard/customize-dialog";
import { useAssignmentActions, useTasks, useMe } from "@/lib/hooks";
import { countDueThisWeek, countDoneThisWeek, countMissing, isMissingLike, todoWindow } from "@/lib/counts";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";
import type { AssignmentStatus } from "@/lib/status";

const WINDOW_DAYS = 7;

const STATUS_RANK: Partial<Record<AssignmentStatus, number>> = {
  missing: 0,
  overdue: 1,
  due_today: 2,
  upcoming: 3,
  no_due_date: 4,
};

type Row = { kind: "assignment"; item: AssignmentDTO } | { kind: "task"; item: TaskDTO };

function rowKey(r: Row) {
  return `${r.kind}:${r.item.id}`;
}

export default function TodayPage() {
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions();
  const { items: inboxFeed } = useInboxFeed();
  const newFromTeachers = inboxFeed.filter((i) => i.unread);
  const { tasks, mutate: mutateTasks } = useTasks();
  const { data: me } = useMe();
  const [tab, setTab] = useState("todo");
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [widgets] = useDashboardWidgets();

  const tz = timezone ?? "America/New_York";
  const now = DateTime.now().setZone(tz);
  const greeting = now.hour < 12 ? "Good morning" : now.hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = me?.user?.name?.split(" ")[0];
  const windowEnd = now.startOf("day").plus({ days: WINDOW_DAYS });

  // Missing tab keeps hidden items visible (grayed out, per AssignmentRow) so
  // they can still be found and unhidden — only the alert banner and the
  // notification count (topbar) should stop surfacing them.
  const missingAll = useMemo(() => assignments.filter(isMissingLike), [assignments]);
  const missingAlerts = useMemo(() => missingAll.filter((a) => !a.hidden), [missingAll]);

  const starredAssignments = useMemo(() => assignments.filter((a) => a.starred), [assignments]);
  const starredTasks = useMemo(() => tasks.filter((t) => t.starred), [tasks]);
  const starredCount = starredAssignments.length + starredTasks.length;

  const dueThisWeekCount = useMemo(() => countDueThisWeek(assignments, tasks, tz), [assignments, tasks, tz]);
  const completedThisWeekCount = useMemo(() => countDoneThisWeek(assignments, tasks, tz), [assignments, tasks, tz]);
  const missingCount = useMemo(() => countMissing(assignments), [assignments]);
  const { start: windowStart } = todoWindow(tz);

  const isActive = (a: AssignmentDTO) => a.status !== "completed" && a.status !== "excused";
  const isTaskActive = (t: TaskDTO) => !t.completed;

  // "To-do": next 7 days, forward only, grouped by day + an Anytime bucket
  // for undated items.
  const inWindow = (iso: string) => {
    const d = DateTime.fromISO(iso, { zone: "utc" }).setZone(tz);
    return d >= windowStart && d < windowEnd;
  };
  // Rows play their own finish animation before the data changes, so the
  // lists can filter immediately — no grace period needed.
  const todoAssignments = assignments.filter((a) => isActive(a) && !isMissingLike(a) && (a.dueAt ? inWindow(a.dueAt) : true));
  const todoTasks = tasks.filter((t) => isTaskActive(t) && (t.dueAt ? inWindow(t.dueAt) : true));

  const days = useMemo(() => {
    const list: { key: string; dt: DateTime; assignments: AssignmentDTO[]; tasks: TaskDTO[] }[] = [];
    for (let i = 0; i < WINDOW_DAYS; i++) {
      const dt = now.startOf("day").plus({ days: i });
      list.push({
        key: dt.toISODate() ?? String(i),
        dt,
        assignments: todoAssignments
          .filter((a) => a.dueAt && DateTime.fromISO(a.dueAt, { zone: "utc" }).setZone(tz).hasSame(dt, "day"))
          .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority)),
        tasks: todoTasks
          .filter((t) => t.dueAt && DateTime.fromISO(t.dueAt).setZone(tz).hasSame(dt, "day"))
          .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority)),
      });
    }
    return list;
  }, [todoAssignments, todoTasks, tz, now]);

  const anytimeAssignments = todoAssignments
    .filter((a) => !a.dueAt)
    .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority));
  const anytimeTasks = todoTasks
    .filter((t) => !t.dueAt)
    .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority));
  const totalTodo = todoAssignments.length + todoTasks.length;

  // "All": everything active, no date ceiling at all.
  const allAssignments = useMemo(() => assignments.filter(isActive), [assignments]);
  const allTasks = useMemo(() => tasks.filter(isTaskActive), [tasks]);
  const allRows: Row[] = useMemo(() => {
    const rows: Row[] = [
      ...allAssignments.map((item): Row => ({ kind: "assignment", item })),
      ...allTasks.map((item): Row => ({ kind: "task", item })),
    ];
    rows.sort((ra, rb) => {
      const rankA = ra.kind === "assignment" ? (STATUS_RANK[ra.item.status] ?? 5) : 3.5;
      const rankB = rb.kind === "assignment" ? (STATUS_RANK[rb.item.status] ?? 5) : 3.5;
      if (rankA !== rankB) return rankA - rankB;
      const priA = priorityRank(ra.item.priority);
      const priB = priorityRank(rb.item.priority);
      if (priA !== priB) return priA - priB;
      const dateA = ra.item.dueAt ?? "9999";
      const dateB = rb.item.dueAt ?? "9999";
      return dateA.localeCompare(dateB);
    });
    return rows;
  }, [allAssignments, allTasks]);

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

  async function toggleTask(id: string, completed: boolean) {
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
  }
  async function toggleTaskStar(id: string, starred: boolean) {
    await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ starred }),
    });
    mutateTasks();
  }
  async function deleteTask(id: string) {
    // Optimistic, so the row starts leaving the instant you click.
    await mutateTasks(
      async (current) => {
        await fetch(`/api/tasks/${id}`, { method: "DELETE" });
        return current ? { tasks: current.tasks.filter((t) => t.id !== id) } : current;
      },
      { optimisticData: (current) => (current ? { tasks: current.tasks.filter((t) => t.id !== id) } : { tasks: [] }), rollbackOnError: true, revalidate: true }
    );
  }
  async function updateTask(id: string, patch: Partial<TaskDTO>) {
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
  }

  function renderRow(r: Row) {
    return r.kind === "assignment" ? (
      <AssignmentRow
            leavesOnToggle
        key={rowKey(r)}
        assignment={r.item}
        timezone={tz}
        onToggleComplete={toggleComplete}
        onToggleStar={toggleStar}
        onUpdated={(id, patch) => update(id, patch)}
      />
    ) : (
      <TaskRow
            leavesOnToggle
        key={rowKey(r)}
        task={r.item}
        timezone={tz}
        onToggleComplete={toggleTask}
        onToggleStar={toggleTaskStar}
        onDelete={deleteTask}
        onUpdated={updateTask}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl p-4 md:p-8">
        <div className="h-24 animate-pulse rounded-[var(--radius-lg)] bg-surface" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 p-4 md:p-8">
      <InstallPrompt />
      <PushPrompt />
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="glass relative flex min-w-0 items-center gap-3 rounded-[var(--radius-lg)] px-4 py-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-gradient-to-br from-accent-soft to-accent/15 text-accent">
            {greeting === "Good morning" ? (
              <Sunrise className="size-5" strokeWidth={1.75} />
            ) : greeting === "Good afternoon" ? (
              <Sun className="size-5" strokeWidth={1.75} />
            ) : (
              <MoonStar className="size-5" strokeWidth={1.75} />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm text-foreground-subtle">{now.toFormat("EEEE, MMMM d")}</p>
            <h2 className="text-balance text-[26px] font-semibold leading-tight tracking-tight text-foreground sm:text-[30px] md:text-[34px]">
              {greeting}
              {firstName ? `, ${firstName}` : ""}.
            </h2>
          </div>
        </div>
        <div className="flex shrink-0 flex-row items-end gap-2 self-end sm:flex-col sm:self-auto">
          <PlanTomorrowTrigger />
          <button
            onClick={() => setCustomizeOpen(true)}
            className="glass-control flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium text-foreground-muted transition-colors hover:text-foreground"
          >
            <SlidersHorizontal className="size-4" /> Customize
          </button>
        </div>
      </motion.div>

      <CustomizeDashboardDialog open={customizeOpen} onOpenChange={setCustomizeOpen} />

      {widgets.stats && (dueThisWeekCount > 0 || missingCount > 0 || completedThisWeekCount > 0) && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="grid grid-cols-3 gap-2.5"
        >
          <div className="glass relative flex flex-col items-center gap-1.5 rounded-[var(--radius-lg)] py-4">
            <div className="flex size-8 items-center justify-center rounded-full bg-accent-soft text-accent">
              <CalendarClock className="size-4" strokeWidth={2} />
            </div>
            <span className="text-[26px] font-bold leading-none tabular-nums text-accent"><AnimatedNumber value={dueThisWeekCount} /></span>
            <span className="text-[11px] font-medium text-foreground-subtle">Due this week</span>
          </div>
          <div className="glass relative flex flex-col items-center gap-1.5 rounded-[var(--radius-lg)] py-4">
            <div className="flex size-8 items-center justify-center rounded-full bg-danger-soft text-danger">
              <AlertTriangle className="size-4" strokeWidth={2} />
            </div>
            <span className="text-[26px] font-bold leading-none tabular-nums text-danger"><AnimatedNumber value={missingCount} /></span>
            <span className="text-[11px] font-medium text-foreground-subtle">Missing</span>
          </div>
          <div className="glass relative flex flex-col items-center gap-1.5 rounded-[var(--radius-lg)] py-4">
            <div className="flex size-8 items-center justify-center rounded-full bg-success-soft text-success">
              <CheckCircle2 className="size-4" strokeWidth={2} />
            </div>
            <span className="text-[26px] font-bold leading-none tabular-nums text-success"><AnimatedNumber value={completedThisWeekCount} /></span>
            <span className="text-[11px] font-medium text-foreground-subtle">Done this week</span>
          </div>
        </motion.div>
      )}

      <AnimatePresence initial={false}>
      {widgets.starred && starredCount > 0 && (
        <motion.section
          key="starred"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, marginTop: -24 }}
          transition={{ duration: 0.32, ease: EASE }}
          className="glass relative overflow-hidden rounded-[var(--radius-lg)]"
        >
          <div className="flex items-center gap-2 border-l-[3px] border-warning px-3.5 py-2.5">
            <Star className="size-3.5 shrink-0 fill-warning text-warning" />
            <h3 className="text-[13px] font-semibold text-foreground">Starred · {starredCount}</h3>
          </div>
          <RowList className="flex flex-col gap-0.5 border-t border-border p-1">
            {starredAssignments.slice(0, 5).map((a) => (
              <AssignmentRow
            leavesOnToggle
                key={a.id}
                assignment={a}
                timezone={tz}
                onToggleComplete={toggleComplete}
                onToggleStar={toggleStar}
                onUpdated={(id, patch) => update(id, patch)}
              />
            ))}
            {starredTasks.slice(0, 5).map((t) => (
              <TaskRow
            leavesOnToggle
                key={t.id}
                task={t}
                timezone={tz}
                onToggleComplete={toggleTask}
                onToggleStar={toggleTaskStar}
                onDelete={deleteTask}
                onUpdated={updateTask}
              />
            ))}
          </RowList>
        </motion.section>
      )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
      {widgets.missingAlerts && missingAlerts.length > 0 && tab !== "missing" && (
        <motion.section
          key="missing-alerts"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, marginTop: -24 }}
          transition={{ duration: 0.32, ease: EASE }}
          className="glass relative overflow-hidden rounded-[var(--radius-lg)]"
        >
          <div className="flex items-center gap-2 border-l-[3px] border-danger px-3.5 py-2.5">
            <AlertTriangle className="size-3.5 shrink-0 text-danger" />
            <h3 className="text-[13px] font-semibold text-danger">
              Missing — needs attention · {missingAlerts.length}
            </h3>
          </div>
          <RowList className="flex flex-col gap-0.5 border-t border-border p-1">
            {missingAlerts.map((a) => (
              <AssignmentRow
            leavesOnToggle
                key={a.id}
                assignment={a}
                timezone={tz}
                onToggleComplete={toggleComplete}
                onToggleStar={toggleStar}
                onUpdated={(id, patch) => update(id, patch)}
              />
            ))}
          </RowList>
        </motion.section>
      )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {newFromTeachers.length > 0 && (
          <motion.section
            key="teacher-updates"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0, marginTop: -24 }}
            transition={{ duration: 0.32, ease: EASE }}
            className="glass relative overflow-hidden rounded-[var(--radius-lg)]"
          >
            <div className="flex items-center gap-2 border-l-[3px] border-accent px-3.5 py-2.5">
              <Mail className="size-3.5 shrink-0 text-accent" />
              <h3 className="flex-1 text-[13px] font-semibold text-foreground">New from your teachers · {newFromTeachers.length}</h3>
              <Link href="/inbox" prefetch className="text-[12.5px] font-medium text-accent hover:underline">
                Open Inbox
              </Link>
            </div>
            <RowList className="flex flex-col gap-0.5 border-t border-border p-1">
              {newFromTeachers.slice(0, 3).map((i) => (
                <motion.div key={i.id} initial={false} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.28, ease: EASE }}>
                  <Link
                    href={`/inbox?item=${i.id}`}
                    className="flex items-start gap-3 rounded-[var(--radius-md)] px-3 py-2.5 transition-colors hover:bg-overlay-hover"
                  >
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-foreground">{i.title}</span>
                      <span className="block truncate text-[12.5px] text-foreground-muted">
                        {i.kind === "message" ? "Message" : i.kind === "discussion" ? "Discussion" : "Announcement"}
                        {i.from ? ` from ${i.from}` : ""}
                        {i.course ? ` · ${i.course.courseCode ?? i.course.name}` : ""}
                      </span>
                    </span>
                  </Link>
                </motion.div>
              ))}
            </RowList>
          </motion.section>
        )}
      </AnimatePresence>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="todo">This week</TabsTrigger>
          <TabsTrigger value="all">Everything</TabsTrigger>
          <TabsTrigger value="completed">Done</TabsTrigger>
          <TabsTrigger value="missing">Missing</TabsTrigger>
        </TabsList>

        <TabsContent value="todo" className="mt-4">
          <FadeSwap id={totalTodo === 0 ? "empty" : "list"}>
          {totalTodo === 0 ? (
            <div className="glass rounded-[var(--radius-lg)] p-10 text-center">
              <p className="text-sm text-foreground-subtle">Nothing due in the next 7 days. Enjoy the breathing room.</p>
            </div>
          ) : (
            <GroupList className="stagger flex flex-col gap-5">
              {days.map((day) => {
                if (day.assignments.length === 0 && day.tasks.length === 0) return null;
                const isToday = day.dt.hasSame(now, "day");
                return (
                  <ExitGroup key={day.key} gap={20}>
                    <div className="mb-2 flex items-center gap-3">
                      <div className="glass-control inline-flex items-center gap-2.5 rounded-full py-1 pl-1 pr-4">
                      <div
                        className={`flex w-10 shrink-0 flex-col items-center rounded-full py-1.5 leading-none ${
                          isToday ? "glass-tint text-accent-foreground" : "bg-overlay-hover text-foreground"
                        }`}
                      >
                        <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">{day.dt.toFormat("ccc")}</span>
                        <span className="mt-0.5 text-[17px] font-bold tabular-nums">{day.dt.toFormat("d")}</span>
                      </div>
                      <h3 className={`text-[15px] font-semibold tracking-tight text-foreground`}>
                        {isToday ? "Today" : day.dt.hasSame(now.plus({ days: 1 }), "day") ? "Tomorrow" : day.dt.toFormat("EEEE")}
                      </h3>
                      </div>
                      <span className="glass-control ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                        <AnimatedNumber value={day.assignments.length + day.tasks.length} />
                      </span>
                    </div>
                    <RowList className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
                      {day.assignments.map((a) => renderRow({ kind: "assignment", item: a }))}
                      {day.tasks.map((t) => renderRow({ kind: "task", item: t }))}
                    </RowList>
                  </ExitGroup>
                );
              })}
              {(anytimeAssignments.length > 0 || anytimeTasks.length > 0) && (
                <ExitGroup key="anytime" gap={20}>
                  <h3 className="glass-control mb-2 inline-flex rounded-full px-4 py-1.5 text-[14px] font-semibold text-foreground">Anytime</h3>
                  <RowList className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
                    {anytimeAssignments.map((a) => renderRow({ kind: "assignment", item: a }))}
                    {anytimeTasks.map((t) => renderRow({ kind: "task", item: t }))}
                  </RowList>
                </ExitGroup>
              )}
            </GroupList>
          )}
          </FadeSwap>
        </TabsContent>

        <TabsContent value="all" className="mt-4">
          <FadeSwap id={allRows.length === 0 ? "empty" : "list"}>
          {allRows.length === 0 ? (
            <div className="glass rounded-[var(--radius-lg)] p-10 text-center">
              <p className="text-sm text-foreground-subtle">Nothing on your plate at all. Impressive.</p>
            </div>
          ) : (
            <RowList className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">{allRows.map(renderRow)}</RowList>
          )}
          </FadeSwap>
        </TabsContent>

        <TabsContent value="completed" className="mt-4">
          <FadeSwap id={completedRows.length === 0 ? "empty" : "list"}>
          {completedRows.length === 0 ? (
            <div className="glass rounded-[var(--radius-lg)] p-10 text-center">
              <p className="text-sm text-foreground-subtle">Nothing completed yet.</p>
            </div>
          ) : (
            <RowList className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">{completedRows.map(renderRow)}</RowList>
          )}
          </FadeSwap>
        </TabsContent>

        <TabsContent value="missing" className="mt-4">
          <FadeSwap id={missingAll.length === 0 ? "empty" : "list"}>
          {missingAll.length === 0 ? (
            <div className="glass rounded-[var(--radius-lg)] p-10 text-center">
              <p className="text-sm text-foreground-subtle">Nothing missing. Every submission-worthy item is either turned in, excused, or not due yet.</p>
            </div>
          ) : (
            <RowList className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
              {missingAll.map((a) => (
                <AssignmentRow
            leavesOnToggle
                  key={a.id}
                  assignment={a}
                  timezone={tz}
                  onToggleComplete={toggleComplete}
                  onToggleStar={toggleStar}
                  onUpdated={(id, patch) => update(id, patch)}
                />
              ))}
            </RowList>
          )}
          </FadeSwap>
        </TabsContent>
      </Tabs>
    </div>
  );
}
