import { NextResponse, type NextRequest } from "next/server";
import { isCode } from "@/lib/referral";

/** docketplanner.me/r/CODE: remember who invited you, then sign up (or,
 * if you already have an account, add them as a friend). */
export async function GET(request: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code: raw } = await ctx.params;
  const code = raw.toUpperCase();
  const signedIn = !!request.cookies.get("docket_session")?.value;
  // Already on Docket? The link offers to add them as a friend instead.
  const res = NextResponse.redirect(new URL(signedIn ? (isCode(code) ? `/rewards?tab=invite&add=${code}` : "/today") : `/signup?ref=${isCode(code) ? code : ""}`, request.url));
  if (isCode(code)) {
    const opts = { path: "/", maxAge: 30 * 86400, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" };
    res.cookies.set("docket_ref", code, { ...opts, httpOnly: true });
    // Readable hint so the app knows to try claiming once after sign-up.
    res.cookies.set("docket_ref_hint", "1", opts);
  }
  return res;
}
