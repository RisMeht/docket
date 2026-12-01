import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { adminTablesReady, appReviewsReady } from "@/lib/admin-tables";
import { wishKey } from "@/lib/feedback";

const schema = z.object({
  stars: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).default(""),
  /** "One feature you'd love" from the rating check-in. */
  wish: z.string().trim().max(500).optional(),
  broadcastId: z.string().max(60).optional().nullable(),
});

/** A student's star rating and comment. One per review request: sending
 * again updates it instead of adding a second. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!(await appReviewsReady())) return jsonError("Reviews aren't available right now", 503);
    const { stars, comment, wish, broadcastId } = schema.parse(await request.json());
    const id = broadcastId && !broadcastId.startsWith("preview") ? broadcastId : null;
    // The rating check-in needs a feature wish as well as the stars.
    if (id) {
      const b = await prisma.broadcast.findUnique({ where: { id }, select: { kind: true } }).catch(() => null);
      if (b?.kind === "rate" && (!wish || wish.length < 2)) return jsonError("Tell me one feature you wish Docket had", 422);
    }
    const existing = id ? await prisma.appReview.findFirst({ where: { userId: user.id, broadcastId: id }, select: { id: true } }) : null;
    const review = existing
      ? await prisma.appReview.update({ where: { id: existing.id }, data: { stars, comment, createdAt: new Date() } })
      : await prisma.appReview.create({ data: { userId: user.id, broadcastId: id, stars, comment } });
    if (wish) {
      const key = wishKey(review.id);
      await prisma.siteFlag.upsert({ where: { key }, create: { key, value: wish }, update: { value: wish } }).catch(() => {});
    }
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
