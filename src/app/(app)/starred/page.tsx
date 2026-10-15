"use client";

import { RowList } from "@/components/motion/presence";
import { Star } from "@/components/icons";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { useAssignmentActions, useTasks } from "@/lib/hooks";
import type { TaskDTO } from "@/lib/types";

export default function StarredPage() {
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions();
  const { tasks, mutate: mutateTasks } = useTasks();

  const tz = timezone ?? "America/New_York";
  const starredAssignments = assignments.filter((a) => a.starred);
  const starredTasks = tasks.filter((t) => t.starred);
  const isEmpty = starredAssignments.length === 0 && starredTasks.length === 0;

  async function toggleTask(id: string, completed: boolean) {
    await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed }),
    });
    mutateTasks();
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
    await mutateTasks(
      async (current) => {
        await fetch(`/api/tasks/${id}`, { method: "DELETE" });
        return current ? { tasks: current.tasks.filter((t) => t.id !== id) } : current;
      },
      { optimisticData: (current) => (current ? { tasks: current.tasks.filter((t) => t.id !== id) } : { tasks: [] }), rollbackOnError: true, revalidate: true }
    );
  }
  async function updateTask(id: string, patch: Partial<TaskDTO>) {
    await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    mutateTasks();
  }

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="h-24 animate-pulse rounded-[var(--radius-lg)] bg-surface" />
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="glass mx-4 my-10 flex flex-col items-center justify-center gap-3 rounded-[var(--radius-xl)] px-6 py-14 text-center md:mx-auto md:max-w-md">
        <Star className="size-8 text-foreground-subtle" />
        <p className="text-[15px] font-medium text-foreground">Nothing starred</p>
        <p className="max-w-sm text-sm text-foreground-subtle">
          Star an assignment or task to keep it here.
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
    <RowList className="glass relative flex flex-col gap-1 rounded-[var(--radius-lg)] p-1">
      {starredAssignments.map((a) => (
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
      {starredTasks.map((t) => (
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
    </div>
  );
}
