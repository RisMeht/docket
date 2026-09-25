import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { workspaceCreateSchema } from "@/lib/validations";

async function listGroupWorkspaces(userId: string, workspaceGroupId: string | null) {
  const users = workspaceGroupId
    ? await prisma.user.findMany({
        where: { workspaceGroupId },
        select: { id: true, name: true, email: true, workspaceLabel: true, workspaceEmoji: true, canvasConnection: { select: { canvasName: true } } },
        orderBy: { createdAt: "asc" },
      })
    : await prisma.user.findMany({
        where: { id: userId },
        select: { id: true, name: true, email: true, workspaceLabel: true, workspaceEmoji: true, canvasConnection: { select: { canvasName: true } } },
      });

  return users.map((u) => ({
    id: u.id,
    label: u.workspaceLabel ?? u.name,
    emoji: u.workspaceEmoji,
    canvasConnected: Boolean(u.canvasConnection),
    isCurrent: u.id === userId,
  }));
}

export async function GET() {
  try {
    const user = await requireUser();
    const workspaces = await listGroupWorkspaces(user.id, user.workspaceGroupId);
    return NextResponse.json({ workspaces });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Adds a new linked workspace: a full, independent account (its own
 * Canvas connection, courses, everything) that the current session can
 * one-click switch into — see the schema comment on User.workspaceGroupId
 * for the trust model. Does NOT switch to it; the client calls
 * /api/workspaces/switch right after so the new workspace can be set up
 * (Canvas connected, etc.) in its own session. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = workspaceCreateSchema.parse(await request.json());

    const groupId =
      user.workspaceGroupId ??
      (await prisma.workspaceGroup.create({ data: {} }).then((g) => g.id));

    if (!user.workspaceGroupId) {
      await prisma.user.update({ where: { id: user.id }, data: { workspaceGroupId: groupId } });
    }

    const unusablePasswordHash = `workspace:${randomBytes(32).toString("hex")}`;
    const placeholderEmail = `workspace-${randomBytes(8).toString("hex")}@docket.local`;
    const workspace = await prisma.user.create({
      data: {
        email: placeholderEmail,
        passwordHash: unusablePasswordHash,
        name: body.label,
        timezone: user.timezone,
        workspaceGroupId: groupId,
        workspaceLabel: body.label,
        workspaceEmoji: body.emoji ?? null,
      },
    });

    return NextResponse.json({ id: workspace.id, label: workspace.workspaceLabel, emoji: workspace.workspaceEmoji }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
