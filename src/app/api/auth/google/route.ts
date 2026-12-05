import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { buildGoogleAuthUrl, isGoogleOAuthConfigured } from "@/lib/google-oauth";

import { GOOGLE_SIGNIN_STATE_COOKIE as STATE_COOKIE } from "@/lib/google-state";
import { isChallenge } from "@/lib/app-handoff";
import { TERMS_COOKIE, TERMS_VERSION } from "@/lib/legal";

export async function GET(request: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    const url = new URL("/login", request.nextUrl.origin);
    url.searchParams.set("error", "Google sign-in isn't configured on this deployment yet.");
    return NextResponse.redirect(url);
  }

  const tz = request.nextUrl.searchParams.get("tz") ?? "America/New_York";
  const nonce = randomBytes(16).toString("hex");
  // The phone app adds its PKCE challenge; the callback then hands the app
  // a one-time code instead of setting a cookie in the sign-in sheet.
  const challenge = request.nextUrl.searchParams.get("app_challenge");
  const state = `${nonce}.${Buffer.from(tz).toString("base64url")}${isChallenge(challenge) ? `.${challenge}` : ""}`;

  const redirectUri = new URL("/api/auth/google/callback", request.nextUrl.origin).toString();
  const authUrl = buildGoogleAuthUrl(redirectUri, state);

  const store = await cookies();
  store.set(STATE_COOKIE, nonce, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  // From the sign-up page, where the agreement box was ticked: a new
  // account made by this sign-in starts with the Terms accepted.
  if (request.nextUrl.searchParams.get("terms") === TERMS_VERSION) {
    store.set(TERMS_COOKIE, TERMS_VERSION, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  }

  return NextResponse.redirect(authUrl);
}
