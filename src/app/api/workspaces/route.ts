import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { workspaceCreateSchema } from "@/lib/validations";
import { getHomeContext, sharingEnabled, workspaceDTO } from "@/lib/workspace-access";
import { serializeAppearance } from "@/lib/workspace-appearance";

const select = {
  id: true,
  name: true,
  workspaceLabel: true,
  workspaceEmoji: true,
  passwordHash: true,
  canvasConnection: { select: { canvasName: true } },
} as const;

export async function GET() {
  try {
    const user = await requireUser();
    const home = await getHomeContext(user.id);
    if (!home) return jsonError("Unauthorized", 401);

    const own = await prisma.user.findMany({
      where: home.groupId ? { workspaceGroupId: home.groupId } : { id: home.homeId },
      select,
      orderBy: { createdAt: "asc" },
    });
    const workspaces = own.map((u) => workspaceDTO(u, user.id));

    const enabled = await sharingEnabled();
    let shared: (ReturnType<typeof workspaceDTO> & { ownerName: string })[] = [];
    if (enabled) {
      const shares = await prisma.workspaceShare.findMany({
        where: { memberId: { in: own.map((u) => u.id) } },
        include: { workspace: { select: { ...select, email: true, isActive: true } } },
        orderBy: { createdAt: "asc" },
      });
      const seen = new Set<string>();
      shared = shares
        .filter((s) => s.workspace.isActive && !seen.has(s.workspaceId) && seen.add(s.workspaceId))
        .map((s) => ({ ...workspaceDTO(s.workspace, user.id), deletable: false, ownerName: s.workspace.name }));
    }

    return NextResponse.json({ workspaces, shared, sharingEnabled: enabled, viewing: home.viewing });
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
    const home = await getHomeContext(user.id);
    if (!home || home.viewing) return jsonError("Switch back to your own workspace first", 403);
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
        workspaceEmoji: serializeAppearance({ color: body.color }),
      },
    });

    return NextResponse.json({ id: workspace.id, label: workspace.workspaceLabel }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
