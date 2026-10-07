import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";
import { adminUserId } from "@/lib/admin-messaging";

/** The student's conversation with Docket (the admin). */
export async function GET() {
  try {
    const user = await requireUser();
    if (!(await adminTablesReady())) return NextResponse.json({ messages: [], unread: 0 });
    const messages = await prisma.adminMessage.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, take: 200, select: { id: true, fromAdmin: true, body: true, createdAt: true, readAt: true } });
    return NextResponse.json({ messages, unread: messages.filter((m) => m.fromAdmin && !m.readAt).length });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Mark Docket's messages read. */
export async function PATCH() {
  try {
    const user = await requireUser();
    if (await adminTablesReady()) await prisma.adminMessage.updateMany({ where: { userId: user.id, fromAdmin: true, readAt: null }, data: { readAt: new Date() } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

/** The student replies. The admin sees it in Messages and in their bell. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!(await adminTablesReady())) return jsonError("Messages aren't available right now", 503);
    const { body } = z.object({ body: z.string().trim().min(1).max(4000) }).parse(await request.json());
    // Replies only into a conversation the admin started (no cold DMs).
    const started = await prisma.adminMessage.count({ where: { userId: user.id, fromAdmin: true } });
    if (!started) return jsonError("There's no conversation to reply to", 400);
    const msg = await prisma.adminMessage.create({ data: { userId: user.id, fromAdmin: false, body } });
    await prisma.adminMessage.updateMany({ where: { userId: user.id, fromAdmin: true, readAt: null }, data: { readAt: new Date() } });
    const admin = await adminUserId();
    if (admin && admin !== user.id) await prisma.adminNotification.create({ data: { userId: admin, title: `Reply from ${user.name}`, body: body.slice(0, 280) } });
    return NextResponse.json({ message: msg });
  } catch (err) {
    return handleApiError(err);
  }
}
