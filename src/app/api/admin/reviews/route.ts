import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { appReviewsReady } from "@/lib/admin-tables";
import { topWishes, wishKey } from "@/lib/feedback";

/** Every review, newest first, with the average, the star spread and the
 * features students ask for most. */
export async function GET() {
  try {
    await requireAdmin();
    if (!(await appReviewsReady())) return NextResponse.json({ count: 0, average: null, spread: [0, 0, 0, 0, 0], reviews: [], wishes: [], themes: [] });
    const rows = await prisma.appReview.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
    const users = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.userId))] } }, select: { id: true, name: true, email: true } });
    const flags = rows.length ? await prisma.siteFlag.findMany({ where: { key: { in: rows.map((r) => wishKey(r.id)) } } }).catch(() => []) : [];
    const wishOf = new Map(flags.map((f) => [f.key, f.value]));
    const spread = [1, 2, 3, 4, 5].map((n) => rows.filter((r) => r.stars === n).length);
    const average = rows.length ? Math.round((rows.reduce((a, r) => a + r.stars, 0) / rows.length) * 10) / 10 : null;
    const wishes = rows.map((r) => wishOf.get(wishKey(r.id))).filter((w): w is string => !!w);
    return NextResponse.json({
      count: rows.length,
      average,
      spread,
      themes: topWishes(wishes),
      reviews: rows.map((r) => {
        const u = users.find((x) => x.id === r.userId);
        return { id: r.id, userId: r.userId, name: u?.name || u?.email || "Someone", stars: r.stars, comment: r.comment, wish: wishOf.get(wishKey(r.id)) ?? null, broadcastId: r.broadcastId, createdAt: r.createdAt };
      }),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
