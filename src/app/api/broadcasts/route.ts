import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";
import { inAudience } from "@/lib/admin-messaging";
import { RATE_GRACE_DAYS } from "@/lib/feedback";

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
    const views = await prisma.broadcastView.findMany({ where: { userId: user.id, broadcastId: { in: live.map((b) => b.id) } } });
    const out = [];
    for (const b of live) {
      const v = views.find((x) => x.broadcastId === b.id);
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
      out.push({ id: b.id, kind: b.kind, title: b.title, body: b.body, ctaLabel: b.ctaLabel, ctaUrl: b.ctaUrl, dismissible: b.dismissible, endsAt: b.endsAt });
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
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
