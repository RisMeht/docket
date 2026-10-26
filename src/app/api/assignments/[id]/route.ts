import { NextRequest, NextResponse } from "next/server";
import { setItemPlan } from "@/lib/plan-items";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { assignmentUpdateSchema } from "@/lib/validations";
import { needsCanvasSubmission } from "@/lib/status";
import { markModuleItemDoneOnCanvas, unmarkModuleItemDoneOnCanvas } from "@/lib/canvas/module-completion";
import { syncAssignmentPlannerComplete } from "@/lib/canvas/planner-completion";

/** One assignment's description (lists don't carry it). */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/assignments/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const a = await prisma.assignment.findUnique({ where: { id }, select: { userId: true, description: true } });
    if (!a || a.userId !== user.id) return jsonError("Not found", 404);
    return NextResponse.json({ description: a.description }, { headers: { "Cache-Control": "private, max-age=60" } });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/assignments/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = assignmentUpdateSchema.parse(await request.json());

    const existing = await prisma.assignment.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) return jsonError("Not found", 404);

    const { estimateMinutes, plannedFor, ...rest } = body;
    if (estimateMinutes !== undefined || plannedFor !== undefined) await setItemPlan(user.id, "assignment", id, { estimateMinutes, plannedFor });
    const data: Record<string, unknown> = { ...rest };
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

    // Docket's completion toggle drives Canvas's module "mark as done"
    // completion requirement both ways — the one real student-facing
    // completion toggle Canvas's API exposes. Best-effort in both
    // directions: most assignments aren't tied to a must_mark_done module
    // item at all (that's an instructor's module-design choice, not
    // something Docket or the student controls), and a missing connection
    // or a Canvas API hiccup shouldn't block the local completion change
    // the user just asked for.
    let canvasModuleSync: "marked" | "unmarked" | null = null;
    if (
      body.completedOverride === true &&
      !needsCanvasSubmission({
        dueAt: existing.dueAt,
        submissionTypes: JSON.parse(existing.submissionTypes) as string[],
        submissionStatus: existing.submissionStatus,
      submittedAt: existing.submittedAt,
        excused: existing.excused,
        missingFlag: existing.missingFlag,
        completedOverride: existing.completedOverride,
      })
    ) {
      // Skipped when the assignment still needs a real Canvas submission —
      // flipping the module's completion flag without one would make it
      // look done on Canvas when nothing was actually turned in.
      try {
        const result = await markModuleItemDoneOnCanvas(user.id, existing.courseId, existing.canvasId);
        if (result.marked) canvasModuleSync = "marked";
      } catch {
        // silent — a Canvas-side hiccup here shouldn't block completing
        // the assignment locally; the next toggle will retry the sync
      }
    } else if (body.completedOverride === false || body.completedOverride === null) {
      try {
        const result = await unmarkModuleItemDoneOnCanvas(user.id, existing.courseId, existing.canvasId);
        if (result.unmarked) canvasModuleSync = "unmarked";
      } catch {
        // silent, same as above
      }
    }

    // Separately, always mirror the toggle onto the student's own Canvas
    // planner/to-do list (the general "mark done" checkbox — what apps
    // like BetterCampus use) — a purely personal completion flag with no
    // submission/grading meaning, so unlike the module sync above it's not
    // gated on needsCanvasSubmission.
    if (body.completedOverride === true || body.completedOverride === false || body.completedOverride === null) {
      try {
        await syncAssignmentPlannerComplete(user.id, existing.canvasId, body.completedOverride === true);
      } catch {
        // silent — same non-blocking contract as the module sync above
      }
    }

    return NextResponse.json({ assignment: updated, canvasModuleSync });
  } catch (err) {
    return handleApiError(err);
  }
}
