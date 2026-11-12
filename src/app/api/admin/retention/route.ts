import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";

/*
 * Is Docket actually sticking? Every student gets a segment and a health
 * score from the days they used Docket, plus weekly active, new, returning
 * and came-back counts, and where people were when they went quiet.
 */

const DAY = 86400_000;
const WEEKS = 12;

export type Segment = "new" | "power" | "regular" | "casual" | "slipping" | "churned" | "never";

const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);

export async function GET() {
  try {
    await requireAdmin();
    const now = Date.now();
    const from = dayKey(now - WEEKS * 7 * DAY);
    const [users, days] = await Promise.all([
      prisma.user.findMany({ where: { isActive: true }, select: { id: true, name: true, email: true, createdAt: true, lastActiveAt: true, lastPath: true, totalOpens: true, totalActiveMinutes: true, canvasConnection: { select: { id: true } } } }),
      prisma.userActivityDay.findMany({ where: { day: { gte: from } }, select: { userId: true, day: true, activeMinutes: true, opens: true } }),
    ]);
    const byUser = new Map<string, Map<string, number>>();
    for (const d of days) {
      if (!byUser.has(d.userId)) byUser.set(d.userId, new Map());
      byUser.get(d.userId)!.set(d.day, d.activeMinutes + (d.opens ? 1 : 0));
    }
    const activeIn = (id: string, fromDaysAgo: number, toDaysAgo: number) => {
      const m = byUser.get(id);
      if (!m) return 0;
      let n = 0;
      for (let i = toDaysAgo; i < fromDaysAgo; i++) if ((m.get(dayKey(now - i * DAY)) ?? 0) > 0) n++;
      return n;
    };
    const minutesIn = (id: string, daysBack: number) => {
      const m = byUser.get(id);
      if (!m) return 0;
      let n = 0;
      for (let i = 0; i < daysBack; i++) n += m.get(dayKey(now - i * DAY)) ?? 0;
      return n;
    };

    const people = users.map((u) => {
      const d7 = activeIn(u.id, 7, 0);
      const prev7 = activeIn(u.id, 14, 7);
      const d30 = activeIn(u.id, 30, 0);
      const ageDays = Math.floor((now - u.createdAt.getTime()) / DAY);
      const quietDays = u.lastActiveAt ? Math.floor((now - u.lastActiveAt.getTime()) / DAY) : null;
      let segment: Segment;
      if (ageDays <= 7) segment = "new";
      else if (!u.lastActiveAt || u.totalOpens <= 1) segment = "never";
      else if (d7 >= 5) segment = "power";
      else if (d7 >= 2) segment = d7 < prev7 / 2 ? "slipping" : "regular";
      else if (d7 === 1) segment = prev7 >= 3 ? "slipping" : "casual";
      else if (quietDays != null && quietDays < 30) segment = "slipping";
      else segment = "churned";
      // 0 to 100: days used this month, this week and minutes, with a nudge
      // for using it more than last week.
      const score = Math.max(0, Math.min(100, Math.round((d30 / 30) * 45 + (d7 / 7) * 35 + Math.min(1, minutesIn(u.id, 14) / 120) * 20 + (d7 > prev7 ? 5 : d7 < prev7 ? -5 : 0))));
      return { id: u.id, name: u.name, email: u.email, segment, score, d7, prev7, d30, quietDays, ageDays, canvas: !!u.canvasConnection, lastActiveAt: u.lastActiveAt, minutes14: minutesIn(u.id, 14) };
    });

    // Weekly active, new, returning (active last week too) and came back
    // (active this week, not last week, but before that).
    const weeks = Array.from({ length: WEEKS }, (_, w) => {
      const start = WEEKS - w;
      const ids = users.filter((u) => activeIn(u.id, start * 7, (start - 1) * 7) > 0).map((u) => u.id);
      const lastWeek = new Set(users.filter((u) => activeIn(u.id, (start + 1) * 7, start * 7) > 0).map((u) => u.id));
      const earlier = new Set(users.filter((u) => activeIn(u.id, WEEKS * 7, (start + 1) * 7) > 0).map((u) => u.id));
      const weekStart = now - start * 7 * DAY;
      const signedUp = new Set(users.filter((u) => u.createdAt.getTime() >= weekStart && u.createdAt.getTime() < weekStart + 7 * DAY).map((u) => u.id));
      return {
        weekOf: dayKey(weekStart),
        active: ids.length,
        new: ids.filter((id) => signedUp.has(id)).length,
        returning: ids.filter((id) => !signedUp.has(id) && lastWeek.has(id)).length,
        resurrected: ids.filter((id) => !signedUp.has(id) && !lastWeek.has(id) && earlier.has(id)).length,
      };
    });

    // Where people were the last time before going quiet.
    const quietPages = new Map<string, number>();
    // Aggregate only: which pages quiet students left from, never who left from where.
    const lastPathOf = new Map(users.map((u) => [u.id, u.lastPath]));
    for (const p of people) {
      const last = lastPathOf.get(p.id);
      if ((p.segment === "slipping" || p.segment === "churned") && last) quietPages.set(last, (quietPages.get(last) ?? 0) + 1);
    }

    const segments = (["power", "regular", "casual", "new", "slipping", "churned", "never"] as Segment[]).map((s) => ({ id: s, n: people.filter((p) => p.segment === s).length }));
    return NextResponse.json({
      segments,
      people: people.sort((a, b) => b.score - a.score),
      weeks,
      lastPages: [...quietPages.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([path, n]) => ({ path, n })),
      averageScore: people.length ? Math.round(people.reduce((a, p) => a + p.score, 0) / people.length) : 0,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
