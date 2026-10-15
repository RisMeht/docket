import { prisma } from "@/lib/prisma";
import { notifyPrefsFromJson, type NotifyPrefs } from "@/lib/notify-kinds";

export * from "@/lib/notify-kinds";

export async function loadNotifyPrefs(userId: string): Promise<{ prefs: NotifyPrefs; timezone: string }> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true, timezone: true } });
  return { prefs: notifyPrefsFromJson(u?.workspaceEmoji), timezone: u?.timezone ?? "America/New_York" };
}

export async function saveNotifyPrefs(userId: string, patch: Partial<NotifyPrefs>): Promise<NotifyPrefs> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  let raw: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(u?.workspaceEmoji ?? "null");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) raw = parsed as Record<string, unknown>;
  } catch {}
  const next = notifyPrefsFromJson(JSON.stringify({ notify: { ...notifyPrefsFromJson(u?.workspaceEmoji), ...patch } }));
  raw.notify = next;
  await prisma.user.update({ where: { id: userId }, data: { workspaceEmoji: JSON.stringify(raw) } });
  return next;
}
