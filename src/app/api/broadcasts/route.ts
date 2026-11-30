import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";
import { inAudience } from "@/lib/admin-messaging";
import { RATE_GRACE_DAYS } from "@/lib/feedback";
import { designKey, parseDesign } from "@/lib/broadcast-design";

/** Broadcasts this student should see right now (not yet dismissed). */
export async function GET() {
  try {
    const user = await requireUser();
    if (!(await adminTablesReady())) return NextResponse.json({ broadcasts: [] });
    const now = new Date();
    const live = await prisma.broadcast.findMany({
      where: { active: true, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    const [views, designs] = await Promise.all([
      prisma.broadcastView.findMany({ where: { userId: user.id, broadcastId: { in: live.map((b) => b.id) } } }),
      prisma.siteFlag.findMany({ where: { key: { in: live.map((b) => designKey(b.id)) } } }),
    ]);
    const design = new Map(designs.map((d) => [d.key.slice(4), parseDesign(d.value)]));
    const out = [];
    for (const b of live) {
      const v = views.find((x) => x.broadcastId === b.id);
      if (b.kind === "note") {
        // A notification lands in the bell the first time the student is
        // around while it's live, so scheduling and targeting need no cron.
        if (v || !(await inAudience(b.audience, user.id))) continue;
        await prisma.$transaction([
          prisma.adminNotification.create({ data: { userId: user.id, batchId: `bc:${b.id}`, title: b.title, body: b.body } }),
          prisma.broadcastView.create({ data: { broadcastId: b.id, userId: user.id } }),
        ]).catch(() => null);
        out.push({ id: b.id, kind: b.kind, title: b.title, body: b.body, ctaLabel: b.ctaLabel, ctaUrl: b.ctaUrl, dismissible: true, endsAt: b.endsAt, design: design.get(b.id) ?? null, delivered: true });
        continue;
      }
      if (b.kind === "rate") {
        // The rating check-in can't be skipped: it comes back on every
        // visit until it's answered. Brand new accounts get a few days
        // first, since they haven't really used Docket yet.
        if (v?.clickedAt) continue;
        if (now.getTime() - new Date(user.createdAt).getTime() < RATE_GRACE_DAYS * 86_400_000) continue;
      } else {
        if (v?.dismissedAt && b.dismissible) continue;
        // A popup shows once: after it's been seen, it's done.
        if ((b.kind === "popup" || b.kind === "review" || b.kind === "invite") && v) continue;
      }
      if (!(await inAudience(b.audience, user.id))) continue;
      out.push({ id: b.id, kind: b.kind, title: b.title, body: b.body, ctaLabel: b.ctaLabel, ctaUrl: b.ctaUrl, dismissible: b.dismissible, endsAt: b.endsAt, design: design.get(b.id) ?? null });
    }
    return NextResponse.json({ broadcasts: out });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.object({ id: z.string(), event: z.enum(["seen", "dismissed", "clicked"]) });

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!(await adminTablesReady())) return NextResponse.json({ ok: true });
    const { id, event } = schema.parse(await request.json());
    const now = new Date();
    const data = event === "dismissed" ? { dismissedAt: now } : event === "clicked" ? { clickedAt: now } : {};
    await prisma.broadcastView.upsert({
      where: { broadcastId_userId: { broadcastId: id, userId: user.id } },
      create: { broadcastId: id, userId: user.id, ...data },
      update: data,
    });
    // The bell opens a notification's button through this, since the stored
    // bell row only keeps the words.
    if (event === "clicked") {
      const b = await prisma.broadcast.findUnique({ where: { id }, select: { ctaUrl: true } });
      return NextResponse.json({ ok: true, ctaUrl: b?.ctaUrl ?? null });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
