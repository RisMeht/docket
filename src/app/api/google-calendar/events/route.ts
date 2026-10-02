import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { fetchUpcomingEvents, createGoogleEvent, GoogleScopeError } from "@/lib/google-calendar";
import { getGoogleAccessToken } from "@/lib/google-calendar-token";

export async function GET() {
  try {
    const user = await requireUser();
    const connection = await prisma.googleCalendarConnection.findUnique({ where: { userId: user.id }, select: { googleEmail: true } });
    const accessToken = await getGoogleAccessToken(user.id);
    if (!connection || !accessToken) return jsonError("No Google Calendar connection", 400);
    const events = await fetchUpcomingEvents(accessToken);
    return NextResponse.json({ events, googleEmail: connection.googleEmail });
  } catch (err) {
    return handleApiError(err);
  }
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const eventSchema = z
  .object({
    calendarId: z.string().min(1).max(300),
    title: z.string().trim().min(1).max(300),
    allDay: z.boolean(),
    start: z.string(),
    end: z.string(),
    timeZone: z.string().min(1).max(100),
    location: z.string().max(500).nullable().optional(),
    description: z.string().max(8000).nullable().optional(),
    recurrence: z.array(z.string().regex(/^RRULE:[A-Z0-9=;,:+-]+$/)).max(3).optional(),
    reminders: z.array(z.number().int().min(0).max(40320)).max(5).nullable().optional(),
  })
  .refine((e) => (e.allDay ? DATE.test(e.start) && DATE.test(e.end) : DATETIME.test(e.start) && DATETIME.test(e.end)), "Invalid start or end")
  .refine((e) => e.end >= e.start, "The event ends before it starts");

/** Adds an event to one of the student's Google calendars. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const parsed = eventSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid event", 422);
    const accessToken = await getGoogleAccessToken(user.id);
    if (!accessToken) return jsonError("Connect Google Calendar in Settings first", 400);
    try {
      const created = await createGoogleEvent(accessToken, parsed.data);
      return NextResponse.json({ event: created });
    } catch (err) {
      if (err instanceof GoogleScopeError) return NextResponse.json({ error: err.message, needsReconnect: true }, { status: 403 });
      throw err;
    }
  } catch (err) {
    return handleApiError(err);
  }
}
