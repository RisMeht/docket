"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { DateTime } from "luxon";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { StaggerGroup, StaggerItem } from "@/components/motion/stagger";
import { useAssignmentActions, useTasks, useMe } from "@/lib/hooks";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";

const WINDOW_DAYS = 7;

export default function TodayPage() {
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions();
  const { tasks, mutate: mutateTasks } = useTasks();
  const { data: me } = useMe();

  const tz = timezone ?? "America/New_York";
  const now = DateTime.now().setZone(tz);
  const greeting = now.hour < 12 ? "Good morning" : now.hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = me?.user?.name?.split(" ")[0];

  const windowStart = now.startOf("day");
  const windowEnd = windowStart.plus({ days: WINDOW_DAYS });

  const missing = useMemo(() => assignments.filter((a) => a.status === "missing"), [assignments]);

  const days = useMemo(() => {
    const list: { key: string; dt: DateTime; assignments: AssignmentDTO[]; tasks: TaskDTO[] }[] = [];
    for (let i = 0; i < WINDOW_DAYS; i++) {
      const dt = windowStart.plus({ days: i });
      // Never show anything dated before today here — missing items (which
      // are always past-due by definition) live in their own banner above,
      // regardless of how old they are.
      const dayAssignments = assignments.filter((a) => {
        if (!a.dueAt || a.status === "completed" || a.status === "missing") return false;
        const due = DateTime.fromISO(a.dueAt, { zone: "utc" }).setZone(tz);
        return due.hasSame(dt, "day");
      });
      const dayTasks = tasks.filter((t) => {
        if (!t.dueAt || t.completed) return false;
        const due = DateTime.fromISO(t.dueAt).setZone(tz);
        return due.hasSame(dt, "day");
      });
      list.push({ key: dt.toISODate() ?? String(i), dt, assignments: dayAssignments, tasks: dayTasks });
    }
    return list;
  }, [assignments, tasks, tz, windowStart]);

  const totalInWindow = days.reduce((sum, d) => sum + d.assignments.length + d.tasks.length, 0);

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

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl p-4 md:p-8">
        <div className="h-24 animate-pulse rounded-[var(--radius-lg)] bg-surface" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 p-4 md:p-8">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      >
        <p className="text-sm text-foreground-subtle">
          Next 7 days · {now.toFormat("MMM d")} – {windowEnd.minus({ days: 1 }).toFormat("MMM d")}
        </p>
        <div className="mt-1 flex items-baseline justify-between">
          <h2 className="text-[26px] font-semibold tracking-tight">
            {greeting}
            {firstName ? `, ${firstName}` : ""}.
          </h2>
          <span className="text-sm text-foreground-subtle">{totalInWindow} upcoming</span>
        </div>
      </motion.div>

      {missing.length > 0 && (
        <motion.section
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3, delay: 0.05 }}
        >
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

      {totalInWindow === 0 ? (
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
                  {day.assignments.map((a) => (
                    <AssignmentRow
                      key={a.id}
                      assignment={a}
                      timezone={tz}
                      onToggleComplete={toggleComplete}
                      onToggleStar={toggleStar}
                      onUpdated={(id, patch) => update(id, patch)}
                    />
                  ))}
                  {day.tasks.map((t) => (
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
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      )}
    </div>
  );
}
