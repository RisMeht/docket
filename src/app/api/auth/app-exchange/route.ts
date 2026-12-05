import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { jsonError } from "@/lib/api-helpers";
import { isVerifier, redeemHandoffCode } from "@/lib/app-handoff";

/** The phone app swaps the one-time Google sign-in code (plus the verifier
 * only it holds) for Docket's normal session cookie. */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { code?: unknown; verifier?: unknown } | null;
  if (typeof body?.code !== "string" || body.code.length > 4096 || !isVerifier(body.verifier)) return jsonError("Sign-in expired. Try again.", 400);
  const handoff = await redeemHandoffCode(body.code, body.verifier);
  if (!handoff) return jsonError("Sign-in expired. Try again.", 401);
  const user = await prisma.user.findUnique({ where: { id: handoff.userId }, select: { id: true, name: true, email: true, isActive: true } });
  if (!user || !user.isActive) return jsonError("This account can't sign in.", 403);
  await setSessionCookie(user.id, "google");
  return NextResponse.json({ id: user.id, name: user.name, email: user.email, isNew: handoff.isNew });
}
