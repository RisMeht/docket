import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseRule, type AudienceRule } from "@/lib/audience-rules";
import { plainText } from "@/lib/rich-text";
import { ADMIN_EMAIL } from "@/lib/admin";
import { audience, SEGMENTS } from "@/lib/email-audience";
import { sendPush, hasPush } from "@/lib/push";

const DAY = 86_400_000;

/** The Prisma filter for an attribute rule (see lib/audience-rules). */
export function ruleWhere(r: AudienceRule, now = Date.now()): Prisma.UserWhereInput {
  const and: Prisma.UserWhereInput[] = [{ isActive: true }];
  const ago = (d: number) => new Date(now - d * DAY);
  const act: Record<string, Prisma.UserWhereInput> = {
    active1: { lastActiveAt: { gte: ago(1) } },
    active7: { lastActiveAt: { gte: ago(7) } },
    active30: { lastActiveAt: { gte: ago(30) } },
    quiet7: { lastActiveAt: { lt: ago(7) } },
    quiet14: { lastActiveAt: { lt: ago(14) } },
    quiet30: { lastActiveAt: { lt: ago(30) } },
    never: { lastActiveAt: null },
  };
  if (act[r.activity]) and.push(act[r.activity]);
  if (r.joined === "7") and.push({ createdAt: { gte: ago(7) } });
  if (r.joined === "30") and.push({ createdAt: { gte: ago(30) } });
  if (r.joined === "older30") and.push({ createdAt: { lt: ago(30) } });
  if (r.canvas === "connected") and.push({ canvasConnection: { isNot: null } });
  if (r.canvas === "none") and.push({ canvasConnection: { is: null } });
  if (r.canvas === "broken")
    and.push({ canvasConnection: { connectionSource: { not: "extension" }, OR: [{ lastSyncStatus: "error" }, { lastSyncedAt: { lt: ago(3) } }, { lastSyncedAt: null }] } });
  if (r.method !== "any") and.push({ lastLoginMethod: r.method });
  if (r.push) and.push({ pushSubscriptions: { some: {} } });
  return { AND: and };
}

const cache = new Map<string, { at: number; ids: Set<string> }>();

/** Who a broadcast is for: a segment id, `users:<id>,<id>` or `rule:<json>`.
 * Cached for a minute per audience: the student check runs on every page
 * load and the admin's Sent list asks for every broadcast's reach. */
export async function audienceIds(spec: string): Promise<Set<string>> {
  if (spec.startsWith("users:")) return new Set(spec.slice(6).split(",").filter(Boolean));
  const hit = cache.get(spec);
  if (hit && Date.now() - hit.at < 60_000) return hit.ids;
  let ids: Set<string>;
  const rule = parseRule(spec);
  if (rule) ids = new Set((await prisma.user.findMany({ where: ruleWhere(rule), select: { id: true } })).map((u) => u.id));
  else {
    const seg = (SEGMENTS as readonly string[]).includes(spec) ? (spec as (typeof SEGMENTS)[number]) : "all";
    ids = new Set((await audience(seg === "users" ? "all" : seg)).map((u) => u.id));
  }
  if (cache.size > 200) cache.clear();
  cache.set(spec, { at: Date.now(), ids });
  return ids;
}

export async function inAudience(spec: string, userId: string): Promise<boolean> {
  if (spec.startsWith("users:")) return spec.slice(6).split(",").includes(userId);
  if (spec === "all") return true;
  return (await audienceIds(spec)).has(userId);
}

/** Sends a direct message from the admin to each student, with a bell
 * entry so they notice, and a push if asked. */
export async function sendDirectMessage(userIds: string[], body: string, push: boolean) {
  let pushed = 0;
  for (const userId of userIds) {
    const msg = await prisma.adminMessage.create({ data: { userId, body, fromAdmin: true } });
    await prisma.adminNotification.create({ data: { userId, batchId: `dm:${msg.id}`, title: "Message from Docket", body: plainText(body).slice(0, 280) } });
    if (push && (await hasPush(userId))) pushed += (await sendPush(userId, { title: "Message from Docket", body: plainText(body).slice(0, 160), url: "/today?messages=1", tag: "dm" })) ? 1 : 0;
  }
  return { sent: userIds.length, pushed };
}

export async function adminUserId(): Promise<string | null> {
  const admin = await prisma.user.findFirst({ where: { email: ADMIN_EMAIL }, select: { id: true } });
  return admin?.id ?? null;
}
