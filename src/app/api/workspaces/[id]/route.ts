import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { workspaceUpdateSchema } from "@/lib/validations";
import { getHomeContext, homeAccountIds } from "@/lib/workspace-access";
import { classBadgeLabels, courseCodeOverrides, parseAppearance, serializeAppearance } from "@/lib/workspace-appearance";

/** The workspace, if it's one of your own (never a shared one). */
async function ownWorkspace(userId: string, id: string) {
  const home = await getHomeContext(userId);
  if (!home || home.viewing) return null;
  const ids = await homeAccountIds(home.homeId, home.groupId);
  if (!ids.includes(id)) return null;
  return prisma.user.findUnique({ where: { id } });
}

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/workspaces/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = workspaceUpdateSchema.parse(await request.json());
    const target = await ownWorkspace(user.id, id);
    if (!target) return jsonError("Not found", 404);

    let workspaceEmoji: string | null | undefined;
    if (body.appearance) {
      const next = { ...parseAppearance(target.workspaceEmoji) };
      for (const k of ["color", "logo", "scene", "shortName"] as const) {
        const v = body.appearance[k];
        if (v === null) delete next[k];
        else if (v !== undefined) next[k] = v;
      }
      workspaceEmoji = serializeAppearance(next);
      const overrides = courseCodeOverrides(target.workspaceEmoji);
      const badgeLabels = classBadgeLabels(target.workspaceEmoji);
      if (Object.keys(overrides).length) {
        const saved = workspaceEmoji ? JSON.parse(workspaceEmoji) as Record<string, unknown> : {};
        saved.courseCodeOverrides = overrides;
        workspaceEmoji = JSON.stringify(saved);
      }
      if (Object.keys(badgeLabels).length) {
        const saved = workspaceEmoji ? JSON.parse(workspaceEmoji) as Record<string, unknown> : {};
        saved.classBadgeLabels = badgeLabels;
        workspaceEmoji = JSON.stringify(saved);
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { workspaceLabel: body.label, ...(workspaceEmoji !== undefined ? { workspaceEmoji } : {}) },
    });
    return NextResponse.json({ id: updated.id, label: updated.workspaceLabel ?? updated.name, appearance: parseAppearance(updated.workspaceEmoji) });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * Deletes an extra workspace and everything in it (its User row cascades).
 * Your main account can't be deleted here, nor the workspace you're in.
 */
export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/workspaces/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const target = await ownWorkspace(user.id, id);
    if (!target) return jsonError("Not found", 404);
    if (id === user.id) return jsonError("Switch to another workspace before deleting this one", 400);
    if (!target.passwordHash.startsWith("workspace:")) {
      return jsonError("That's your main account. Delete it from Settings > Account instead.", 400);
    }
    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
