import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { fetchWritableCalendars } from "@/lib/google-calendar";
import { getGoogleAccessToken } from "@/lib/google-calendar-token";

/** The calendars a new event can go on. */
export async function GET() {
  try {
    const user = await requireUser();
    const accessToken = await getGoogleAccessToken(user.id);
    if (!accessToken) return jsonError("No Google Calendar connection", 400);
    return NextResponse.json({ calendars: await fetchWritableCalendars(accessToken) });
  } catch (err) {
    return handleApiError(err);
  }
}
