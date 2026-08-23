"use client";

import { useMemo } from "react";
import { AlertTriangle, Sun, Flame, CheckCircle2 } from "lucide-react";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { StatCard } from "@/components/stat-card";
import { useAssignmentActions, useTasks, useMe } from "@/lib/hooks";
import { DateTime } from "luxon";

export default function TodayPage() {
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions();
  const { tasks, mutate: mutateTasks } = useTasks();
  const { data: me } = useMe();

  const tz = timezone ?? "America/New_York";
  const now = DateTime.now().setZone(tz);
  const greeting = now.hour < 12 ? "Good morning" : now.hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = me?.user?.name?.split(" ")[0];

  const missing = useMemo(() => assignments.filter((a) => a.status === "missing"), [assignments]);
  const dueToday = useMemo(
    () => assignments.filter((a) => a.status === "due_today").sort((a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? "")),
    [assignments]
  );
  const overdue = useMemo(() => assignments.filter((a) => a.status === "overdue"), [assignments]);
  const tasksToday = useMemo(
    () => tasks.filter((t) => !t.completed && t.dueAt && DateTime.fromISO(t.dueAt).setZone(tz).hasSame(now, "day")),
    [tasks, tz, now]
  );

  async function toggleTask(id: string, completed: boolean) {
    await mutateTasks(
      async (current) => {
        await fetch(`/api/tasks/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completed }),
        });
        return current;
      },
      {
        optimisticData: (current) =>
          current ? { tasks: current.tasks.map((t) => (t.id === id ? { ...t, completed } : t)) } : { tasks: [] },
        rollbackOnError: true,
        revalidate: true,
      }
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

  const totalToday = dueToday.length + tasksToday.length;
  const doneCount = assignments.filter((a) => a.status === "completed").length;

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="h-24 animate-pulse rounded-[var(--radius-lg)] bg-surface" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 p-4 md:p-8">
      <div>
        <p className="text-sm text-foreground-subtle">{now.toFormat("EEEE, MMMM d")}</p>
        <h2 className="mt-1 text-[26px] font-semibold tracking-tight">
          {greeting}
          {firstName ? `, ${firstName}` : ""}.
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Due today" value={totalToday} icon={<Sun className="size-4" />} tone="accent" />
        <StatCard label="Missing" value={missing.length} icon={<AlertTriangle className="size-4" />} tone={missing.length ? "danger" : "neutral"} />
        <StatCard label="Overdue" value={overdue.length} icon={<Flame className="size-4" />} tone={overdue.length ? "warning" : "neutral"} />
        <StatCard label="Completed" value={doneCount} icon={<CheckCircle2 className="size-4" />} tone="success" />
      </div>

      {missing.length > 0 && (
        <section>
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
        </section>
      )}

      <section>
        <h3 className="mb-2 px-1 text-[13px] font-semibold text-foreground-muted">Due today</h3>
        {totalToday === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-dashed border-border p-8 text-center">
            <p className="text-sm text-foreground-subtle">Nothing due today. Enjoy the breathing room.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-0.5 rounded-[var(--radius-lg)] border border-border bg-surface p-1">
            {dueToday.map((a) => (
              <AssignmentRow
                key={a.id}
                assignment={a}
                timezone={tz}
                onToggleComplete={toggleComplete}
                onToggleStar={toggleStar}
                onUpdated={(id, patch) => update(id, patch)}
              />
            ))}
            {tasksToday.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                timezone={tz}
                onToggleComplete={toggleTask}
                onToggleStar={toggleTaskStar}
                onDelete={deleteTask}
              />
            ))}
          </div>
        )}
      </section>

      {overdue.length > 0 && (
        <section>
          <h3 className="mb-2 px-1 text-[13px] font-semibold text-warning">Overdue</h3>
          <div className="flex flex-col gap-0.5 rounded-[var(--radius-lg)] border border-warning/20 bg-warning-soft/30 p-1">
            {overdue.map((a) => (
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
        </section>
      )}
    </div>
  );
}
