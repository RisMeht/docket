import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { workspaceShareSchema } from "@/lib/validations";
import { getHomeContext, homeAccountIds, sharingEnabled } from "@/lib/workspace-access";

const NOT_READY = "Sharing isn't switched on yet. It needs a one-time server update.";

async function context(userId: string, workspaceId: string) {
  const home = await getHomeContext(userId);
  if (!home) return null;
  const ids = await homeAccountIds(home.homeId, home.groupId);
  return { home, ids, owns: !home.viewing && ids.includes(workspaceId) };
}

function memberDTO(s: { id: string; createdAt: Date; member: { id: string; name: string; email: string; notificationEmail: string | null } }) {
  const email = s.member.email.endsWith("@docket.local") ? s.member.notificationEmail : s.member.email;
  return { id: s.member.id, name: s.member.name, email, since: s.createdAt.toISOString() };
}

const memberSelect = { id: true, name: true, email: true, notificationEmail: true } as const;

/** People this workspace is shared with (owner only). */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/workspaces/[id]/members">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const c = await context(user.id, id);
    if (!c?.owns) return jsonError("Not found", 404);
    if (!(await sharingEnabled())) return NextResponse.json({ members: [], enabled: false });
    const shares = await prisma.workspaceShare.findMany({ where: { workspaceId: id }, include: { member: { select: memberSelect } }, orderBy: { createdAt: "asc" } });
    return NextResponse.json({ members: shares.map(memberDTO), enabled: true });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Shares the workspace with an existing Docket account, found by email. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/workspaces/[id]/members">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const c = await context(user.id, id);
    if (!c?.owns) return jsonError("Not found", 404);
    if (!(await sharingEnabled())) return jsonError(NOT_READY, 503);
    const { email } = workspaceShareSchema.parse(await request.json());

    const matches = await prisma.user.findMany({
      where: { isActive: true, OR: [{ email }, { notificationEmail: email }] },
      select: memberSelect,
      take: 5,
    });
    const member = matches.find((m) => m.email === email) ?? matches[0];
    if (!member) return jsonError("No Docket account uses that email. Ask them to sign up first.", 404);
    if (c.ids.includes(member.id)) return jsonError("That's one of your own workspaces", 400);

    const count = await prisma.workspaceShare.count({ where: { workspaceId: id } });
    if (count >= 20) return jsonError("A workspace can be shared with up to 20 people", 400);

    const share = await prisma.workspaceShare.upsert({
      where: { workspaceId_memberId: { workspaceId: id, memberId: member.id } },
      create: { workspaceId: id, memberId: member.id },
      update: {},
      include: { member: { select: memberSelect } },
    });
    return NextResponse.json({ member: memberDTO(share) }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Owner removes someone, or a member leaves (?memberId=<their account>). */
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/workspaces/[id]/members">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const memberId = request.nextUrl.searchParams.get("memberId");
    if (!memberId) return jsonError("Missing memberId", 400);
    const c = await context(user.id, id);
    if (!c) return jsonError("Not found", 404);
    if (!(await sharingEnabled())) return jsonError(NOT_READY, 503);
    const leaving = c.ids.includes(memberId);
    if (!c.owns && !leaving) return jsonError("Not found", 404);
    await prisma.workspaceShare.deleteMany({ where: { workspaceId: id, memberId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
