import type { Task } from "@prisma/client";
import { parseSubtasks } from "@/lib/task-repeat";
import { parseLinks } from "@/lib/task-links";

/** A task as the client sees it (steps and links parsed). */
export function serializeTask(t: Task) {
  return { ...t, subtasks: parseSubtasks(t.subtasks), links: parseLinks(t.links), status: t.status === "doing" ? ("doing" as const) : null };
}
