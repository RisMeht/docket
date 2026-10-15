import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const user = await requireUser();
    const notifications = await prisma.adminNotification.findMany({
      where: { OR: [{ userId: user.id }, { userId: null }] },
      orderBy: [{ createdAt: "desc" }],
      take: 30,
    });
    return NextResponse.json({
      notifications: notifications.map((n) => ({ id: n.id, title: n.title, body: n.body, createdAt: n.createdAt, readAt: n.readAt, batchId: n.batchId })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Marks every one of this user's currently-unread notifications as read
 * (called when they open the notification bell). */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    // Optionally just some of them (opening one, closing the menu).
    const body = (await request.json().catch(() => null)) as { ids?: unknown } | null;
    const ids = Array.isArray(body?.ids) ? body.ids.filter((x): x is string => typeof x === "string").slice(0, 100) : null;
    await prisma.adminNotification.updateMany({
      where: { userId: user.id, readAt: null, ...(ids ? { id: { in: ids } } : {}) },
      data: { readAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
