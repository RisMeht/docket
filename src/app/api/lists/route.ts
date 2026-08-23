import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { listCreateSchema } from "@/lib/validations";

export async function GET() {
  try {
    const user = await requireUser();
    const lists = await prisma.list.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ lists });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = listCreateSchema.parse(await request.json());
    const list = await prisma.list.create({
      data: { userId: user.id, name: body.name, color: body.color ?? "#4C82FB", icon: body.icon ?? null },
    });
    return NextResponse.json({ list }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
