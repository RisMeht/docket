import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { sendEmail, verifyEmailHtml } from "@/lib/email";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (user.emailVerified) return jsonError("Already verified", 400);

    const emailVerificationToken = randomBytes(32).toString("hex");
    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerificationToken, emailVerificationSentAt: new Date() },
    });

    const verifyUrl = new URL(`/api/auth/verify-email?token=${emailVerificationToken}`, request.nextUrl.origin).toString();
    await sendEmail({ to: user.email, subject: "Verify your email", html: verifyEmailHtml(user.name, verifyUrl) });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
