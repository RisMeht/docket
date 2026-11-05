import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { savedLookSchema, withLook } from "@/lib/saved-look";

/** Saves the student's look on their account (see lib/saved-look). */
export async function PUT(request: NextRequest) {
  try {
    const user = await requireUser();
    const look = savedLookSchema.parse(await request.json());
    await prisma.user.update({ where: { id: user.id }, data: { workspaceEmoji: withLook(user.workspaceEmoji, look) } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
