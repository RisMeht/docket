import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

/** The student's Canvas Inbox threads, newest first (optionally one course's). */
export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const courseId = request.nextUrl.searchParams.get("courseId");
    const threads = await prisma.canvasConversation.findMany({
      where: { userId: user.id, deletedAt: null, ...(courseId ? { courseId } : {}) },
      include: { course: { select: { id: true, name: true, courseCode: true, color: true } } },
      orderBy: { lastMessageAt: "desc" },
      take: 200,
    });
    return NextResponse.json({
      threads: threads.map(({ messagesJson, participants, ...t }) => ({
        ...t,
        participants: JSON.parse(participants) as string[],
        messages: (JSON.parse(messagesJson) as { attachments?: unknown[] }[]).map((m) => ({ ...m, attachments: m.attachments ?? [] })),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
