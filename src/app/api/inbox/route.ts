import { NextRequest, NextResponse } from "next/server";
import { hit, tooMany } from "@/lib/rate-limit";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { z } from "zod";
import { CanvasActionError, startThread } from "@/lib/canvas/inbox-actions";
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

const newSchema = z.object({ courseId: z.string().min(1).max(40), personIds: z.array(z.string().max(40)).min(1).max(50), subject: z.string().max(255).default(""), body: z.string().min(1).max(10_000), attachmentIds: z.array(z.string().regex(/^\d+$/)).max(10).optional() });

/** Sends a new message to people in a class. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    // New Canvas messages to teachers: enough for real use, not for spam.
    const limit = await hit(`compose:${user.id}`, 20, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter, "You've sent a lot of messages this hour. Try again a little later.");
    await startThread(user.id, newSchema.parse(await request.json()));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof CanvasActionError) return jsonError(err.message, err.status);
    return handleApiError(err);
  }
}
