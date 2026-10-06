import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { docketEventDTO, docketEventSchema, docketEventsEnabled } from "@/lib/docket-events";

async function own(userId: string, id: string) {
  const e = await prisma.docketEvent.findUnique({ where: { id } });
  return e && e.userId === userId ? e : null;
}

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/events/[id]">) {
  try {
    const user = await requireUser();
    if (!(await docketEventsEnabled())) return jsonError("Not available yet", 503);
    const { id } = await ctx.params;
    if (!(await own(user.id, id))) return jsonError("Not found", 404);
    const body = docketEventSchema.parse(await request.json());
    const event = await prisma.docketEvent.update({ where: { id }, data: body });
    return NextResponse.json({ event: docketEventDTO(event) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/events/[id]">) {
  try {
    const user = await requireUser();
    if (!(await docketEventsEnabled())) return jsonError("Not available yet", 503);
    const { id } = await ctx.params;
    if (!(await own(user.id, id))) return jsonError("Not found", 404);
    await prisma.docketEvent.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
