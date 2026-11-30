import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { audit } from "@/lib/admin-tables";
import { readCampaign, writeCampaign } from "@/lib/referral";
import { isValidCta } from "@/lib/cta-actions";
import { designKey, designSchema } from "@/lib/broadcast-design";

/** Ending an invite push ends its gems boost too. */
async function endBoost(kind: string, title: string) {
  if (kind !== "invite") return;
  const c = await readCampaign();
  if (c && c.title === title) await writeCampaign(null);
}

const edit = z.object({
  action: z.enum(["end", "edit"]).default("end"),
  title: z.string().trim().min(1).max(120).optional(),
  body: z.string().trim().max(2000).optional(),
  ctaLabel: z.string().trim().max(40).nullable().optional(),
  ctaUrl: z.string().trim().max(500).nullable().optional(),
  endsAt: z.coerce.date().nullable().optional(),
  startsAt: z.coerce.date().optional(),
  design: designSchema.optional(),
});

/** End a broadcast now (it stays in Sent with its stats), or edit it in
 * place. Edits reach students on their next load; a notification already
 * in someone's bell is reworded there too. */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    const raw = await req.text();
    const b = edit.parse(raw ? JSON.parse(raw) : {});
    if (b.action === "end") {
      const row = await prisma.broadcast.update({ where: { id }, data: { active: false } });
      await endBoost(row.kind, row.title);
      await audit("broadcast_end", null, row.title);
      return NextResponse.json({ ok: true });
    }
    if (b.ctaUrl && !isValidCta(b.ctaUrl)) return jsonError("That button action isn't recognised", 422);
    const before = await prisma.broadcast.findUnique({ where: { id } });
    if (!before) return jsonError("Not found", 404);
    if (before.kind === "urgent" && b.endsAt === null) return jsonError("Urgent notices need an end, since students can't close them", 422);
    const row = await prisma.broadcast.update({
      where: { id },
      data: {
        title: b.title,
        body: b.body,
        ctaLabel: b.ctaLabel === undefined ? undefined : b.ctaLabel || null,
        ctaUrl: b.ctaUrl === undefined ? undefined : b.ctaUrl || null,
        endsAt: b.endsAt,
        // Only a message that hasn't gone out yet can move its start.
        startsAt: b.startsAt && before.startsAt > new Date() ? b.startsAt : undefined,
      },
    });
    if (b.design) await prisma.siteFlag.upsert({ where: { key: designKey(id) }, create: { key: designKey(id), value: JSON.stringify(b.design) }, update: { value: JSON.stringify(b.design) } });
    if (row.kind === "note" && (b.title || b.body !== undefined)) await prisma.adminNotification.updateMany({ where: { batchId: `bc:${id}` }, data: { title: row.title, body: row.body } });
    await audit("broadcast_edit", null, row.title);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof SyntaxError) return jsonError("Bad request", 400);
    return handleApiError(err);
  }
}

/** Delete it and its stats. A notification is taken back out of every bell. */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    await prisma.broadcastView.deleteMany({ where: { broadcastId: id } });
    await prisma.adminNotification.deleteMany({ where: { batchId: `bc:${id}` } });
    await prisma.siteFlag.deleteMany({ where: { key: designKey(id) } });
    const b = await prisma.broadcast.delete({ where: { id } });
    await endBoost(b.kind, b.title);
    await audit("broadcast_delete", null, b.title);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
