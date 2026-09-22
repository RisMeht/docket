import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { assignmentUpdateSchema } from "@/lib/validations";
import { needsCanvasSubmission } from "@/lib/status";
import { markModuleItemDoneOnCanvas } from "@/lib/canvas/module-completion";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/assignments/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = assignmentUpdateSchema.parse(await request.json());

    const existing = await prisma.assignment.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) return jsonError("Not found", 404);

    const data: Record<string, unknown> = { ...body };
    if (body.reminderAt !== undefined) {
      data.reminderAt = body.reminderAt ? new Date(body.reminderAt) : null;
    }
    if (body.completedOverride === true) {
      data.completedAt = new Date();
      // Marking something done clears its flag and star — they exist to
      // surface what still needs attention, not to decorate finished work.
      data.priority = null;
      data.starred = false;
    }
    if (body.completedOverride === false || body.completedOverride === null) data.completedAt = null;

    const updated = await prisma.assignment.update({ where: { id }, data });

    // Freshly marked done in Docket, and nothing here actually requires an
    // online Canvas submission (on-paper, in-class, not-graded, already
    // submitted, etc.) — so it's safe to also flip the linked module's
    // "mark as done" completion requirement on Canvas, the one real
    // student-facing completion toggle Canvas's API exposes. Best-effort:
    // most assignments aren't tied to a must_mark_done module item (that's
    // an instructor's module-design choice, not something Docket or the
    // student controls — Canvas simply has no "done" concept for a plain
    // assignment outside of submission or that specific module setting),
    // and a missing connection or a Canvas API hiccup shouldn't block the
    // local completion the user just asked for.
    let canvasModuleSync: "marked" | null = null;
    if (
      body.completedOverride === true &&
      !needsCanvasSubmission({
        dueAt: existing.dueAt,
        submissionTypes: JSON.parse(existing.submissionTypes) as string[],
        submissionStatus: existing.submissionStatus,
        excused: existing.excused,
        missingFlag: existing.missingFlag,
        completedOverride: existing.completedOverride,
      })
    ) {
      try {
        const result = await markModuleItemDoneOnCanvas(user.id, existing.courseId, existing.canvasId);
        if (result.marked) canvasModuleSync = "marked";
      } catch {
        // silent — the manual "Also mark done on Canvas" button in the
        // assignment dialog surfaces real failures if the user notices
      }
    }

    return NextResponse.json({ assignment: updated, canvasModuleSync });
  } catch (err) {
    return handleApiError(err);
  }
}
