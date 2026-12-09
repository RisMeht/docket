"use client";

import { RowList } from "@/components/motion/presence";
import { TaskRow } from "@/components/task/task-row";
import { useTaskActions, useTasks } from "@/lib/hooks";
import type { TaskDTO } from "@/lib/types";

/** Your own open tasks for one class, under its Canvas work. They're yours,
 * not the teacher's, so they keep the task look and open the task window. */
export function useClassTasks(courseId: string) {
  const { tasks } = useTasks();
  return tasks.filter((t) => t.courseId === courseId && !t.completed);
}

export function ClassTaskRows({ tasks, timezone }: { tasks: TaskDTO[]; timezone: string }) {
  const { toggleComplete, toggleStar, update, remove } = useTaskActions();

  return (
    <RowList className="flex flex-col gap-0.5 p-1 pt-0">
      {tasks.map((t) => (
        <TaskRow
          key={t.id}
          leavesOnToggle
          task={t}
          timezone={timezone}
          onToggleComplete={(id, completed) => void toggleComplete(id, completed)}
          onToggleStar={toggleStar}
          onDelete={(id) => void remove(id)}
          onUpdated={(id, p) => void update(id, p)}
        />
      ))}
    </RowList>
  );
}
