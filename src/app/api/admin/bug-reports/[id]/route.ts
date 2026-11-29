import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { sendDirectMessage } from "@/lib/admin-messaging";
import { FEEDBACK_KINDS, SEVERITIES, STATUSES, STATUS_LABELS, flagKey, isClosed, readMeta, splitLegacy } from "@/lib/feedback";

const patchSchema = z.object({
  /** Old clients: true = fixed, false = reopened. */
  resolved: z.boolean().optional(),
  status: z.enum(STATUSES).optional(),
  kind: z.enum(FEEDBACK_KINDS).optional(),
  severity: z.enum(SEVERITIES).nullable().optional(),
  /** A reply goes to the student as a message from Docket. */
  reply: z.string().trim().min(1).max(2000).optional(),
  /** Tell the student their report changed (fixed, planned...). */
  notify: z.boolean().optional(),
});

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/admin/bug-reports/[id]">) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    const body = patchSchema.parse(await request.json());
    const report = await prisma.bugReport.findUnique({ where: { id } });
    if (!report) return jsonError("That report is gone", 404);
    const key = flagKey(id);
    const row = await prisma.siteFlag.findUnique({ where: { key } }).catch(() => null);
    const meta = readMeta(row?.value, report);
    const before = meta.status;

    const status = body.status ?? (body.resolved === undefined ? meta.status : body.resolved ? "fixed" : "new");
    meta.status = status;
    if (body.kind) meta.kind = body.kind;
    if (body.severity !== undefined) meta.severity = body.severity ?? undefined;
    if (body.reply) {
      meta.reply = body.reply;
      meta.repliedAt = new Date().toISOString();
    }
    const value = JSON.stringify(meta);
    await prisma.siteFlag.upsert({ where: { key }, create: { key, value }, update: { value } });
    const updated = await prisma.bugReport.update({
      where: { id },
      data: { resolvedAt: isClosed(status) ? (report.resolvedAt ?? new Date()) : null },
    });

    const quote = splitLegacy(report.message).text.slice(0, 140);
    if (body.reply) {
      await sendDirectMessage([report.userId], `About your ${meta.kind === "idea" ? "idea" : "report"} "${quote}${quote.length === 140 ? "..." : ""}":\n\n${body.reply}`, true);
    } else if (body.notify && status !== before && status !== "new") {
      const title = status === "fixed" ? (meta.kind === "idea" ? "Your idea is in Docket" : "Your bug is fixed") : `Your ${meta.kind === "idea" ? "idea" : "report"}: ${STATUS_LABELS[status].toLowerCase()}`;
      await prisma.adminNotification.create({ data: { userId: report.userId, title, body: quote } });
    }

    return NextResponse.json({ id: updated.id, resolvedAt: updated.resolvedAt, ...meta });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/admin/bug-reports/[id]">) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    await prisma.bugReport.delete({ where: { id } });
    await prisma.siteFlag.delete({ where: { key: flagKey(id) } }).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
