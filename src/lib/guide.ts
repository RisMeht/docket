import { prisma } from "@/lib/prisma";

/*
 * Docket Guides: loyal students the admin trusts. A Guide gets a mark on
 * their avatar, a "Guide desk" in Settings, and their ideas and bug reports
 * go to the top of the admin's list with a Guide tag. Stored as `guide` in
 * the account's settings JSON (User.workspaceEmoji), so no migration.
 */

function readJson(raw: string | null | undefined): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function guideSinceFromJson(raw: string | null | undefined): string | null {
  const g = readJson(raw).guide as { since?: unknown } | undefined;
  return g && typeof g.since === "string" ? g.since : null;
}

export async function setGuide(userId: string, on: boolean): Promise<void> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  const raw = readJson(u?.workspaceEmoji);
  if (on) raw.guide = { since: guideSinceFromJson(u?.workspaceEmoji) ?? new Date().toISOString() };
  else delete raw.guide;
  await prisma.user.update({ where: { id: userId }, data: { workspaceEmoji: Object.keys(raw).length ? JSON.stringify(raw) : null } });
}
