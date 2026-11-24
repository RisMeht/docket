import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { goalChangeSchema, goalsFromJson, withGoal } from "@/lib/grade-goals";

/** The student's grade goals (see lib/grade-goals). */
export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ goals: goalsFromJson(user.workspaceEmoji) });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Set or clear one class's goal. */
export async function PUT(request: NextRequest) {
  try {
    const user = await requireUser();
    const { courseId, goal } = goalChangeSchema.parse(await request.json());
    if (goal != null && !(await prisma.course.count({ where: { id: courseId, userId: user.id } }))) {
      return NextResponse.json({ error: "That class isn't yours" }, { status: 404 });
    }
    const next = withGoal(user.workspaceEmoji, courseId, goal);
    await prisma.user.update({ where: { id: user.id }, data: { workspaceEmoji: next } });
    return NextResponse.json({ goals: goalsFromJson(next) });
  } catch (err) {
    return handleApiError(err);
  }
}
