import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

export async function POST() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}

/** Where the app sends a session that's no longer valid (deactivated, or
 * signed in before the password changed): clears the cookie, then the
 * login page explains why. A layout can't clear cookies itself. */
export async function GET(request: NextRequest) {
  await clearSessionCookie();
  const reason = request.nextUrl.searchParams.get("reason");
  const to = new URL("/login", request.url);
  if (reason === "deactivated") to.searchParams.set("deactivated", "1");
  if (reason === "expired") to.searchParams.set("error", "You were signed out. Log in again to continue.");
  return NextResponse.redirect(to);
}
