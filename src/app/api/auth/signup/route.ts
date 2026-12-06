import { NextRequest, NextResponse, after } from "next/server";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { signupSchema } from "@/lib/validations";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { sendEmail, verifyEmailHtml } from "@/lib/email";
import { siteFlags } from "@/lib/admin-tables";
import { clientIp, hitAll, tooMany } from "@/lib/rate-limit";
import { claimReferral } from "@/lib/referral";
import { parseInviteCode } from "@/lib/invite-code";
import { withAcceptance } from "@/lib/legal";

export async function POST(request: NextRequest) {
  try {
    if (!(await siteFlags()).signups) return jsonError("New sign-ups are paused right now. Check back soon.", 403);
    const body = signupSchema.parse(await request.json());
    const ip = clientIp(request);
    const limit = await hitAll([
      [`signup-ip:${ip}`, 5, 3600],
      [`signup-ip-day:${ip}`, 15, 86400],
    ]);
    if (!limit.ok) return tooMany(limit.retryAfter, "Too many new accounts from this network. Try again later.");

    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) return jsonError("An account with that email already exists", 409);

    const passwordHash = await hashPassword(body.password);
    const emailVerificationToken = randomBytes(32).toString("hex");
    const user = await prisma.user.create({
      data: {
        email: body.email,
        passwordHash,
        name: body.name,
        timezone: body.timezone,
        emailVerificationToken,
        emailVerificationSentAt: new Date(),
        ...(body.acceptTerms ? { workspaceEmoji: withAcceptance(null, "signup") } : {}),
      },
    });

    const verifyUrl = new URL(`/api/auth/verify-email?token=${emailVerificationToken}`, request.nextUrl.origin).toString();
    // after(), not a bare unawaited call — a serverless function can freeze
    // (or be torn down) the instant the response is returned, which can cut
    // an in-flight fire-and-forget promise off before it actually reaches
    // email provider. after() keeps this running post-response without holding up
    // account creation the way an await here would.
    after(() => sendEmail({ to: user.email, subject: "Confirm your email for Docket", html: verifyEmailHtml(user.name, verifyUrl), kind: "account" }));

    // Link the friend who invited them right away. The code comes with the
    // form (from ?ref= or a code saved on this device) or from the cookie the
    // invite link set, so it still works when the link was opened in one
    // browser and the account made in another.
    const code = parseInviteCode(body.ref ?? "") ?? parseInviteCode(request.cookies.get("docket_ref")?.value ?? "");
    const invited = code ? !(await claimReferral(user.id, code).catch(() => "failed")) : false;

    await setSessionCookie(user.id, "password");
    const res = NextResponse.json({ id: user.id, name: user.name, email: user.email, invited });
    if (code) {
      res.cookies.delete("docket_ref");
      res.cookies.delete("docket_ref_hint");
    }
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
