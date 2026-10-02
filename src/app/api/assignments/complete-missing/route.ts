import { NextResponse, after } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { classifyAssignment, needsCanvasSubmission } from "@/lib/status";
import { markModuleItemDoneOnCanvas } from "@/lib/canvas/module-completion";
import { syncAssignmentPlannerComplete } from "@/lib/canvas/planner-completion";

export const maxDuration = 60;

/**
 * Marks every missing/overdue assignment that doesn't need a real Canvas
 * submission (on paper, in class, no submission) as done in Docket. Canvas
 * can only "complete" work through a submission, so these pile up as
 * missing even when the student actually did them.
 */
export async function POST() {
  try {
    const user = await requireUser();
    const assignments = await prisma.assignment.findMany({
      where: { userId: user.id, deletedAt: null, course: { isActive: true, archived: false } },
    });

    const targets = assignments.filter((a) => {
      const parsed = { ...a, submissionTypes: JSON.parse(a.submissionTypes) as string[] };
      const status = classifyAssignment(parsed, user.timezone);
      return (status === "missing" || status === "overdue") && !needsCanvasSubmission(parsed);
    });

    if (targets.length > 0) {
      await prisma.assignment.updateMany({
        where: { id: { in: targets.map((a) => a.id) } },
        data: { completedOverride: true, completedAt: new Date(), priority: null, starred: false },
      });

      // Mirror onto Canvas like the single-assignment toggle does, after the
      // response so a long list doesn't keep the popup spinning. Best-effort.
      after(async () => {
        for (const a of targets) {
          try {
            await markModuleItemDoneOnCanvas(user.id, a.courseId, a.canvasId);
          } catch {}
          try {
            await syncAssignmentPlannerComplete(user.id, a.canvasId, true);
          } catch {}
        }
      });
    }

    return NextResponse.json({ completed: targets.length });
  } catch (err) {
    return handleApiError(err);
  }
}
