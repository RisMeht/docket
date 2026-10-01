import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

/**
 * People search for the search sheet (everything else is searched instantly
 * in the browser from data that's already loaded). Matching happens here in
 * JS so it's case-insensitive on every database — Postgres `contains` is
 * case-sensitive, which made "smith" miss "Ms. Smith" in production.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const q = request.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";
    if (q.length < 2) return NextResponse.json({ people: [] });

    const roster = await prisma.coursePerson.findMany({
      where: { userId: user.id, deletedAt: null, course: { isActive: true, archived: false } },
      select: { id: true, name: true, role: true, avatarUrl: true, courseId: true, course: { select: { id: true, name: true, courseCode: true, color: true } } },
      take: 3000,
    });
    const people = roster
      .filter((p) => p.name.toLowerCase().includes(q))
      .sort((a, b) => Number(b.role === "teacher") - Number(a.role === "teacher") || a.name.localeCompare(b.name))
      .slice(0, 12);

    return NextResponse.json({ people });
  } catch (err) {
    return handleApiError(err);
  }
}
