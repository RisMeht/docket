import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { exchangeGoogleCode } from "@/lib/google-oauth";
import { GOOGLE_SIGNIN_STATE_COOKIE as STATE_COOKIE } from "@/lib/google-state";

function fail(origin: string, message: string) {
  const url = new URL("/login", origin);
  url.searchParams.set("error", message);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");

  if (!code || !state) return fail(origin, "Google sign-in was cancelled.");

  const [nonce, tzB64] = state.split(".");
  const store = await cookies();
  const expectedNonce = store.get(STATE_COOKIE)?.value;
  store.delete(STATE_COOKIE);

  if (!expectedNonce || expectedNonce !== nonce) {
    return fail(origin, "That sign-in link expired. Try again.");
  }

  let timezone = "America/New_York";
  try {
    if (tzB64) timezone = Buffer.from(tzB64, "base64url").toString("utf8");
  } catch {
    // keep default
  }

  try {
    const redirectUri = new URL("/api/auth/google/callback", origin).toString();
    const profile = await exchangeGoogleCode(code, redirectUri);

    if (!profile.email) return fail(origin, "Your Google account has no email to sign in with.");

    let user = await prisma.user.findUnique({ where: { email: profile.email.toLowerCase() } });
    let isNew = false;

    if (!user) {
      isNew = true;
      const unusablePasswordHash = `google-oauth:${randomBytes(32).toString("hex")}`;
      user = await prisma.user.create({
        data: {
          email: profile.email.toLowerCase(),
          name: profile.name || profile.email.split("@")[0],
          passwordHash: unusablePasswordHash,
          timezone,
        },
      });
    }

    await setSessionCookie(user.id, "google");
    return NextResponse.redirect(new URL(isNew ? "/onboarding" : "/today", origin));
  } catch (err) {
    console.error(err);
    return fail(origin, "Google sign-in failed. Please try again.");
  }
}
