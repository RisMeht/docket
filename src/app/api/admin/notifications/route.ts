import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireAdmin();
    const notifications = await prisma.adminNotification.findMany({
      orderBy: [{ createdAt: "desc" }],
      take: 100,
      include: { user: { select: { name: true, email: true } } },
    });
    return NextResponse.json({
      notifications: notifications.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        createdAt: n.createdAt,
        readAt: n.readAt,
        recipient: n.user ? `${n.user.name} (${n.user.email})` : "Everyone",
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const sendSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(2000),
  userId: z.string().nullable().optional(), // null/omitted = broadcast to everyone
});

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const body = sendSchema.parse(await request.json());

    if (body.userId) {
      const target = await prisma.user.findUnique({ where: { id: body.userId } });
      if (!target) return jsonError("User not found", 404);
    }

    const n = await prisma.adminNotification.create({
      data: { userId: body.userId ?? null, title: body.title, body: body.body },
    });
    return NextResponse.json({ id: n.id, ok: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
