import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { noteCreateSchema } from "@/lib/validations";

export async function GET() {
  try {
    const user = await requireUser();
    const notes = await prisma.note.findMany({
      where: { userId: user.id },
      include: { course: { omit: { syllabusBody: true } } },
      orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
    });
    return NextResponse.json({ notes });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = noteCreateSchema.parse(await request.json());
    const note = await prisma.note.create({
      data: {
        userId: user.id,
        title: body.title,
        body: body.body ?? "",
        courseId: body.courseId ?? null,
        pinned: body.pinned ?? false,
      },
    });
    return NextResponse.json({ note }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
