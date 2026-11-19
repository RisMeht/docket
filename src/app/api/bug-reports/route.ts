import { NextRequest, NextResponse } from "next/server";
import { hit, tooMany } from "@/lib/rate-limit";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { ADMIN_EMAIL } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { TIERS, guideTierFromJson } from "@/lib/guide";
import { hasPush, sendPush } from "@/lib/push";

const reportSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  pageUrl: z.string().trim().max(500).optional(),
  kind: z.enum(["bug", "idea"]).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const limit = await hit(`bug:${user.id}`, 10, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter, "Thanks for all the reports! Try again in a bit.");
    const body = reportSchema.parse(await request.json());

    const tier = guideTierFromJson(user.workspaceEmoji);
    const guide = tier !== null;
    const kind = body.kind === "idea" ? "Idea" : "Bug report";
    const message = guide ? `[Guide] ${body.kind === "idea" ? "[Idea] " : ""}${body.message}` : body.kind === "idea" ? `[Idea] ${body.message}` : body.message;
    const report = await prisma.bugReport.create({
      data: { userId: user.id, message, pageUrl: body.pageUrl ?? null },
    });

    const admin = await prisma.user.findFirst({ where: { email: ADMIN_EMAIL } });
    if (admin) {
      await prisma.adminNotification.create({
        data: {
          userId: admin.id,
          title: `${tier ? `${TIERS[tier].name} ` : ""}${kind.toLowerCase()} from ${user.name}`,
          body: body.pageUrl ? `${body.message}\n\n(from ${body.pageUrl})` : body.message,
        },
      });
      // OG Guides have a direct line: their ideas also buzz the admin's phone.
      if (tier === "og" && (await hasPush(admin.id))) await sendPush(admin.id, { title: `OG ${kind.toLowerCase()} from ${user.name}`, body: body.message.slice(0, 140), url: "/admin?s=feedback", tag: "og-idea" }).catch(() => {});
    }

    return NextResponse.json({ id: report.id, ok: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
