import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { docketEventDTO, docketEventSchema, docketEventsEnabled } from "@/lib/docket-events";

const NOT_READY = "Events turn on after a quick server update.";

/** The student's own Docket events, from 3 months back to a year ahead. */
export async function GET() {
  try {
    const user = await requireUser();
    if (!(await docketEventsEnabled())) return NextResponse.json({ events: [], enabled: false });
    const events = await prisma.docketEvent.findMany({
      where: { userId: user.id, endAt: { gte: new Date(Date.now() - 90 * 86400_000) }, startAt: { lte: new Date(Date.now() + 366 * 86400_000) } },
      orderBy: { startAt: "asc" },
      take: 1000,
    });
    return NextResponse.json({ events: events.map(docketEventDTO), enabled: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!(await docketEventsEnabled())) return jsonError(NOT_READY, 503);
    const body = docketEventSchema.parse(await request.json());
    const event = await prisma.docketEvent.create({ data: { ...body, userId: user.id } });
    return NextResponse.json({ event: docketEventDTO(event) }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
