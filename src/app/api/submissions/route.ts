import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { fetchCanvasCourseSubmissions } from "@/lib/canvas/client";
import { toSubmissionView, type SubmissionView } from "@/lib/canvas/submissions";

export const maxDuration = 60;

/**
 * Every assignment's submission and comment thread in one go (one Canvas
 * call per class), loaded in the background so an assignment window opens
 * with them already there instead of popping in after.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection?.encryptedToken || connection.connectionSource === "extension") return NextResponse.json({ connected: false, byAssignment: {} });

    const [token, courses] = await Promise.all([
      getFreshCanvasToken(connection),
      prisma.course.findMany({
        where: { userId: user.id, isActive: true, archived: false },
        select: { id: true, canvasId: true, assignments: { where: { deletedAt: null }, select: { id: true, canvasId: true } } },
      }),
    ]);

    const byAssignment: Record<string, SubmissionView> = {};
    const load = async (course: (typeof courses)[number]) => {
      const ids = new Map(course.assignments.map((a) => [a.canvasId, a.id]));
      const subs = await fetchCanvasCourseSubmissions(connection.baseUrl, token, Number(course.canvasId), { history: true }).catch(() => []);
      for (const sub of subs) {
        const id = ids.get(String(sub.assignment_id));
        if (id) byAssignment[id] = toSubmissionView(sub);
      }
    };
    // A few classes at a time so Canvas isn't hit with every class at once.
    for (let i = 0; i < courses.length; i += 6) await Promise.all(courses.slice(i, i + 6).map(load));

    return NextResponse.json({ connected: true, byAssignment });
  } catch (err) {
    return handleApiError(err);
  }
}
