import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { ADMIN_EMAIL } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const reportSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  pageUrl: z.string().trim().max(500).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = reportSchema.parse(await request.json());

    const report = await prisma.bugReport.create({
      data: { userId: user.id, message: body.message, pageUrl: body.pageUrl ?? null },
    });

    const admin = await prisma.user.findFirst({ where: { email: ADMIN_EMAIL } });
    if (admin) {
      await prisma.adminNotification.create({
        data: {
          userId: admin.id,
          title: `Bug report from ${user.name}`,
          body: body.pageUrl ? `${body.message}\n\n(from ${body.pageUrl})` : body.message,
        },
      });
    }

    return NextResponse.json({ id: report.id, ok: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
