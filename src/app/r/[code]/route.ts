import { NextResponse, type NextRequest } from "next/server";
import { isCode } from "@/lib/referral";

/** docketplanner.me/r/CODE: remember who invited you, then sign up. */
export async function GET(request: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code: raw } = await ctx.params;
  const code = raw.toUpperCase();
  const signedIn = !!request.cookies.get("docket_session")?.value;
  const res = NextResponse.redirect(new URL(signedIn ? "/today" : `/signup?ref=${isCode(code) ? code : ""}`, request.url));
  if (isCode(code)) {
    const opts = { path: "/", maxAge: 30 * 86400, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" };
    res.cookies.set("docket_ref", code, { ...opts, httpOnly: true });
    // Readable hint so the app knows to try claiming once after sign-up.
    res.cookies.set("docket_ref_hint", "1", opts);
  }
  return res;
}
