import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireAdmin();
    const rows = await prisma.adminNotification.findMany({
      orderBy: [{ createdAt: "desc" }],
      take: 300,
      include: { user: { select: { name: true, email: true } } },
    });

    // Group a broadcast's fanned-out rows (shared batchId) into one entry
    // for display, so pushing to 50 users doesn't show 50 list items.
    const seenBatch = new Set<string>();
    const grouped: { id: string; title: string; body: string; createdAt: Date; readCount: number; totalCount: number; recipient: string }[] = [];

    for (const n of rows) {
      if (n.batchId) {
        if (seenBatch.has(n.batchId)) continue;
        seenBatch.add(n.batchId);
        const batch = rows.filter((r) => r.batchId === n.batchId);
        grouped.push({
          id: n.batchId,
          title: n.title,
          body: n.body,
          createdAt: n.createdAt,
          readCount: batch.filter((r) => r.readAt).length,
          totalCount: batch.length,
          recipient: `Everyone (${batch.length})`,
        });
      } else {
        grouped.push({
          id: n.id,
          title: n.title,
          body: n.body,
          createdAt: n.createdAt,
          readCount: n.readAt ? 1 : 0,
          totalCount: 1,
          recipient: n.user ? `${n.user.name} (${n.user.email})` : "Everyone",
        });
      }
    }

    return NextResponse.json({ notifications: grouped.slice(0, 100) });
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
      const n = await prisma.adminNotification.create({
        data: { userId: body.userId, title: body.title, body: body.body },
      });
      return NextResponse.json({ id: n.id, ok: true }, { status: 201 });
    }

    // Broadcast: one row per user so each has independent read state.
    const users = await prisma.user.findMany({ select: { id: true } });
    const batchId = randomUUID();
    await prisma.adminNotification.createMany({
      data: users.map((u) => ({ userId: u.id, title: body.title, body: body.body, batchId })),
    });
    return NextResponse.json({ id: batchId, ok: true, sentTo: users.length }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
