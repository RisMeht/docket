import { prisma } from "@/lib/prisma";
import { ForbiddenError } from "@/lib/api-helpers";

/*
 * "Don't change anything on Canvas" (for alt or test accounts that share a
 * real student's Canvas login). Docket still reads and syncs everything;
 * it just never writes back: no marking done or read on Canvas, no
 * submissions, comments or replies. Stored as `canvasReadOnly: true` in the
 * account's settings JSON (User.workspaceEmoji), so it needs no migration.
 */

export function readOnlyFromJson(raw: string | null | undefined): boolean {
  try {
    const v = JSON.parse(raw ?? "null") as { canvasReadOnly?: unknown } | null;
    return !!v && typeof v === "object" && v.canvasReadOnly === true;
  } catch {
    return false;
  }
}

export async function isCanvasReadOnly(userId: string): Promise<boolean> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  return readOnlyFromJson(u?.workspaceEmoji);
}

export const READ_ONLY_MESSAGE = "This account is set to not change anything on Canvas. You can turn that off in Settings → Connections.";

/** For actions whose whole point is a Canvas write (submit, reply,
 * comment): stop with a clear message. */
export async function assertCanvasWritable(userId: string): Promise<void> {
  if (await isCanvasReadOnly(userId)) throw new ForbiddenError(READ_ONLY_MESSAGE);
}
