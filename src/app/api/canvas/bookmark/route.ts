import { NextResponse, type NextRequest } from "next/server";
import { HANDOFF_COOKIE, HANDOFF_MAX_AGE_S, HANDOFF_PATH, readHandoffForm, sealHandoff } from "@/lib/canvas/bookmark-handoff";

/**
 * Where the "Connect Docket" bookmark POSTs the key when no Docket tab
 * answered it (see lib/canvas/bookmark-handoff.ts). The proxy lets this one
 * cross-site POST through; the Origin check here takes its place.
 */
export async function POST(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const form = await request.formData().catch(() => null);
  const handoff = form ? readHandoffForm(form, request.headers.get("origin")) : null;
  const res = NextResponse.redirect(`${origin}/canvas-connect${handoff ? "" : "?error=bookmark"}`, 303);
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "no-store");
  if (handoff) {
    res.cookies.set(HANDOFF_COOKIE, sealHandoff(handoff), {
      httpOnly: true,
      secure: origin.startsWith("https:"),
      sameSite: "lax",
      path: HANDOFF_PATH,
      maxAge: HANDOFF_MAX_AGE_S,
    });
  }
  return res;
}
