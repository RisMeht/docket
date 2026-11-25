import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { parseChange } from "@/lib/canvas/changes";

/** What changed on Canvas in the last two weeks: the change notifications
 * the sync already records (see change-notify.ts), nothing new tracked. */
export async function GET() {
  try {
    const user = await requireUser();
    const rows = await prisma.adminNotification.findMany({
      where: { userId: user.id, batchId: { startsWith: "chg:" }, createdAt: { gte: new Date(Date.now() - 14 * 86_400_000) } },
      orderBy: { createdAt: "desc" },
      take: 60,
      select: { id: true, batchId: true, title: true, body: true, createdAt: true },
    });
    const changes = rows.flatMap((r) => {
      const c = parseChange(r.batchId);
      return c ? [{ id: r.id, ...c, title: r.title, body: r.body, at: r.createdAt.toISOString() }] : [];
    });
    return NextResponse.json({ changes });
  } catch (err) {
    return handleApiError(err);
  }
}
