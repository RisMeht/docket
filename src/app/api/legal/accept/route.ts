import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { TERMS_VERSION, withAcceptance } from "@/lib/legal";

/** Records that the signed-in account accepted the current Terms of
 * Service and Privacy Policy. The client sends the version it showed, so an
 * acceptance can never count for a newer version the person didn't see. */
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Sign in first", 401);
    const body = (await request.json().catch(() => ({}))) as { version?: unknown; agree?: unknown };
    if (body.agree !== true) return jsonError("Check the box to agree first", 400);
    if (body.version !== TERMS_VERSION) return jsonError("The terms changed while this was open. Reload to see the latest.", 409);
    const fresh = await prisma.user.findUnique({ where: { id: user.id }, select: { workspaceEmoji: true } });
    await prisma.user.update({ where: { id: user.id }, data: { workspaceEmoji: withAcceptance(fresh?.workspaceEmoji, "prompt") } });
    return NextResponse.json({ ok: true, version: TERMS_VERSION });
  } catch (err) {
    return handleApiError(err);
  }
}
