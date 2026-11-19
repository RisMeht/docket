import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { sendEmail, verifyEmailHtml } from "@/lib/email";
import { hit, tooMany } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (user.emailVerified) return jsonError("Already verified", 400);
    const limit = await hit(`verify-mail:${user.id}`, 3, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter, "We've sent a few already. Check your spam folder, or try again in a bit.");

    const emailVerificationToken = randomBytes(32).toString("hex");
    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerificationToken, emailVerificationSentAt: new Date() },
    });

    const verifyUrl = new URL(`/api/auth/verify-email?token=${emailVerificationToken}`, request.nextUrl.origin).toString();
    await sendEmail({ to: user.email, subject: "Confirm your email for Docket", html: verifyEmailHtml(user.name, verifyUrl), kind: "account" });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
