import type { Task } from "@prisma/client";
import { parseSubtasks } from "@/lib/task-repeat";

/** A task as the client sees it (subtasks parsed). */
export function serializeTask(t: Task) {
  return { ...t, subtasks: parseSubtasks(t.subtasks) };
}
