import type { Task } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { nextOccurrence, type Repeat } from "@/lib/task-repeat";

/** A repeating task was just finished: create the next one (same details,
 * steps unticked, due date and reminder moved along) and stop the finished
 * one repeating so un-checking it can't fork a second chain. */
export async function spawnNextRepeat(existing: Task, timezone: string): Promise<Task | null> {
  if (!existing.repeat) return null;
  const base = existing.dueAt ?? new Date();
  const nextDue = nextOccurrence(base, existing.repeat as Repeat, timezone);
  const shift = nextDue.getTime() - base.getTime();
  let subtasks: string | null = null;
  try {
    subtasks = existing.subtasks ? JSON.stringify((JSON.parse(existing.subtasks) as { done: boolean }[]).map((s) => ({ ...s, done: false }))) : null;
  } catch {
    subtasks = null;
  }
  const next = await prisma.task.create({
    data: {
      userId: existing.userId,
      title: existing.title,
      description: existing.description,
      dueAt: existing.dueAt ? nextDue : null,
      priority: existing.priority,
      listId: existing.listId,
      starred: existing.starred,
      subtasks,
      courseId: existing.courseId,
      reminderAt: existing.reminderAt ? new Date(existing.reminderAt.getTime() + shift) : null,
      repeat: existing.repeat,
      estimateMinutes: existing.estimateMinutes,
      links: existing.links,
    },
  });
  await prisma.task.update({ where: { id: existing.id }, data: { repeat: null } });
  return next;
}
