import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

/** Records one app "open". The client only calls this when the tab becomes
 * visible after 20+ minutes away, so each call is a distinct visit. */
export async function POST() {
  try {
    const user = await requireUser();
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: now, totalOpens: { increment: 1 } } }),
      prisma.userActivityDay.upsert({
        where: { userId_day: { userId: user.id, day } },
        create: { userId: user.id, day, opens: 1 },
        update: { opens: { increment: 1 } },
      }),
    ]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
