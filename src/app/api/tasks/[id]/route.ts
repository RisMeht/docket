import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { taskUpdateSchema } from "@/lib/validations";
import { serializeTask } from "@/lib/task-dto";
import { spawnNextRepeat } from "@/lib/task-server";
import { shiftedReminder } from "@/lib/task-repeat";
import { serializeLinks } from "@/lib/task-links";
import { allowFocus } from "@/lib/rewards/server";

async function loadOwned(id: string, userId: string) {
  const task = await prisma.task.findUnique({ where: { id } });
  if (!task || task.userId !== userId) return null;
  return task;
}

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/tasks/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = taskUpdateSchema.parse(await request.json());
    const existing = await loadOwned(id, user.id);
    if (!existing) return jsonError("Not found", 404);

    const { addFocusMinutes, subtasks, courseId, reminderAt, links, ...rest } = body;
    const data: Record<string, unknown> = { ...rest };
    if (body.dueAt !== undefined) data.dueAt = body.dueAt ? new Date(body.dueAt) : null;
    if (links !== undefined) data.links = serializeLinks(links?.map((l) => ({ ...l, title: l.title ?? null })));
    if (subtasks !== undefined) data.subtasks = subtasks?.length ? JSON.stringify(subtasks) : null;
    if (courseId !== undefined) data.courseId = courseId && (await prisma.course.count({ where: { id: courseId, userId: user.id } })) ? courseId : null;
    if (reminderAt !== undefined) {
      data.reminderAt = reminderAt ? new Date(reminderAt) : null;
      data.reminderPushedAt = null;
    } else if (body.dueAt !== undefined) {
      // A reminder before the due date moves with it.
      const moved = shiftedReminder(existing.dueAt, body.dueAt ? new Date(body.dueAt) : null, existing.reminderAt);
      if (moved && moved.getTime() > Date.now()) {
        data.reminderAt = moved;
        data.reminderPushedAt = null;
      }
    }
    if (addFocusMinutes) {
      // Capped per request and per day on the server, whatever the client says.
      const allowed = await allowFocus(user.id, user.timezone, addFocusMinutes);
      if (allowed > 0) data.focusMinutes = (existing.focusMinutes ?? 0) + allowed;
    }
    if (body.completed === true) {
      data.completedAt = new Date();
      // Marking something done clears its flag and star — they exist to
      // surface what still needs attention, not to decorate finished work.
      data.priority = null;
      data.starred = false;
      data.status = null;
    }
    if (body.completed === false) data.completedAt = null;

    const task = await prisma.task.update({ where: { id }, data });

    // A repeating task, finished: the next one appears, same details,
    // steps unticked, moved to its next date (reminder moves with it).
    // A repeating task, finished: the next one appears.
    const next = body.completed === true && !existing.completed ? await spawnNextRepeat(existing, user.timezone) : null;
    return NextResponse.json({ task: serializeTask({ ...task, repeat: next ? null : task.repeat }), next: next ? serializeTask(next) : null });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/tasks/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const existing = await loadOwned(id, user.id);
    if (!existing) return jsonError("Not found", 404);
    await prisma.task.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
