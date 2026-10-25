import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { buildCanvasAuthUrl, isCanvasOAuthConfigured } from "@/lib/canvas/oauth";
import { getCurrentUser, getSession } from "@/lib/auth";
import { makeCanvasOAuthState, STATE_COOKIE, validTimezone } from "@/lib/canvas/oauth-state";

export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get("mode") === "connect" ? "connect" : "signin";
  const returnTo = request.nextUrl.searchParams.get("returnTo") === "settings" ? "settings" : "today";
  const user = mode === "connect" ? await getCurrentUser() : null;
  const session = mode === "connect" ? await getSession() : null;
  if (mode === "connect" && (!user || session?.via)) {
    return NextResponse.redirect(new URL("/login?error=Sign+in+to+your+own+workspace+to+connect+Canvas.", request.nextUrl.origin));
  }
  if (!isCanvasOAuthConfigured()) {
    const url = new URL(mode === "connect" ? "/settings?tab=connections" : "/login", request.nextUrl.origin);
    url.searchParams.set(mode === "connect" ? "canvas_error" : "error", "Canvas sign-in isn't available for this school yet.");
    return NextResponse.redirect(url);
  }
  const { nonce, cookie } = await makeCanvasOAuthState({ mode, returnTo, userId: user?.id ?? null, timezone: validTimezone(request.nextUrl.searchParams.get("tz")) });
  const redirectUri = new URL("/api/auth/canvas/oauth/callback", request.nextUrl.origin).toString();
  const store = await cookies();
  store.set(STATE_COOKIE, cookie, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  return NextResponse.redirect(buildCanvasAuthUrl(redirectUri, nonce));
}
