import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { exchangeGoogleCalendarCode } from "@/lib/google-calendar";
import { GOOGLE_CALENDAR_STATE_COOKIE as STATE_COOKIE } from "@/lib/google-state";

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
