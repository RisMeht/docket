import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { adminTablesReady, appReviewsReady } from "@/lib/admin-tables";

const schema = z.object({
  stars: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).default(""),
  broadcastId: z.string().max(60).optional().nullable(),
});

/** A student's star rating and comment. One per review request: sending
 * again updates it instead of adding a second. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!(await appReviewsReady())) return jsonError("Reviews aren't available right now", 503);
    const { stars, comment, broadcastId } = schema.parse(await request.json());
    const id = broadcastId && !broadcastId.startsWith("preview") ? broadcastId : null;
    const existing = id ? await prisma.appReview.findFirst({ where: { userId: user.id, broadcastId: id }, select: { id: true } }) : null;
    if (existing) await prisma.appReview.update({ where: { id: existing.id }, data: { stars, comment, createdAt: new Date() } });
    else await prisma.appReview.create({ data: { userId: user.id, broadcastId: id, stars, comment } });
    // Leaving a review counts as acting on the request, and closes it.
    if (id && (await adminTablesReady())) {
      const now = new Date();
      await prisma.broadcastView
        .upsert({ where: { broadcastId_userId: { broadcastId: id, userId: user.id } }, create: { broadcastId: id, userId: user.id, clickedAt: now, dismissedAt: now }, update: { clickedAt: now, dismissedAt: now } })
        .catch(() => {});
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
