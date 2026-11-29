import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { taskCreateSchema } from "@/lib/validations";
import { serializeTask } from "@/lib/task-dto";
import { serializeLinks } from "@/lib/task-links";

export async function GET() {
  try {
    const user = await requireUser();
    const tasks = await prisma.task.findMany({
      where: { userId: user.id },
      orderBy: [{ completed: "asc" }, { dueAt: "asc" }],
    });
    return NextResponse.json({ tasks: tasks.map(serializeTask) });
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
        subtasks: body.subtasks?.length ? JSON.stringify(body.subtasks) : null,
        courseId: body.courseId && (await prisma.course.count({ where: { id: body.courseId, userId: user.id } })) ? body.courseId : null,
        reminderAt: body.reminderAt ? new Date(body.reminderAt) : null,
        repeat: body.repeat ?? null,
        estimateMinutes: body.estimateMinutes ?? null,
        links: serializeLinks(body.links?.map((l) => ({ ...l, title: l.title ?? null }))),
        status: body.status ?? null,
      },
    });
    return NextResponse.json({ task: serializeTask(task) }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
