import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { readResetToken, resetTokenMatches } from "@/lib/password-reset";
import { clear, clientIp, hit, tooMany } from "@/lib/rate-limit";

const schema = z.object({
  token: z.string().min(10).max(500),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export async function POST(request: NextRequest) {
  try {
    const limit = await hit(`reset-try:${clientIp(request)}`, 20, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter);
    const { token, password } = schema.parse(await request.json());
    const t = readResetToken(token);
    const bad = () => jsonError("This reset link has expired or was already used. Ask for a new one.", 400);
    if (!t) return bad();
    const user = await prisma.user.findUnique({ where: { id: t.userId }, select: { id: true, email: true, passwordHash: true, isActive: true } });
    if (!user || !user.isActive || !resetTokenMatches(t, user.passwordHash)) return bad();

    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password), emailVerified: true } });
    await clear(`login:${user.email.toLowerCase()}`);
    await setSessionCookie(user.id, "password");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
