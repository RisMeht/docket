import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { exchangeGoogleCalendarCode } from "@/lib/google-calendar";
import { GOOGLE_CALENDAR_STATE_COOKIE as STATE_COOKIE, GOOGLE_TASKS_STATE_COOKIE } from "@/lib/google-state";
import { saveGoogleTasksLink, syncGoogleTasks, TASKS_STATE_PREFIX } from "@/lib/google-tasks";

function fail(origin: string, message: string) {
  const url = new URL("/settings", origin);
  url.searchParams.set("gcal_error", message);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.redirect(new URL("/login", origin));

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  if (!code || !state) return fail(origin, "Google Calendar connection was cancelled.");

  const store = await cookies();
  // Google Tasks shares this registered callback (see /api/google-tasks/connect).
  if (state.startsWith(TASKS_STATE_PREFIX)) {
    const expectedTasks = store.get(GOOGLE_TASKS_STATE_COOKIE)?.value;
    store.delete(GOOGLE_TASKS_STATE_COOKIE);
    const back = (key: string, value: string) => {
      const url = new URL("/settings", origin);
      url.searchParams.set("tab", "calendars");
      url.searchParams.set(key, value);
      return NextResponse.redirect(url);
    };
    if (!expectedTasks || expectedTasks !== state) return back("gtasks_error", "That connection link expired. Try again.");
    try {
      const tokens = await exchangeGoogleCalendarCode(code, new URL("/api/google-calendar/callback", origin).toString());
      await saveGoogleTasksLink(userId, tokens);
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
      // First import right away so the lists are there when Settings opens.
      await syncGoogleTasks(userId, user?.timezone ?? "America/New_York", { force: true }).catch((err) => console.error(err));
      return back("gtasks_connected", "1");
    } catch (err) {
      console.error(err);
      return back("gtasks_error", err instanceof Error ? err.message : "Couldn't connect Google Tasks.");
    }
  }
  const expected = store.get(STATE_COOKIE)?.value;
  store.delete(STATE_COOKIE);
  if (!expected || expected !== state) return fail(origin, "That connection link expired. Try again.");

  try {
    const redirectUri = new URL("/api/google-calendar/callback", origin).toString();
    const tokens = await exchangeGoogleCalendarCode(code, redirectUri);

    await prisma.googleCalendarConnection.upsert({
      where: { userId },
      create: {
        userId,
        googleEmail: tokens.email,
        encryptedAccessToken: encryptSecret(tokens.accessToken),
        encryptedRefreshToken: encryptSecret(tokens.refreshToken),
        accessTokenExpiresAt: tokens.expiresAt,
      },
      update: {
        googleEmail: tokens.email,
        encryptedAccessToken: encryptSecret(tokens.accessToken),
        encryptedRefreshToken: encryptSecret(tokens.refreshToken),
        accessTokenExpiresAt: tokens.expiresAt,
      },
    });

    const url = new URL("/settings", origin);
    url.searchParams.set("gcal_connected", "1");
    return NextResponse.redirect(url);
  } catch (err) {
    console.error(err);
    return fail(origin, err instanceof Error ? err.message : "Couldn't connect Google Calendar.");
  }
}
