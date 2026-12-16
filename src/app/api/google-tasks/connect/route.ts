import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { googleTasksAllowed } from "@/lib/google-tasks-flag";
import { buildGoogleTasksAuthUrl, isGoogleTasksConfigured, TASKS_STATE_PREFIX } from "@/lib/google-tasks";
import { GOOGLE_TASKS_STATE_COOKIE } from "@/lib/google-state";

/** Starts the Google Tasks connection. Google sends the student back to the
 * Google Calendar callback (already registered), which hands "tasks." states
 * to the Google Tasks flow. */
export async function GET(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.redirect(new URL("/login", request.nextUrl.origin));
  // Behind the google-tasks flag until Google verifies the app.
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, notificationEmail: true } });
  if (!user || !(await googleTasksAllowed(user))) return NextResponse.redirect(new URL("/settings?tab=calendars", request.nextUrl.origin));
  if (!isGoogleTasksConfigured()) {
    const url = new URL("/settings", request.nextUrl.origin);
    url.searchParams.set("gtasks_error", "Google Tasks isn't set up on this site yet.");
    return NextResponse.redirect(url);
  }
  const state = TASKS_STATE_PREFIX + randomBytes(16).toString("hex");
  const redirectUri = new URL("/api/google-calendar/callback", request.nextUrl.origin).toString();
  const store = await cookies();
  store.set(GOOGLE_TASKS_STATE_COOKIE, state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  return NextResponse.redirect(buildGoogleTasksAuthUrl(redirectUri, state));
}
