import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { classifyAssignment } from "@/lib/status";

export async function GET() {
  try {
    const user = await requireUser();
    const assignments = await prisma.assignment.findMany({
      where: { userId: user.id, deletedAt: null, course: { isActive: true, archived: false } },
      // Lists never carry the heavy text: descriptions load when an
      // assignment is opened (GET /api/assignments/[id]), and the class's
      // syllabus isn't repeated on every assignment. This is most of the
      // database's network transfer.
      omit: { description: true },
      include: { course: { omit: { syllabusBody: true } } },
      orderBy: [{ dueAt: "asc" }],
    });

    const withStatus = assignments.map((a) => {
      const submissionTypes = JSON.parse(a.submissionTypes) as string[];
      return {
        ...a,
        submissionTypes,
        status: classifyAssignment({ ...a, submissionTypes }, user.timezone),
      };
    });

    return NextResponse.json({ assignments: withStatus, timezone: user.timezone });
  } catch (err) {
    return handleApiError(err);
  }
}
