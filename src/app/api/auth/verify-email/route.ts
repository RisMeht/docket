import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

/** Clicked from the email itself, so this is a plain GET redirect rather
 * than a JSON API — no client-side form involved. */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  const redirectTo = (path: string) => NextResponse.redirect(new URL(path, request.nextUrl.origin));

  if (!token) return redirectTo("/login?verify=missing");

  const user = await prisma.user.findUnique({ where: { emailVerificationToken: token } });
  if (!user) return redirectTo("/login?verify=invalid");

  if (user.emailVerificationSentAt && Date.now() - user.emailVerificationSentAt.getTime() > TOKEN_TTL_MS) {
    return redirectTo("/login?verify=expired");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, emailVerificationToken: null },
  });

  return redirectTo("/today?verified=1");
}
