import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { TERMS_COOKIE, TERMS_VERSION, withAcceptance } from "@/lib/legal";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { exchangeGoogleCode } from "@/lib/google-oauth";
import { GOOGLE_SIGNIN_STATE_COOKIE as STATE_COOKIE } from "@/lib/google-state";
import { APP_CALLBACK, createHandoffCode, isChallenge } from "@/lib/app-handoff";

function fail(origin: string, message: string) {
  const url = new URL("/login", origin);
  url.searchParams.set("error", message);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");

  const [nonce, tzB64, appChallenge] = (state ?? "").split(".");
  const forApp = isChallenge(appChallenge);
  // In the phone app's sign-in sheet, failures go back to the app.
  const failApp = (message: string) =>
    forApp ? NextResponse.redirect(`${APP_CALLBACK}?error=${encodeURIComponent(message)}`) : fail(origin, message);

  if (!code || !state) return failApp("Google sign-in was cancelled.");
  const store = await cookies();
  const expectedNonce = store.get(STATE_COOKIE)?.value;
  store.delete(STATE_COOKIE);
  const agreed = store.get(TERMS_COOKIE)?.value === TERMS_VERSION;
  store.delete(TERMS_COOKIE);

  if (!expectedNonce || expectedNonce !== nonce) {
    return failApp("That sign-in link expired. Try again.");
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

    if (!profile.email) return failApp("Your Google account has no email to sign in with.");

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
          ...(agreed ? { workspaceEmoji: withAcceptance(null, "google-signup") } : {}),
        },
      });
    }

    if (forApp) {
      const handoff = await createHandoffCode(user.id, appChallenge, isNew);
      return NextResponse.redirect(`${APP_CALLBACK}?code=${encodeURIComponent(handoff)}`);
    }

    await setSessionCookie(user.id, "google");
    return NextResponse.redirect(new URL(isNew ? "/onboarding" : "/today", origin));
  } catch (err) {
    console.error(err);
    return failApp("Google sign-in failed. Please try again.");
  }
}
