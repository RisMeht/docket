import { NextRequest, NextResponse } from "next/server";
import { aiAllowed } from "@/lib/ai-limit";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { isAiConfigured, suggestTaskSteps } from "@/lib/ai";
import { parseSubtasks } from "@/lib/task-repeat";
import { adminTablesReady } from "@/lib/admin-tables";

// The window sends what's typed so far (it may not be saved yet).
const bodySchema = z.object({ taskId: z.string().min(1).max(40), title: z.string().trim().max(300).optional(), notes: z.string().max(4000).optional() });

export const maxDuration = 30;

/** "Break it into steps": suggests a checklist for a task. Nothing is saved
 * here; the task window adds the steps the student taps. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!isAiConfigured()) return jsonError("AI isn't configured on this deployment.", 501);
    const blocked = await aiAllowed(user, "small");
    if (blocked) return blocked;
    const { taskId, title, notes } = bodySchema.parse(await request.json());
    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task || task.userId !== user.id) return jsonError("Not found", 404);
    const course = task.courseId ? await prisma.course.findUnique({ where: { id: task.courseId }, select: { name: true } }) : null;
    const steps = await suggestTaskSteps({
      title: title || task.title,
      notes: notes ?? task.description,
      className: course?.name,
      estimateMinutes: task.estimateMinutes,
      existing: parseSubtasks(task.subtasks).map((s) => s.title),
    });
    if (!steps.length) return jsonError("Couldn't come up with steps for this one.", 422);
    if (await adminTablesReady()) {
      const day = new Date().toISOString().slice(0, 10);
      await prisma.aiUsage
        .upsert({ where: { userId_day: { userId: user.id, day } }, create: { userId: user.id, day, requests: 1, tokensIn: 0, tokensOut: 0 }, update: { requests: { increment: 1 } } })
        .catch(() => {});
    }
    return NextResponse.json({ steps });
  } catch (err) {
    return handleApiError(err);
  }
}
