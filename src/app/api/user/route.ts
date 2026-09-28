import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { userUpdateSchema } from "@/lib/validations";

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = userUpdateSchema.parse(await request.json());
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { ...body, ...(body.notificationEmail !== undefined ? { notificationEmail: body.notificationEmail || null } : {}) },
    });
    return NextResponse.json({ id: updated.id, name: updated.name, email: updated.email, timezone: updated.timezone });
  } catch (err) {
    return handleApiError(err);
  }
}
