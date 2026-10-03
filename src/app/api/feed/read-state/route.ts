import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// This window covers the full period during which Inbox items can be unread.
// Old read markers are excluded from responses to keep each sync inexpensive.
const READ_WINDOW_MS = 8 * 24 * 60 * 60 * 1000;

export async function GET() {
  try {
    const user = await requireUser();
    const readStateOwnerId = (await getSession())?.via ?? user.id;
    const states = await prisma.feedReadState.findMany({
      where: { userId: readStateOwnerId, readAt: { gte: new Date(Date.now() - READ_WINDOW_MS) } },
      select: { itemId: true },
    });
    return NextResponse.json({ itemIds: states.map((state) => state.itemId) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const readStateOwnerId = (await getSession())?.via ?? user.id;
    const body = await request.json().catch(() => null) as { itemIds?: unknown } | null;
    const itemIds = Array.isArray(body?.itemIds)
      ? [...new Set(body.itemIds.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 240))].slice(0, 100)
      : [];
    if (!itemIds.length) return NextResponse.json({ ok: true });

    const readAt = new Date();
    // Markers older than the unread window can never affect the feed again;
    // remove them during a real write so this auxiliary table stays small.
    await prisma.feedReadState.deleteMany({
      where: { userId: readStateOwnerId, readAt: { lt: new Date(readAt.getTime() - READ_WINDOW_MS) } },
    });
    await Promise.all(itemIds.map((itemId) => prisma.feedReadState.upsert({
      where: { userId_itemId: { userId: readStateOwnerId, itemId } },
      create: { userId: readStateOwnerId, itemId, readAt },
      update: { readAt },
    })));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
