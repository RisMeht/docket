import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

/** Canvas calendar events (not assignments) — class trips, test days, etc. */
export async function GET() {
  try {
    const user = await requireUser();
    const events = await prisma.canvasEvent.findMany({
      where: { userId: user.id, deletedAt: null },
      include: { course: { select: { id: true, name: true, courseCode: true, color: true } } },
      orderBy: { startAt: "asc" },
    });
    return NextResponse.json({ events });
  } catch (err) {
    return handleApiError(err);
  }
}
