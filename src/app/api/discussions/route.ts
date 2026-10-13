import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const user = await requireUser();
    const topics = await prisma.discussionTopic.findMany({
      where: { userId: user.id, deletedAt: null, course: { isActive: true, archived: false } },
      include: { course: { omit: { syllabusBody: true } } },
      orderBy: [{ postedAt: "desc" }],
    });
    return NextResponse.json({ topics });
  } catch (err) {
    return handleApiError(err);
  }
}
