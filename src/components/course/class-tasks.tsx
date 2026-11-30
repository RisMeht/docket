"use client";

import { RowList } from "@/components/motion/presence";
import { TaskRow } from "@/components/task/task-row";
import { useTasks } from "@/lib/hooks";
import type { TaskDTO } from "@/lib/types";

/** Your own open tasks for one class, under its Canvas work. They're yours,
 * not the teacher's, so they keep the task look and open the task window. */
export function useClassTasks(courseId: string) {
  const { tasks } = useTasks();
  return tasks.filter((t) => t.courseId === courseId && !t.completed);
}

export function ClassTaskRows({ tasks, timezone }: { tasks: TaskDTO[]; timezone: string }) {
  const { mutate } = useTasks();

  async function patch(id: string, body: Partial<TaskDTO>) {
    await mutate(
      async (cur) => {
        const res = await fetch(`/api/tasks/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (!res.ok) throw new Error();
        const data = await res.json();
        const list = (cur?.tasks ?? []).map((t) => (t.id === id ? (data.task as TaskDTO) : t));
        return { tasks: data.next ? [...list, data.next as TaskDTO] : list };
      },
      { optimisticData: (cur) => ({ tasks: (cur?.tasks ?? []).map((t) => (t.id === id ? { ...t, ...body } : t)) }), rollbackOnError: true, revalidate: false }
    );
  }
  async function remove(id: string) {
    await mutate(
      async (cur) => {
        await fetch(`/api/tasks/${id}`, { method: "DELETE" });
        return { tasks: (cur?.tasks ?? []).filter((t) => t.id !== id) };
      },
      { optimisticData: (cur) => ({ tasks: (cur?.tasks ?? []).filter((t) => t.id !== id) }), rollbackOnError: true, revalidate: false }
    );
  }

  return (
    <RowList className="flex flex-col gap-0.5 p-1 pt-0">
      {tasks.map((t) => (
        <TaskRow
          key={t.id}
          leavesOnToggle
          task={t}
          timezone={timezone}
          onToggleComplete={(id, completed) => void patch(id, { completed })}
          onToggleStar={(id, starred) => void patch(id, { starred })}
          onDelete={(id) => void remove(id)}
          onUpdated={(id, p) => void patch(id, p)}
        />
      ))}
    </RowList>
  );
}
