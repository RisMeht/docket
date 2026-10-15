import webpush from "web-push";
import { prisma } from "@/lib/prisma";
import { inQuietHours, loadNotifyPrefs, type NotifyKind } from "@/lib/notify-prefs";

export interface PushPayload {
  title: string;
  body: string;
  /** Path inside Docket to open when the notification is tapped. */
  url?: string;
  /** Same tag replaces an older notification instead of stacking. */
  tag?: string;
  /** What it is about, so the student's notification settings can mute it. */
  kind?: NotifyKind;
}

let configured: boolean | null = null;

export function isPushConfigured(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  configured = Boolean(pub && priv);
  if (configured) webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:hello@docketplanner.me", pub!, priv!);
  return configured;
}

/** Sends to every device the user has turned notifications on for.
 * Never throws; dead subscriptions (404/410) are removed. Returns how
 * many devices accepted it. */
export async function sendPush(userId: string, payload: PushPayload): Promise<number> {
  if (!isPushConfigured()) return 0;
  if (payload.kind) {
    const { prefs, timezone } = await loadNotifyPrefs(userId);
    if (!prefs[payload.kind] || inQuietHours(prefs, new Date(), timezone)) return 0;
  }
  const subs = await prisma.pushSubscription.findMany({ where: { userId } });
  let delivered = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ url: "/today", ...payload }),
          { TTL: 60 * 60 * 12, urgency: "normal" }
        );
        delivered++;
        await prisma.pushSubscription.update({ where: { id: s.id }, data: { lastUsedAt: new Date() } });
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
      }
    })
  );
  return delivered;
}

export async function hasPush(userId: string): Promise<boolean> {
  if (!isPushConfigured()) return false;
  return (await prisma.pushSubscription.count({ where: { userId } })) > 0;
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const plain = (html: string | null) => (html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

export function announcementPush(course: string, title: string, message: string | null): PushPayload {
  return { title: course, body: clip(`${title}: ${plain(message)}`, 180), url: "/inbox", tag: `ann-${title}`, kind: "announcements" };
}
