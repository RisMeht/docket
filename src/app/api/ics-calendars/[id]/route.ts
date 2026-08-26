import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

export async function DELETE(_request: Request, ctx: RouteContext<"/api/ics-calendars/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const connection = await prisma.icsCalendarConnection.findUnique({ where: { id } });
    if (!connection || connection.userId !== user.id) return jsonError("Not found", 404);
    await prisma.icsCalendarConnection.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
