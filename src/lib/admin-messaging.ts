import { prisma } from "@/lib/prisma";
import { ADMIN_EMAIL } from "@/lib/admin";
import { audience, SEGMENTS } from "@/lib/email-audience";
import { sendPush, hasPush } from "@/lib/push";

/** Who a broadcast is for: a segment id, or "users:<id>,<id>". */
export async function audienceIds(spec: string): Promise<Set<string>> {
  if (spec.startsWith("users:")) return new Set(spec.slice(6).split(",").filter(Boolean));
  const seg = (SEGMENTS as readonly string[]).includes(spec) ? (spec as (typeof SEGMENTS)[number]) : "all";
  const list = await audience(seg === "users" ? "all" : seg);
  return new Set(list.map((u) => u.id));
}

const cache = new Map<string, { at: number; ids: Set<string> }>();
/** Same, cached for a minute (it's checked on every page load). */
export async function inAudience(spec: string, userId: string): Promise<boolean> {
  if (spec.startsWith("users:")) return spec.slice(6).split(",").includes(userId);
  if (spec === "all") return true;
  const hit = cache.get(spec);
  if (hit && Date.now() - hit.at < 60_000) return hit.ids.has(userId);
  const ids = await audienceIds(spec);
  cache.set(spec, { at: Date.now(), ids });
  return ids.has(userId);
}

/** Sends a direct message from the admin to each student, with a bell
 * entry so they notice, and a push if asked. */
export async function sendDirectMessage(userIds: string[], body: string, push: boolean) {
  let pushed = 0;
  for (const userId of userIds) {
    const msg = await prisma.adminMessage.create({ data: { userId, body, fromAdmin: true } });
    await prisma.adminNotification.create({ data: { userId, batchId: `dm:${msg.id}`, title: "Message from Docket", body: body.slice(0, 280) } });
    if (push && (await hasPush(userId))) pushed += (await sendPush(userId, { title: "Message from Docket", body: body.slice(0, 160), url: "/today?messages=1", tag: "dm" })) ? 1 : 0;
  }
  return { sent: userIds.length, pushed };
}

export async function adminUserId(): Promise<string | null> {
  const admin = await prisma.user.findFirst({ where: { email: ADMIN_EMAIL }, select: { id: true } });
  return admin?.id ?? null;
}
