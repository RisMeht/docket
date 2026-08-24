"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { priorityRank } from "@/components/priority-flag";
import { StaggerGroup, StaggerItem } from "@/components/motion/stagger";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useAssignmentActions, useTasks, useMe } from "@/lib/hooks";
import { useAnimatedFilter } from "@/lib/use-animated-filter";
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
  const [focusSummary, setFocusSummary] = useState<string | null>(null);
  const [loadingFocus, setLoadingFocus] = useState(false);

  const tz = timezone ?? "America/New_York";
  const now = DateTime.now().setZone(tz);
  const greeting = now.hour < 12 ? "Good morning" : now.hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = me?.user?.name?.split(" ")[0];
  const windowEnd = now.startOf("day").plus({ days: WINDOW_DAYS });

  const missing = useMemo(() => assignments.filter((a) => a.status === "missing"), [assignments]);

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
      return current ? { tasks: current.tasks.map((t) => (t.id === id ? { ...t, completed } : t)) } : { tasks: [] };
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

  async function getFocusSummary() {
    setLoadingFocus(true);
    try {
      const res = await fetch("/api/ai/focus-summary", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't generate that");
      setFocusSummary(data.summary);
    } catch (err) {
      setFocusSummary(null);
      toast.error(err instanceof Error ? err.message : "Couldn't generate that");
    } finally {
      setLoadingFocus(false);
    }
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
    <div className="mx-auto flex max-w-2xl flex-col gap-6 p-4 md:p-8">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      >
        <p className="text-sm text-foreground-subtle">
          {now.toFormat("EEEE, MMMM d")}
        </p>
        <h2 className="mt-1 text-[26px] font-semibold tracking-tight">
          {greeting}
          {firstName ? `, ${firstName}` : ""}.
        </h2>
      </motion.div>

      {!focusSummary && !loadingFocus && (
        <button
          onClick={getFocusSummary}
          className="flex items-center gap-2 self-start rounded-full border border-accent/20 bg-accent-soft px-3.5 py-1.5 text-[13px] font-medium text-accent transition-colors hover:bg-accent-soft/80"
        >
          <Sparkles className="size-3.5" /> What should I focus on?
        </button>
      )}
      {loadingFocus && (
        <div className="flex items-center gap-2 self-start rounded-full border border-accent/20 bg-accent-soft px-3.5 py-1.5 text-[13px] font-medium text-accent">
          <Loader2 className="size-3.5 animate-spin" /> Thinking…
        </div>
      )}
      <AnimatePresence>
        {focusSummary && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="flex items-start gap-2.5 rounded-[var(--radius-lg)] border border-accent/20 bg-accent-soft p-4 text-[14px] leading-relaxed text-foreground">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" />
              {focusSummary}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {missing.length > 0 && tab !== "missing" && (
        <motion.section initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }}>
          <div className="mb-2 flex items-center gap-2 px-1">
            <AlertTriangle className="size-4 text-danger" />
            <h3 className="text-[13px] font-semibold text-danger">Missing — needs attention</h3>
          </div>
          <div className="flex flex-col gap-0.5 rounded-[var(--radius-lg)] border border-danger/20 bg-danger-soft/40 p-1">
            {missing.map((a) => (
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
                    <h3 className={`mb-2 px-1 text-[13px] font-semibold ${isToday ? "text-accent" : "text-foreground-muted"}`}>
                      {isToday ? "Today" : day.dt.toFormat("EEEE")}
                      <span className="ml-1.5 font-normal text-foreground-subtle">{day.dt.toFormat("MMM d")}</span>
                    </h3>
                    <div className="flex flex-col gap-0.5 rounded-[var(--radius-lg)] border border-border bg-surface p-1">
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
                  <div className="flex flex-col gap-0.5 rounded-[var(--radius-lg)] border border-border bg-surface p-1">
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
            <div className="flex flex-col gap-0.5 rounded-[var(--radius-lg)] border border-border bg-surface p-1">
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
            <div className="flex flex-col gap-0.5 rounded-[var(--radius-lg)] border border-border bg-surface p-1">
              {completedRows.map(renderRow)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="missing" className="mt-4">
          {missing.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-border p-10 text-center">
              <p className="text-sm text-foreground-subtle">Nothing missing. Every submission-worthy item is either turned in, excused, or not due yet.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-0.5 rounded-[var(--radius-lg)] border border-border bg-surface p-1">
              {missing.map((a) => (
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
