import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { buildGoogleAuthUrl, isGoogleOAuthConfigured } from "@/lib/google-oauth";

import { GOOGLE_SIGNIN_STATE_COOKIE as STATE_COOKIE } from "@/lib/google-state";

export async function GET(request: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    const url = new URL("/login", request.nextUrl.origin);
    url.searchParams.set("error", "Google sign-in isn't configured on this deployment yet.");
    return NextResponse.redirect(url);
  }

  const tz = request.nextUrl.searchParams.get("tz") ?? "America/New_York";
  const nonce = randomBytes(16).toString("hex");
  const state = `${nonce}.${Buffer.from(tz).toString("base64url")}`;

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

  return NextResponse.redirect(authUrl);
}
