import { prisma } from "@/lib/prisma";
import { HIDDEN_MAX, hiddenEventsFromJson, type HiddenEvent } from "@/lib/hidden-events";

/** Rewrites the student's hidden-events list, keeping every other key in
 * the settings JSON. Shared by /api/calendar/hidden and the assistant. */
export async function updateHiddenEvents(userId: string, change: (list: HiddenEvent[]) => HiddenEvent[]): Promise<HiddenEvent[]> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  let obj: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(user?.workspaceEmoji ?? "null");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) obj = parsed as Record<string, unknown>;
  } catch {}
  const next = change(hiddenEventsFromJson(user?.workspaceEmoji)).slice(0, HIDDEN_MAX);
  if (next.length) obj.hiddenEvents = next;
  else delete obj.hiddenEvents;
  await prisma.user.update({ where: { id: userId }, data: { workspaceEmoji: Object.keys(obj).length ? JSON.stringify(obj) : null } });
  return next;
}

export function hideEvent(userId: string, entry: { key: string; title: string; source: string }) {
  return updateHiddenEvents(userId, (list) => [{ ...entry, at: new Date().toISOString() }, ...list.filter((e) => e.key !== entry.key)]);
}

export function unhideEvent(userId: string, key: string) {
  return updateHiddenEvents(userId, (list) => list.filter((e) => e.key !== key));
}
