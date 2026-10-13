import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { classBadgeLabels } from "@/lib/workspace-appearance";

export async function GET() {
  try {
    const user = await requireUser();
    // The syllabus is fetched only when it's opened (GET /api/courses/[id]);
    // the list just says whether there is one.
    const [courses, withSyllabus] = await Promise.all([
      prisma.course.findMany({
        where: { userId: user.id },
        omit: { syllabusBody: true },
        include: { _count: { select: { assignments: { where: { deletedAt: null } } } } },
        orderBy: [{ isActive: "desc" }, { name: "asc" }],
      }),
      prisma.course.findMany({ where: { userId: user.id, syllabusBody: { not: null } }, select: { id: true } }),
    ]);
    const hasSyllabus = new Set(withSyllabus.map((c) => c.id));
    const labels = classBadgeLabels(user.workspaceEmoji);
    return NextResponse.json({ courses: courses.map((course) => ({ ...course, syllabusBody: null, hasSyllabus: hasSyllabus.has(course.id), badgeLabel: labels[course.id] ?? course.courseCode })) });
  } catch (err) {
    return handleApiError(err);
  }
}
