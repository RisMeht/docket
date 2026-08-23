import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { taskCreateSchema } from "@/lib/validations";

export async function GET() {
  try {
    const user = await requireUser();
    const tasks = await prisma.task.findMany({
      where: { userId: user.id },
      orderBy: [{ completed: "asc" }, { dueAt: "asc" }],
    });
    return NextResponse.json({ tasks });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = taskCreateSchema.parse(await request.json());
    const task = await prisma.task.create({
      data: {
        userId: user.id,
        title: body.title,
        description: body.description ?? null,
        dueAt: body.dueAt ? new Date(body.dueAt) : null,
        priority: body.priority ?? null,
        listId: body.listId ?? null,
        starred: body.starred ?? false,
      },
    });
    return NextResponse.json({ task }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
