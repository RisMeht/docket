import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-helpers";
import { makeResetToken } from "@/lib/password-reset";
import { resetPasswordHtml, sendEmail } from "@/lib/email";
import { clientIp, hitAll, tooMany } from "@/lib/rate-limit";

const schema = z.object({ email: z.string().trim().toLowerCase().email().max(200) });

/** Sends a reset link if the account exists. Always answers the same way,
 * so it can't be used to find out who has an account. */
export async function POST(request: NextRequest) {
  try {
    const { email } = schema.parse(await request.json());
    const limit = await hitAll([
      [`reset:${email}`, 3, 3600],
      [`reset-ip:${clientIp(request)}`, 10, 3600],
    ]);
    if (!limit.ok) return tooMany(limit.retryAfter, "We've sent a few links already. Check your inbox and spam folder.");

    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true, passwordHash: true, isActive: true } });
    // Extra workspaces share their owner's sign-in and never get a link.
    if (user && user.isActive && !user.passwordHash.startsWith("workspace:")) {
      const url = new URL(`/reset-password?token=${makeResetToken(user.id, user.passwordHash)}`, request.nextUrl.origin).toString();
      after(() => sendEmail({ to: user.email, subject: "Reset your Docket password", html: resetPasswordHtml(user.name, url), userId: user.id, kind: "account" }));
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
