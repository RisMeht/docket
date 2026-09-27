import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { buildCanvasAuthUrl, isCanvasOAuthConfigured } from "@/lib/canvas/oauth";

export const STATE_COOKIE = "docket_canvas_oauth_state";

export async function GET(request: NextRequest) {
  if (!isCanvasOAuthConfigured()) {
    const url = new URL("/login", request.nextUrl.origin);
    url.searchParams.set("error", "Canvas sign-in isn't configured on this deployment yet.");
    return NextResponse.redirect(url);
  }

  const tz = request.nextUrl.searchParams.get("tz") ?? "America/New_York";
  const nonce = randomBytes(16).toString("hex");
  const state = `${nonce}.${Buffer.from(tz).toString("base64url")}`;

  const redirectUri = new URL("/api/auth/canvas/oauth/callback", request.nextUrl.origin).toString();
  const authUrl = buildCanvasAuthUrl(redirectUri, state);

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
