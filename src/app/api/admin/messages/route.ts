import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { adminTablesReady, audit } from "@/lib/admin-tables";
import { sendDirectMessage } from "@/lib/admin-messaging";

/** Every conversation, newest first, unread replies on top. */
export async function GET() {
  try {
    await requireAdmin();
    if (!(await adminTablesReady())) return NextResponse.json({ threads: [] });
    const msgs = await prisma.adminMessage.findMany({ orderBy: { createdAt: "desc" }, take: 2000 });
    const users = await prisma.user.findMany({ where: { id: { in: [...new Set(msgs.map((m) => m.userId))] } }, select: { id: true, name: true, email: true, lastActiveAt: true } });
    const threads = users.map((u) => {
      const mine = msgs.filter((m) => m.userId === u.id);
      return {
        user: u,
        last: mine[0],
        unread: mine.filter((m) => !m.fromAdmin && !m.readAt).length,
        count: mine.length,
      };
    });
    threads.sort((a, b) => b.unread - a.unread || new Date(b.last.createdAt).getTime() - new Date(a.last.createdAt).getTime());
    return NextResponse.json({ threads });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.object({ userIds: z.array(z.string()).min(1).max(500), body: z.string().trim().min(1).max(4000), push: z.boolean().default(false) });

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    if (!(await adminTablesReady())) return jsonError("Admin tables aren't ready", 503);
    const b = schema.parse(await request.json());
    const r = await sendDirectMessage(b.userIds, b.body, b.push);
    await audit("message", b.userIds.length === 1 ? b.userIds[0] : null, `${b.userIds.length} recipient(s): ${b.body.slice(0, 80)}`);
    return NextResponse.json(r);
  } catch (err) {
    return handleApiError(err);
  }
}
