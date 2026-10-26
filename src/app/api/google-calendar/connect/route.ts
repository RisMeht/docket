import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { getSessionUserId } from "@/lib/auth";
import { buildGoogleCalendarAuthUrl, isGoogleCalendarConfigured } from "@/lib/google-calendar";

import { GOOGLE_CALENDAR_STATE_COOKIE as STATE_COOKIE } from "@/lib/google-state";

export async function GET(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.redirect(new URL("/login", request.nextUrl.origin));

  if (!isGoogleCalendarConfigured()) {
    const url = new URL("/settings", request.nextUrl.origin);
    url.searchParams.set("gcal_error", "Google Calendar isn't configured on this deployment yet.");
    return NextResponse.redirect(url);
  }

  const state = randomBytes(16).toString("hex");
  const redirectUri = new URL("/api/google-calendar/callback", request.nextUrl.origin).toString();
  const authUrl = buildGoogleCalendarAuthUrl(redirectUri, state);

  const store = await cookies();
  store.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  return NextResponse.redirect(authUrl);
}
