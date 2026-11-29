import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { getSessionUserId } from "@/lib/auth";
import { buildGoogleDocsAuthUrl, GOOGLE_DOCS_REDIRECT_PATH, isGoogleDocsConfigured } from "@/lib/google-docs";
import { GOOGLE_DOCS_STATE_COOKIE as STATE_COOKIE } from "@/lib/google-state";

/** Starts the Google sign-in, normally in a small pop-up window so the
 * assignment stays open behind it. */
export async function GET(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.redirect(new URL("/login", request.nextUrl.origin));
  if (!isGoogleDocsConfigured()) return NextResponse.redirect(new URL("/api/google-docs/callback?error=unconfigured", request.nextUrl.origin));

  const state = randomBytes(16).toString("hex");
  const redirectUri = new URL(GOOGLE_DOCS_REDIRECT_PATH, request.nextUrl.origin).toString();
  const hint = request.nextUrl.searchParams.get("hint") ?? undefined;
  const store = await cookies();
  store.set(STATE_COOKIE, state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  return NextResponse.redirect(buildGoogleDocsAuthUrl(redirectUri, state, hint && hint.length < 200 ? hint : undefined));
}
