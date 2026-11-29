import { isValidCta } from "@/lib/cta-actions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { adminTablesReady, audit } from "@/lib/admin-tables";
import { audienceIds } from "@/lib/admin-messaging";
import { sendPush, hasPush } from "@/lib/push";
import { writeCampaign } from "@/lib/referral";

/** All broadcasts with reach and engagement. */
export async function GET() {
  try {
    await requireAdmin();
    if (!(await adminTablesReady())) return NextResponse.json({ broadcasts: [] });
    const list = await prisma.broadcast.findMany({ orderBy: { createdAt: "desc" }, take: 60 });
    const views = await prisma.broadcastView.findMany({ where: { broadcastId: { in: list.map((b) => b.id) } }, select: { broadcastId: true, dismissedAt: true, clickedAt: true } });
    const now = Date.now();
    const out = await Promise.all(
      list.map(async (b) => {
        const v = views.filter((x) => x.broadcastId === b.id);
        const live = b.active && b.startsAt.getTime() <= now && (!b.endsAt || b.endsAt.getTime() > now);
        return {
          ...b,
          status: !b.active ? "ended" : b.startsAt.getTime() > now ? "scheduled" : b.endsAt && b.endsAt.getTime() <= now ? "expired" : "live",
          live,
          reach: (await audienceIds(b.audience)).size,
          seen: v.length,
          dismissed: v.filter((x) => x.dismissedAt).length,
          clicked: v.filter((x) => x.clickedAt).length,
        };
      })
    );
    return NextResponse.json({ broadcasts: out });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.object({
  kind: z.enum(["popup", "banner", "urgent", "review", "invite", "rate"]),
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().max(2000).default(""),
  ctaLabel: z.string().trim().max(40).optional().nullable(),
  ctaUrl: z.string().trim().max(500).optional().nullable(),
  audience: z.string().min(1).max(20000).default("all"),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional().nullable(),
  dismissible: z.boolean().default(true),
  push: z.boolean().default(false),
  /** Invite pushes: gems multiplier while it's up (1 = no boost). */
  multiplier: z.number().int().min(1).max(3).optional(),
});

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    if (!(await adminTablesReady())) return jsonError("Admin tables aren't ready", 503);
    const b = schema.parse(await request.json());
    if (b.ctaUrl && !isValidCta(b.ctaUrl)) return jsonError("That button action isn't recognised", 422);
    const row = await prisma.broadcast.create({
      data: {
        kind: b.kind,
        title: b.title,
        body: b.body,
        ctaLabel: b.ctaLabel || null,
        ctaUrl: b.ctaUrl || null,
        audience: b.audience,
        startsAt: b.startsAt ?? new Date(),
        endsAt: b.endsAt ?? null,
        // Urgent strips can't be closed until they expire, and the rating
        // check-in can't be closed until it's answered.
        dismissible: b.kind === "urgent" || b.kind === "rate" ? false : b.dismissible,
      },
    });
    // An invite push with a boost starts the campaign for as long as it's up.
    if (b.kind === "invite" && (b.multiplier ?? 1) > 1) {
      const start = b.startsAt ?? new Date();
      const end = b.endsAt ?? new Date(start.getTime() + 3 * 86400_000);
      await writeCampaign({ title: b.title, body: b.body, multiplier: b.multiplier!, startsAt: start.toISOString(), endsAt: end.toISOString() });
    }
    let pushed = 0;
    if (b.push) {
      for (const id of await audienceIds(b.audience)) {
        if (await hasPush(id)) pushed += (await sendPush(id, { title: b.title, body: b.body.slice(0, 160), url: b.ctaUrl === "docket:updates" ? "/settings?tab=whatsnew" : b.ctaUrl?.startsWith("/") ? b.ctaUrl : "/today", tag: `bc-${row.id}` })) ? 1 : 0;
      }
    }
    await audit("broadcast", null, `${b.kind}: ${b.title} → ${b.audience.startsWith("users:") ? `${b.audience.split(",").length} picked` : b.audience}`);
    return NextResponse.json({ broadcast: row, pushed });
  } catch (err) {
    return handleApiError(err);
  }
}
