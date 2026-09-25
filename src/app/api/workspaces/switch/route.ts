import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";

const schema = z.object({ userId: z.string().min(1) });

/**
 * Switches the active session to another workspace — no password, because
 * group membership *is* the authorization: you only end up sharing a
 * workspaceGroupId with an account by having created it from a session you
 * already controlled (see /api/workspaces POST). Refuses to switch to any
 * account outside the caller's own group.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const { userId: targetId } = schema.parse(await request.json());

    if (targetId === user.id) return NextResponse.json({ ok: true });

    if (!user.workspaceGroupId) return jsonError("Not in a workspace group", 403);

    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target || !target.isActive || target.workspaceGroupId !== user.workspaceGroupId) {
      return jsonError("That workspace isn't linked to your account", 403);
    }

    await setSessionCookie(target.id, "switch");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
