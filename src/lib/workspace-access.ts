import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { parseAppearance } from "@/lib/workspace-appearance";

/**
 * Who is really signed in. In a shared workspace the session's user is the
 * workspace's owner account, so anything about "your" workspaces must start
 * from the `via` account instead.
 */
export async function getHomeContext(currentUserId: string) {
  const session = await getSession();
  const homeId = session?.via ?? currentUserId;
  const home = homeId === currentUserId ? null : await prisma.user.findUnique({ where: { id: homeId } });
  if (homeId !== currentUserId && (!home || !home.isActive)) return null;
  const groupId =
    home?.workspaceGroupId ??
    (await prisma.user.findUnique({ where: { id: homeId }, select: { workspaceGroupId: true } }))?.workspaceGroupId ??
    null;
  return { homeId, groupId, viewing: homeId !== currentUserId };
}

/** Ids of every account in your own group (or just yours). */
export async function homeAccountIds(homeId: string, groupId: string | null) {
  if (!groupId) return [homeId];
  const rows = await prisma.user.findMany({ where: { workspaceGroupId: groupId }, select: { id: true } });
  return rows.map((r) => r.id);
}

let probe: { at: number; ok: boolean } | null = null;

/**
 * Sharing needs the WorkspaceShare table, which production only gets after a
 * one-time `prisma db push`. Until then every sharing route answers
 * "not available yet" instead of erroring.
 */
export async function sharingEnabled(): Promise<boolean> {
  if (probe && (probe.ok || Date.now() - probe.at < 60_000)) return probe.ok;
  try {
    await prisma.workspaceShare.findFirst({ select: { id: true } });
    probe = { at: Date.now(), ok: true };
  } catch {
    probe = { at: Date.now(), ok: false };
  }
  return probe.ok;
}

export function workspaceDTO(
  u: { id: string; name: string; workspaceLabel: string | null; workspaceEmoji: string | null; passwordHash?: string; canvasConnection?: { canvasName: string | null } | null },
  currentId: string
) {
  return {
    id: u.id,
    label: u.workspaceLabel ?? u.name,
    appearance: parseAppearance(u.workspaceEmoji),
    canvasConnected: Boolean(u.canvasConnection),
    isCurrent: u.id === currentId,
    // Only extra workspaces can be deleted from here; your main account is
    // deleted from Settings > Account.
    deletable: u.passwordHash ? u.passwordHash.startsWith("workspace:") : false,
  };
}
