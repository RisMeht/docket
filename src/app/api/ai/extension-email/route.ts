import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DateTime } from "luxon";
import { aiAllowed } from "@/lib/ai-limit";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { draftExtensionEmail, isAiConfigured } from "@/lib/ai";

const bodySchema = z.object({ assignmentId: z.string().min(1).max(40), reason: z.string().trim().max(300).optional() });

export const maxDuration = 30;

/** Drafts an extension email for one of the student's own assignments.
 * Only returns text: the student edits it and sends it themselves. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!isAiConfigured()) return jsonError("AI isn't configured on this deployment.", 501);
    const blocked = await aiAllowed(user, "small");
    if (blocked) return blocked;
    const { assignmentId, reason } = bodySchema.parse(await request.json());
    const a = await prisma.assignment.findUnique({ where: { id: assignmentId }, include: { course: { select: { id: true, name: true } } } });
    if (!a || a.userId !== user.id) return jsonError("Not found", 404);
    const teacher = await prisma.coursePerson.findFirst({ where: { userId: user.id, courseId: a.courseId, role: "teacher", deletedAt: null }, select: { name: true } });
    const zone = user.timezone || "America/New_York";
    const due = a.dueAt ? DateTime.fromJSDate(a.dueAt).setZone(zone).toFormat("cccc, LLL d 'at' h:mm a") : "soon";
    const draft = await draftExtensionEmail({ studentName: user.name ?? null, teacher: teacher?.name ?? null, className: a.course.name, assignment: a.name, due, reason });
    return NextResponse.json({ ...draft, teacher: teacher?.name ?? null, courseId: a.course.id });
  } catch (err) {
    return handleApiError(err);
  }
}
