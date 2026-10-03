import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { getHomeContext, homeAccountIds, sharingEnabled } from "@/lib/workspace-access";

const schema = z.object({ userId: z.string().min(1) });

/**
 * Switches the active session to another workspace — no password, because
 * group membership *is* the authorization: you only end up sharing a
 * workspaceGroupId with an account by having created it from a session you
 * already controlled (see /api/workspaces POST).
 *
 * Shared workspaces work the same way, but the session remembers which of
 * your own accounts it came from (`via`), which makes it read-only apart
 * from tasks and notes (see src/proxy.ts). Anything else is refused.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const { userId: targetId } = schema.parse(await request.json());

    const home = await getHomeContext(user.id);
    if (!home) return jsonError("Unauthorized", 401);
    if (targetId === user.id) return NextResponse.json({ ok: true });

    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target || !target.isActive) return jsonError("That workspace isn't linked to your account", 403);

    const ownIds = await homeAccountIds(home.homeId, home.groupId);
    if (ownIds.includes(targetId)) {
      await setSessionCookie(target.id, "switch");
      return NextResponse.json({ ok: true });
    }

    if (await sharingEnabled()) {
      const share = await prisma.workspaceShare.findFirst({ where: { workspaceId: targetId, memberId: { in: ownIds } } });
      if (share) {
        await setSessionCookie(target.id, "switch", share.memberId);
        return NextResponse.json({ ok: true });
      }
    }

    return jsonError("That workspace isn't linked to your account", 403);
  } catch (err) {
    return handleApiError(err);
  }
}
