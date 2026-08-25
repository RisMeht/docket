import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";

export async function GET() {
  try {
    await requireAdmin();
    const users = await prisma.user.findMany({
      orderBy: [{ createdAt: "desc" }],
      include: {
        canvasConnection: { select: { canvasName: true, lastSyncedAt: true } },
        _count: { select: { assignments: true } },
      },
    });
    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        timezone: u.timezone,
        isActive: u.isActive,
        createdAt: u.createdAt,
        canvasConnected: Boolean(u.canvasConnection),
        canvasName: u.canvasConnection?.canvasName ?? null,
        lastSyncedAt: u.canvasConnection?.lastSyncedAt ?? null,
        assignmentCount: u._count.assignments,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createUserSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(200),
  timezone: z.string().min(1).max(100).default("America/New_York"),
});

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const body = createUserSchema.parse(await request.json());
    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) return jsonError("An account with that email already exists", 409);

    const passwordHash = await hashPassword(body.password);
    const user = await prisma.user.create({
      data: { name: body.name, email: body.email, passwordHash, timezone: body.timezone },
    });
    return NextResponse.json({ id: user.id, name: user.name, email: user.email }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
