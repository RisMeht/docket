import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword, setSessionCookie } from "@/lib/auth";
import { loginSchema } from "@/lib/validations";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { clear, clientIp, hitAll, tooMany } from "@/lib/rate-limit";

const DUMMY_HASH = "$2b$12$CwTycUXWue0Thq9StjUM0uJ8.3jyzD4D2bEjrTPS5J6t8x2pDTFHu";

export async function POST(request: NextRequest) {
  try {
    const body = loginSchema.parse(await request.json());
    // Slows password guessing: 8 tries per account per 15 minutes, 40 per
    // network. A successful sign-in clears the account's count.
    const emailKey = `login:${body.email.toLowerCase()}`;
    const limit = await hitAll([
      [emailKey, 8, 900],
      [`login-ip:${clientIp(request)}`, 40, 900],
    ]);
    if (!limit.ok) return tooMany(limit.retryAfter, "Too many sign-in attempts. Wait a few minutes, or reset your password.");
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    if (!user) {
      // Same work as a real check, so timing doesn't reveal who has an account.
      await verifyPassword(body.password, DUMMY_HASH);
      return jsonError("Invalid email or password", 401);
    }

    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) return jsonError("Invalid email or password", 401);

    await clear(emailKey);
    await setSessionCookie(user.id, "password");
    return NextResponse.json({ id: user.id, name: user.name, email: user.email });
  } catch (err) {
    return handleApiError(err);
  }
}
