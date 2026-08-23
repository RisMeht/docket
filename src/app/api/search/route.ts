import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    if (q.length < 1) return NextResponse.json({ assignments: [], tasks: [], notes: [], courses: [] });

    const [assignments, tasks, notes, courses] = await Promise.all([
      prisma.assignment.findMany({
        where: { userId: user.id, deletedAt: null, name: { contains: q } },
        include: { course: true },
        take: 20,
      }),
      prisma.task.findMany({
        where: { userId: user.id, title: { contains: q } },
        take: 20,
      }),
      prisma.note.findMany({
        where: { userId: user.id, OR: [{ title: { contains: q } }, { body: { contains: q } }] },
        take: 20,
      }),
      prisma.course.findMany({
        where: { userId: user.id, name: { contains: q } },
        take: 10,
      }),
    ]);

    return NextResponse.json({ assignments, tasks, notes, courses });
  } catch (err) {
    return handleApiError(err);
  }
}
