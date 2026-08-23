import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const user = await requireUser();
    const courses = await prisma.course.findMany({
      where: { userId: user.id },
      include: { _count: { select: { assignments: { where: { deletedAt: null } } } } },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });
    return NextResponse.json({ courses });
  } catch (err) {
    return handleApiError(err);
  }
}
