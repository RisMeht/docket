import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { classBadgeLabels } from "@/lib/workspace-appearance";

export async function GET() {
  try {
    const user = await requireUser();
    const courses = await prisma.course.findMany({
      where: { userId: user.id },
      include: { _count: { select: { assignments: { where: { deletedAt: null } } } } },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });
    const labels = classBadgeLabels(user.workspaceEmoji);
    return NextResponse.json({ courses: courses.map((course) => ({ ...course, badgeLabel: labels[course.id] ?? course.courseCode })) });
  } catch (err) {
    return handleApiError(err);
  }
}
