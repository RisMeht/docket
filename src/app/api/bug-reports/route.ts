import { NextRequest, NextResponse } from "next/server";
import { hit, tooMany } from "@/lib/rate-limit";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { ADMIN_EMAIL } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { guideSinceFromJson } from "@/lib/guide";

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

    const guide = guideSinceFromJson(user.workspaceEmoji) !== null;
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
          title: `${guide ? "Guide " : ""}${kind.toLowerCase()} from ${user.name}`,
          body: body.pageUrl ? `${body.message}\n\n(from ${body.pageUrl})` : body.message,
        },
      });
    }

    return NextResponse.json({ id: report.id, ok: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
