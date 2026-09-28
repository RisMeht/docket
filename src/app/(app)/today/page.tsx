"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Sunrise, Sun, MoonStar, SlidersHorizontal, Star } from "lucide-react";
import { DateTime } from "luxon";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { priorityRank } from "@/components/priority-flag";
import { StaggerGroup, StaggerItem } from "@/components/motion/stagger";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PlanTomorrowTrigger } from "@/components/plan-tomorrow/plan-tomorrow-dialog";
import { CustomizeDashboardDialog } from "@/components/dashboard/customize-dialog";
import { useAssignmentActions, useTasks, useMe } from "@/lib/hooks";
import { useAnimatedFilter } from "@/lib/use-animated-filter";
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
  const missingAll = useMemo(() => assignments.filter((a) => a.status === "missing"), [assignments]);
  const missingAlerts = useMemo(() => missingAll.filter((a) => !a.hidden), [missingAll]);

  const starredAssignments = useMemo(() => assignments.filter((a) => a.starred), [assignments]);
  const starredTasks = useMemo(() => tasks.filter((t) => t.starred), [tasks]);
  const starredCount = starredAssignments.length + starredTasks.length;

  const dueThisWeekCount = useMemo(() => {
    const activeStatuses = new Set(["missing", "overdue", "due_today", "upcoming"]);
    const assignmentsDue = assignments.filter(
      (a) => activeStatuses.has(a.status) && a.dueAt && DateTime.fromISO(a.dueAt, { zone: "utc" }).setZone(tz) <= windowEnd
    ).length;
    const tasksDue = tasks.filter((t) => !t.completed && t.dueAt && DateTime.fromISO(t.dueAt).setZone(tz) <= windowEnd).length;
    return assignmentsDue + tasksDue;
  }, [assignments, tasks, tz, windowEnd]);
  const completedThisWeekCount = useMemo(() => {
    const weekStart = now.startOf("week");
    return assignments.filter((a) => a.status === "completed" && a.completedAt && DateTime.fromISO(a.completedAt).setZone(tz) >= weekStart).length;
  }, [assignments, now, tz]);

  const dueTodayCount = assignments.filter((a) => a.status === "due_today").length;
  const summaryLine =
    dueTodayCount + missingAll.length === 0
      ? "Nothing urgent today. Nice."
      : [
          dueTodayCount ? `${dueTodayCount} due today` : null,
          missingAll.length ? `${missingAll.length} missing` : null,
        ]
          .filter(Boolean)
          .join(" · ");
  const weekProgress =
    completedThisWeekCount + dueThisWeekCount === 0 ? 0 : completedThisWeekCount / (completedThisWeekCount + dueThisWeekCount);

  const isActive = (a: AssignmentDTO) => a.status !== "completed" && a.status !== "excused";
  const isTaskActive = (t: TaskDTO) => !t.completed;

  // "To-do": next 7 days, forward only, grouped by day + an Anytime bucket
  // for undated items.
  const todoAssignments = useAnimatedFilter(
    assignments,
    (a) =>
      isActive(a) &&
      a.status !== "missing" &&
      (a.dueAt ? DateTime.fromISO(a.dueAt, { zone: "utc" }).setZone(tz) <= windowEnd : true),
    (a) => a.id
  );
  const todoTasks = useAnimatedFilter(
    tasks,
    (t) => isTaskActive(t) && (t.dueAt ? DateTime.fromISO(t.dueAt).setZone(tz) <= windowEnd : true),
    (t) => t.id
  );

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
  const allAssignments = useAnimatedFilter(assignments, isActive, (a) => a.id);
  const allTasks = useAnimatedFilter(tasks, isTaskActive, (t) => t.id);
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
    await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    mutateTasks();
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
        key={rowKey(r)}
        assignment={r.item}
        timezone={tz}
        onToggleComplete={toggleComplete}
        onToggleStar={toggleStar}
        onUpdated={(id, patch) => update(id, patch)}
      />
    ) : (
      <TaskRow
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
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pb-8 pt-5 md:px-8 md:pt-10">
      <header className="today-rise flex flex-col items-start gap-3 pt-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-accent">
            {greeting === "Good morning" ? (
              <Sunrise className="size-3.5" strokeWidth={2.2} />
            ) : greeting === "Good afternoon" ? (
              <Sun className="size-3.5" strokeWidth={2.2} />
            ) : (
              <MoonStar className="size-3.5" strokeWidth={2.2} />
            )}
            {now.toFormat("EEEE, MMMM d")}
          </p>
          <h1 className="mt-1 text-balance text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-foreground sm:text-[40px]">
            {greeting}
            {firstName ? `, ${firstName}` : ""}.
          </h1>
          <p className="mt-1.5 text-[15px] text-foreground-muted">{summaryLine}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => setCustomizeOpen(true)}
            aria-label="Customize dashboard"
            className="glass relative flex size-9 shrink-0 items-center justify-center rounded-full text-foreground-muted transition-[transform,color] hover:text-foreground active:scale-95"
          >
            <SlidersHorizontal className="size-4" />
          </button>
          <PlanTomorrowTrigger />
        </div>
      </header>

      <CustomizeDashboardDialog open={customizeOpen} onOpenChange={setCustomizeOpen} />

      {widgets.stats && (dueThisWeekCount > 0 || missingAll.length > 0 || completedThisWeekCount > 0) && (
        <section className="today-rise glass relative flex items-center gap-5 rounded-[var(--radius-xl)] p-4 sm:p-5" style={{ animationDelay: "60ms" }}>
          <ProgressRing value={weekProgress} />
          <div className="grid min-w-0 flex-1 grid-cols-3 divide-x divide-border">
            <Stat value={dueThisWeekCount} label="Due this week" color="var(--accent)" />
            <Stat value={missingAll.length} label="Missing" color={missingAll.length ? "var(--danger)" : "var(--foreground-subtle)"} />
            <Stat value={completedThisWeekCount} label="Done this week" color="var(--success)" />
          </div>
        </section>
      )}

      {widgets.starred && starredCount > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="glass relative overflow-hidden rounded-[var(--radius-lg)]"
        >
          <div className="flex items-center gap-2 border-l-[3px] border-warning px-3.5 py-2.5">
            <Star className="size-3.5 shrink-0 fill-warning text-warning" />
            <h3 className="text-[13px] font-semibold text-foreground">Starred · {starredCount}</h3>
          </div>
          <div className="flex flex-col gap-0.5 border-t border-border p-1">
            {starredAssignments.slice(0, 5).map((a) => (
              <AssignmentRow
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
                key={t.id}
                task={t}
                timezone={tz}
                onToggleComplete={toggleTask}
                onToggleStar={toggleTaskStar}
                onDelete={deleteTask}
                onUpdated={updateTask}
              />
            ))}
          </div>
        </motion.section>
      )}

      {widgets.missingAlerts && missingAlerts.length > 0 && tab !== "missing" && (
        <motion.section
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="glass relative overflow-hidden rounded-[var(--radius-lg)]"
        >
          <div className="flex items-center gap-2 border-l-[3px] border-danger px-3.5 py-2.5">
            <AlertTriangle className="size-3.5 shrink-0 text-danger" />
            <h3 className="text-[13px] font-semibold text-danger">
              Missing — needs attention · {missingAlerts.length}
            </h3>
          </div>
          <div className="flex flex-col gap-0.5 border-t border-border p-1">
            {missingAlerts.map((a) => (
              <AssignmentRow
                key={a.id}
                assignment={a}
                timezone={tz}
                onToggleComplete={toggleComplete}
                onToggleStar={toggleStar}
                onUpdated={(id, patch) => update(id, patch)}
              />
            ))}
          </div>
        </motion.section>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="todo">To-do</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
          <TabsTrigger value="missing">Missing</TabsTrigger>
        </TabsList>

        <TabsContent value="todo" className="mt-4">
          {totalTodo === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-border p-10 text-center">
              <p className="text-sm text-foreground-subtle">Nothing due in the next 7 days. Enjoy the breathing room.</p>
            </div>
          ) : (
            <StaggerGroup className="flex flex-col gap-5">
              {days.map((day) => {
                if (day.assignments.length === 0 && day.tasks.length === 0) return null;
                const isToday = day.dt.hasSame(now, "day");
                return (
                  <StaggerItem key={day.key}>
                    <div className="mb-2 flex items-center gap-3 px-1">
                      <div
                        className={`flex w-10 shrink-0 flex-col items-center rounded-[12px] py-1 leading-none ${
                          isToday ? "bg-accent text-accent-foreground shadow-[var(--shadow-glow)]" : "glass relative text-foreground"
                        }`}
                      >
                        <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">{day.dt.toFormat("ccc")}</span>
                        <span className="mt-0.5 text-[17px] font-bold tabular-nums">{day.dt.toFormat("d")}</span>
                      </div>
                      <h3 className={`text-[15px] font-semibold tracking-tight ${isToday ? "text-foreground" : "text-foreground-muted"}`}>
                        {isToday ? "Today" : day.dt.hasSame(now.plus({ days: 1 }), "day") ? "Tomorrow" : day.dt.toFormat("EEEE")}
                      </h3>
                      <span className="ml-auto rounded-full bg-overlay-hover px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground-muted">
                        {day.assignments.length + day.tasks.length}
                      </span>
                    </div>
                    <div className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
                      <AnimatePresence initial={false}>
                        {day.assignments.map((a) => renderRow({ kind: "assignment", item: a }))}
                        {day.tasks.map((t) => renderRow({ kind: "task", item: t }))}
                      </AnimatePresence>
                    </div>
                  </StaggerItem>
                );
              })}
              {(anytimeAssignments.length > 0 || anytimeTasks.length > 0) && (
                <StaggerItem>
                  <h3 className="mb-2 px-1 text-[13px] font-semibold text-foreground-muted">Anytime</h3>
                  <div className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
                    <AnimatePresence initial={false}>
                      {anytimeAssignments.map((a) => renderRow({ kind: "assignment", item: a }))}
                      {anytimeTasks.map((t) => renderRow({ kind: "task", item: t }))}
                    </AnimatePresence>
                  </div>
                </StaggerItem>
              )}
            </StaggerGroup>
          )}
        </TabsContent>

        <TabsContent value="all" className="mt-4">
          {allRows.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-border p-10 text-center">
              <p className="text-sm text-foreground-subtle">Nothing on your plate at all. Impressive.</p>
            </div>
          ) : (
            <div className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
              <AnimatePresence initial={false}>{allRows.map(renderRow)}</AnimatePresence>
            </div>
          )}
        </TabsContent>

        <TabsContent value="completed" className="mt-4">
          {completedRows.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-border p-10 text-center">
              <p className="text-sm text-foreground-subtle">Nothing completed yet.</p>
            </div>
          ) : (
            <div className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
              {completedRows.map(renderRow)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="missing" className="mt-4">
          {missingAll.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-border p-10 text-center">
              <p className="text-sm text-foreground-subtle">Nothing missing. Every submission-worthy item is either turned in, excused, or not due yet.</p>
            </div>
          ) : (
            <div className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
              {missingAll.map((a) => (
                <AssignmentRow
                  key={a.id}
                  assignment={a}
                  timezone={tz}
                  onToggleComplete={toggleComplete}
                  onToggleStar={toggleStar}
                  onUpdated={(id, patch) => update(id, patch)}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ProgressRing({ value }: { value: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-[68px] shrink-0">
      <svg viewBox="0 0 64 64" className="size-full -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth="7" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="url(#today-ring)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          className="today-ring"
          style={{ "--ring-to": `${c * (1 - value)}px`, "--ring-from": `${c}px` } as React.CSSProperties}
        />
        <defs>
          <linearGradient id="today-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--success)" />
            <stop offset="100%" stopColor="var(--accent)" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="text-[15px] font-bold tabular-nums text-foreground">{Math.round(value * 100)}%</span>
        <span className="mt-0.5 text-[8.5px] font-semibold uppercase tracking-wider text-foreground-subtle">week</span>
      </div>
    </div>
  );
}

function Stat({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center px-1 text-center">
      <span className="text-[28px] font-bold leading-none tabular-nums tracking-tight" style={{ color }}>
        {value}
      </span>
      <span className="mt-1.5 truncate text-[11.5px] font-medium text-foreground-muted">{label}</span>
    </div>
  );
}
