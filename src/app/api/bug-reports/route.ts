import { NextRequest, NextResponse } from "next/server";
import { hit, tooMany } from "@/lib/rate-limit";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { ADMIN_EMAIL } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { TIERS, guideTierFromJson } from "@/lib/guide";
import { hasPush, sendPush } from "@/lib/push";
import { VERSION } from "@/lib/changelog";
import { AREAS, AREA_LABELS, FEEDBACK_KINDS, SEVERITIES, SEVERITY_LABELS, areaFor, flagKey, readMeta, splitLegacy, type FeedbackMeta } from "@/lib/feedback";

const reportSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  pageUrl: z.string().trim().max(500).optional(),
  kind: z.enum(FEEDBACK_KINDS).optional(),
  severity: z.enum(SEVERITIES).optional(),
  area: z.enum(AREAS).optional(),
  expected: z.string().trim().max(1000).optional(),
  device: z
    .object({
      ua: z.string().max(400).optional(),
      w: z.number().int().min(0).max(20000).optional(),
      h: z.number().int().min(0).max(20000).optional(),
      app: z.boolean().optional(),
      version: z.string().max(20).optional(),
      tz: z.string().max(60).optional(),
    })
    .optional(),
});

/** The student's own reports, newest first, with where each one stands. */
export async function GET() {
  try {
    const user = await requireUser();
    const reports = await prisma.bugReport.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 40 });
    const flags = reports.length ? await prisma.siteFlag.findMany({ where: { key: { in: reports.map((r) => flagKey(r.id)) } } }).catch(() => []) : [];
    return NextResponse.json({
      reports: reports.map((r) => {
        const meta = readMeta(flags.find((f) => f.key === flagKey(r.id))?.value, r);
        return { id: r.id, message: splitLegacy(r.message).text, kind: meta.kind, area: meta.area, status: meta.status, reply: meta.reply ?? null, repliedAt: meta.repliedAt ?? null, createdAt: r.createdAt };
      }),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const limit = await hit(`bug:${user.id}`, 10, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter, "Thanks for all the reports! Try again in a bit.");
    const body = reportSchema.parse(await request.json());

    const tier = guideTierFromJson(user.workspaceEmoji);
    const kind = body.kind ?? "bug";
    const report = await prisma.bugReport.create({
      data: { userId: user.id, message: body.message, pageUrl: body.pageUrl ?? null },
    });
    const meta: FeedbackMeta = {
      kind,
      severity: kind === "bug" ? body.severity : undefined,
      area: body.area ?? areaFor(body.pageUrl),
      expected: body.expected || undefined,
      device: body.device ? { ...body.device, version: VERSION } : { version: VERSION },
      status: "new",
      guide: tier,
    };
    // The report is saved either way; the extra detail is best-effort.
    await prisma.siteFlag.create({ data: { key: flagKey(report.id), value: JSON.stringify(meta) } }).catch(() => {});

    const admin = await prisma.user.findFirst({ where: { email: ADMIN_EMAIL } });
    if (admin) {
      const label = kind === "idea" ? "idea" : kind === "bug" ? "bug report" : "note";
      const extra = [meta.severity ? SEVERITY_LABELS[meta.severity] : null, AREA_LABELS[meta.area], body.pageUrl ? `from ${body.pageUrl}` : null].filter(Boolean).join(" · ");
      await prisma.adminNotification.create({
        data: {
          userId: admin.id,
          title: `${tier ? `${TIERS[tier].name} ` : ""}${meta.severity === "blocking" ? "blocking " : ""}${label} from ${user.name}`,
          body: `${body.message}${body.expected ? `\n\nExpected: ${body.expected}` : ""}\n\n(${extra})`,
        },
      });
      // OG Guides and anything that stops a student buzz the admin's phone.
      const buzz = tier === "og" || meta.severity === "blocking";
      if (buzz && (await hasPush(admin.id)))
        await sendPush(admin.id, { title: `${tier === "og" ? "OG " : ""}${meta.severity === "blocking" ? "Blocking " : ""}${label} from ${user.name}`, body: body.message.slice(0, 140), url: "/admin?s=feedback", tag: "feedback" }).catch(() => {});
    }

    return NextResponse.json({ id: report.id, ok: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
