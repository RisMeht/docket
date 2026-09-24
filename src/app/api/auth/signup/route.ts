import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { signupSchema } from "@/lib/validations";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { sendEmail, verifyEmailHtml } from "@/lib/email";

export async function POST(request: NextRequest) {
  try {
    const body = signupSchema.parse(await request.json());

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
      },
    });

    const verifyUrl = new URL(`/api/auth/verify-email?token=${emailVerificationToken}`, request.nextUrl.origin).toString();
    // Fire-and-forget — sendEmail never throws (see lib/email.ts), and a
    // slow/unconfigured mail provider shouldn't hold up account creation.
    sendEmail({ to: user.email, subject: "Verify your email", html: verifyEmailHtml(user.name, verifyUrl) });

    await setSessionCookie(user.id, "password");
    return NextResponse.json({ id: user.id, name: user.name, email: user.email });
  } catch (err) {
    return handleApiError(err);
  }
}
