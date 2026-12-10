import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { classifyAssignment } from "@/lib/status";
import { planMap, type PlanInfo } from "@/lib/plan-items";

export async function GET() {
  try {
    const user = await requireUser();
    const assignments = await prisma.assignment.findMany({
      where: { userId: user.id, deletedAt: null, course: { isActive: true, archived: false } },
      // Lists never carry the heavy text: descriptions load when an
      // assignment is opened (GET /api/assignments/[id]), and the class's
      // syllabus isn't repeated on every assignment. This is most of the
      // database's network transfer.
      // Also left out: bookkeeping columns no screen reads (who owns the
      // row, sync and push timestamps), and of each class only what a row
      // shows. Every page's first paint carries this list in its HTML, so
      // every byte here is paid on every open.
      omit: { description: true, userId: true, createdAt: true, updatedAt: true, deletedAt: true, canvasUpdatedAt: true, reminderPushedAt: true, dueSoonPushedAt: true },
      include: { course: { select: { id: true, canvasId: true, name: true, courseCode: true, term: true, isActive: true, color: true, archived: true } } },
      orderBy: [{ dueAt: "asc" }],
    });

    const plans = await planMap(user.id).catch(() => new Map<string, PlanInfo>());
    const withStatus = assignments.map((a) => {
      const submissionTypes = JSON.parse(a.submissionTypes) as string[];
      const plan = plans.get(`assignment:${a.id}`);
      return {
        ...a,
        estimateMinutes: plan?.estimateMinutes ?? null,
        plannedFor: plan?.plannedFor ?? null,
        submissionTypes,
        status: classifyAssignment({ ...a, submissionTypes }, user.timezone),
      };
    });

    return NextResponse.json({ assignments: withStatus, timezone: user.timezone });
  } catch (err) {
    return handleApiError(err);
  }
}
