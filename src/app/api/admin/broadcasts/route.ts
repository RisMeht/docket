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
import { DEFAULT_DESIGN, designKey, designSchema, parseDesign } from "@/lib/broadcast-design";
import { describeRule, parseRule } from "@/lib/audience-rules";
import { plainText } from "@/lib/rich-text";

/** All broadcasts with reach and engagement. */
export async function GET() {
  try {
    await requireAdmin();
    if (!(await adminTablesReady())) return NextResponse.json({ broadcasts: [] });
    const list = await prisma.broadcast.findMany({ orderBy: { createdAt: "desc" }, take: 120 });
    const ids = list.map((b) => b.id);
    const [views, designs, reads] = await Promise.all([
      prisma.broadcastView.findMany({ where: { broadcastId: { in: ids } }, select: { broadcastId: true, dismissedAt: true, clickedAt: true } }),
      prisma.siteFlag.findMany({ where: { key: { in: ids.map(designKey) } } }),
      prisma.adminNotification.groupBy({ by: ["batchId"], where: { batchId: { in: ids.map((id) => `bc:${id}`) }, readAt: { not: null } }, _count: { _all: true } }),
    ]);
    const design = new Map(designs.map((d) => [d.key.slice(4), parseDesign(d.value)]));
    const readBy = new Map(reads.map((r) => [r.batchId!.slice(3), r._count._all]));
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
          design: design.get(b.id) ?? null,
          read: readBy.get(b.id) ?? 0,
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
  kind: z.enum(["popup", "banner", "urgent", "review", "invite", "rate", "note"]),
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
  design: designSchema.optional(),
  /** "Show on my account" tests: never pushed, never a real send. */
  test: z.boolean().default(false),
});

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    if (!(await adminTablesReady())) return jsonError("Admin tables aren't ready", 503);
    const b = schema.parse(await request.json());
    if (b.audience.startsWith("rule:") && !parseRule(b.audience)) return jsonError("That audience isn't valid", 422);
    if (b.test) {
      const me = await requireAdmin();
      b.audience = `users:${me.id}`;
      b.push = false;
      b.multiplier = undefined;
      b.startsAt = undefined;
      b.endsAt = new Date(Date.now() + 10 * 60_000);
    }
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
    // Tests are labelled so they're easy to tell apart in Sent.
    const design = b.test ? { ...(b.design ?? DEFAULT_DESIGN), label: `Test: ${b.title}`.slice(0, 60) } : b.design;
    if (design) await prisma.siteFlag.create({ data: { key: designKey(row.id), value: JSON.stringify(design) } });
    // An invite push with a boost starts the campaign for as long as it's up.
    if (b.kind === "invite" && (b.multiplier ?? 1) > 1) {
      const start = b.startsAt ?? new Date();
      const end = b.endsAt ?? new Date(start.getTime() + 3 * 86400_000);
      await writeCampaign({ title: b.title, body: b.body, multiplier: b.multiplier!, startsAt: start.toISOString(), endsAt: end.toISOString() });
    }
    let pushed = 0;
    if (b.push) {
      for (const id of await audienceIds(b.audience)) {
        if (await hasPush(id)) pushed += (await sendPush(id, { title: b.title, body: plainText(b.body).slice(0, 160), url: b.ctaUrl === "docket:updates" ? "/settings?tab=whatsnew" : b.ctaUrl?.startsWith("/") ? b.ctaUrl : "/today", tag: `bc-${row.id}` })) ? 1 : 0;
      }
    }
    await audit(b.test ? "broadcast_test" : "broadcast", null, `${b.kind}: ${b.title} → ${b.test ? "my account" : b.audience.startsWith("users:") ? `${b.audience.split(",").length} picked` : b.audience.startsWith("rule:") ? describeRule(parseRule(b.audience)!) : b.audience}`);
    return NextResponse.json({ broadcast: row, pushed });
  } catch (err) {
    return handleApiError(err);
  }
}
