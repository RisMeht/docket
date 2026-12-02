/*
 * Friend chat (server side). Students can message friends only.
 *
 * Messages live in one small table, created on demand like RewardBoard, so
 * there's no migration. Blocks, mutes and reports are SiteFlag rows:
 * - `dmblock:<blocker>:<blocked>`: the blocked person can't message or
 *   friend-request the blocker, and the friendship ends;
 * - `dmmute:<userId>`: set by Docket from a report, stops someone sending;
 * - `dmreport:<id>`: a report, with a copy of the conversation around it,
 *   which is the only time Docket staff see messages.
 * Every message goes through chat-filter.ts first.
 */
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { hasPush, sendPush } from "@/lib/push";
import { displayName } from "@/lib/rewards/league-rules";
import { pairKey } from "@/lib/friends-rules";
import { checkMessage, type ReportReason } from "@/lib/chat-filter";

const SQL = [
  `CREATE TABLE IF NOT EXISTS "FriendMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pair" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TEXT NOT NULL,
    "readAt" TEXT,
    "removed" INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS "FriendMessage_pair_idx" ON "FriendMessage"("pair", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "FriendMessage_to_idx" ON "FriendMessage"("toId", "readAt")`,
];
let ready = false;
async function ensure() {
  if (ready) return;
  for (const s of SQL) await prisma.$executeRawUnsafe(s);
  ready = true;
}
const sqlite = () => (process.env.DATABASE_URL ?? "").startsWith("file:");
const ph = (n: number) => (sqlite() ? "?" : `$${n}`);

type Row = { id: string; pair: string; fromId: string; toId: string; body: string; createdAt: string; readAt: string | null; removed: number | bigint };
export type ChatMessage = { id: string; mine: boolean; body: string; at: string; read: boolean; removed: boolean };
const toMsg = (r: Row, me: string): ChatMessage => ({ id: r.id, mine: r.fromId === me, body: Number(r.removed) ? "" : r.body, at: r.createdAt, read: !!r.readAt, removed: !!Number(r.removed) });

/* ------------------------------------------------------ blocks and mutes */

const blockKey = (by: string, who: string) => `dmblock:${by}:${who}`;
export async function blocked(a: string, b: string): Promise<"you" | "them" | null> {
  const rows = await prisma.siteFlag.findMany({ where: { key: { in: [blockKey(a, b), blockKey(b, a)] } }, select: { key: true } }).catch(() => []);
  if (rows.some((r) => r.key === blockKey(a, b))) return "you";
  if (rows.some((r) => r.key === blockKey(b, a))) return "them";
  return null;
}
export async function blockedBy(userId: string): Promise<{ userId: string; name: string }[]> {
  const rows = await prisma.siteFlag.findMany({ where: { key: { startsWith: `dmblock:${userId}:` } }, select: { key: true } }).catch(() => []);
  const ids = rows.map((r) => r.key.split(":")[2]);
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  return users.map((u) => ({ userId: u.id, name: displayName(u.name) }));
}
export async function block(me: string, them: string): Promise<void> {
  if (me === them) return;
  const key = blockKey(me, them);
  await prisma.siteFlag.upsert({ where: { key }, create: { key, value: new Date().toISOString() }, update: { value: new Date().toISOString() } });
  await prisma.siteFlag.deleteMany({ where: { key: pairKey(me, them) } });
}
export async function unblock(me: string, them: string): Promise<void> {
  await prisma.siteFlag.deleteMany({ where: { key: blockKey(me, them) } });
}

export type Mute = { until: string | null; reason: string; at: string };
const muteKey = (id: string) => `dmmute:${id}`;
export async function muteOf(userId: string): Promise<Mute | null> {
  const row = await prisma.siteFlag.findUnique({ where: { key: muteKey(userId) } }).catch(() => null);
  if (!row) return null;
  try {
    const m = JSON.parse(row.value) as Mute;
    return m.until && m.until < new Date().toISOString() ? null : m;
  } catch {
    return null;
  }
}
export async function setMute(userId: string, days: number | null, reason: string): Promise<void> {
  const key = muteKey(userId);
  if (days === 0) {
    await prisma.siteFlag.deleteMany({ where: { key } });
    return;
  }
  const value = JSON.stringify({ until: days ? new Date(Date.now() + days * 86_400_000).toISOString() : null, reason, at: new Date().toISOString() } satisfies Mute);
  await prisma.siteFlag.upsert({ where: { key }, create: { key, value }, update: { value } });
}

/* -------------------------------------------------------------- reading */

async function areFriends(a: string, b: string) {
  const row = await prisma.siteFlag.findUnique({ where: { key: pairKey(a, b) } }).catch(() => null);
  try {
    return !!row && (JSON.parse(row.value) as { status?: string }).status === "friends";
  } catch {
    return false;
  }
}

export async function unreadCount(me: string): Promise<number> {
  await ensure();
  const r = await prisma.$queryRawUnsafe<{ n: number | bigint }[]>(`SELECT COUNT(*) AS "n" FROM "FriendMessage" WHERE "toId" = ${ph(1)} AND "readAt" IS NULL AND "removed" = 0`, me);
  return Number(r[0]?.n ?? 0);
}

export type Thread = { userId: string; last: ChatMessage; unread: number };
/** Your latest conversations, newest first (friends only). */
export async function threads(me: string, friendIds: string[]): Promise<Thread[]> {
  await ensure();
  if (!friendIds.length) return [];
  const rows = await prisma.$queryRawUnsafe<Row[]>(`SELECT * FROM "FriendMessage" WHERE ("fromId" = ${ph(1)} OR "toId" = ${ph(2)}) ORDER BY "createdAt" DESC LIMIT 400`, me, me);
  const friends = new Set(friendIds);
  const out = new Map<string, Thread>();
  for (const r of rows) {
    const other = r.fromId === me ? r.toId : r.fromId;
    if (!friends.has(other)) continue;
    const t = out.get(other) ?? { userId: other, last: toMsg(r, me), unread: 0 };
    if (r.toId === me && !r.readAt && !Number(r.removed)) t.unread++;
    out.set(other, t);
  }
  return [...out.values()];
}

/** The conversation with a friend (latest 120), marking theirs read. */
export async function conversation(me: string, them: string): Promise<{ messages: ChatMessage[]; canSend: boolean; why: string | null; name: string } | null> {
  await ensure();
  const u = await prisma.user.findUnique({ where: { id: them }, select: { name: true, isActive: true } });
  if (!u?.isActive) return null;
  const [friends, block, mute] = await Promise.all([areFriends(me, them), blocked(me, them), muteOf(me)]);
  const pair = pairKey(me, them);
  const rows = await prisma.$queryRawUnsafe<Row[]>(`SELECT * FROM "FriendMessage" WHERE "pair" = ${ph(1)} ORDER BY "createdAt" DESC LIMIT 120`, pair);
  if (!friends && !rows.length) return null;
  if (rows.some((r) => r.toId === me && !r.readAt)) await prisma.$executeRawUnsafe(`UPDATE "FriendMessage" SET "readAt" = ${ph(1)} WHERE "pair" = ${ph(2)} AND "toId" = ${ph(3)} AND "readAt" IS NULL`, new Date().toISOString(), pair, me);
  const why = block === "you" ? "You blocked them" : block === "them" || !friends ? "You can only message friends" : mute ? "Docket paused your messages after a report" : null;
  return { messages: rows.reverse().map((r) => toMsg(r, me)), canSend: !why, why, name: displayName(u.name) };
}

/* -------------------------------------------------------------- sending */

export async function send(me: string, them: string, raw: string): Promise<{ problem: string | null; message?: ChatMessage; masked?: boolean }> {
  await ensure();
  if (me === them) return { problem: "That's you" };
  const [friends, block, mute] = await Promise.all([areFriends(me, them), blocked(me, them), muteOf(me)]);
  if (block === "you") return { problem: "Unblock them to send a message" };
  if (block === "them" || !friends) return { problem: "You can only message friends" };
  if (mute) return { problem: mute.until ? `Docket paused your messages until ${new Date(mute.until).toLocaleDateString("en-US", { month: "short", day: "numeric" })} after a report` : "Docket paused your messages after a report" };
  const f = checkMessage(raw);
  if (!f.ok) return { problem: f.reason };
  const pair = pairKey(me, them);
  const id = randomUUID();
  const at = new Date().toISOString();
  // Only the first unread message pings them, so a burst isn't ten pings.
  const waiting = await prisma.$queryRawUnsafe<{ n: number | bigint }[]>(`SELECT COUNT(*) AS "n" FROM "FriendMessage" WHERE "pair" = ${ph(1)} AND "toId" = ${ph(2)} AND "readAt" IS NULL`, pair, them);
  await prisma.$executeRawUnsafe(`INSERT INTO "FriendMessage" ("id", "pair", "fromId", "toId", "body", "createdAt") VALUES (${ph(1)}, ${ph(2)}, ${ph(3)}, ${ph(4)}, ${ph(5)}, ${ph(6)})`, id, pair, me, them, f.text, at);
  if (!Number(waiting[0]?.n ?? 0)) {
    const name = displayName((await prisma.user.findUnique({ where: { id: me }, select: { name: true } }))?.name ?? null);
    const preview = f.text.length > 80 ? `${f.text.slice(0, 79)}…` : f.text;
    await prisma.adminNotification.create({ data: { userId: them, batchId: `dm:${pair}:${id}`, title: `${name} sent you a message`, body: preview } }).catch(() => {});
    if (await hasPush(them).catch(() => false)) await sendPush(them, { title: name, body: preview, url: `/rewards?tab=invite&chat=${me}`, tag: `dm-${pair}` }).catch(() => {});
  }
  return { problem: null, message: { id, mine: true, body: f.text, at, read: false, removed: false }, masked: f.masked };
}

/* -------------------------------------------------------------- reports */

export type Report = {
  id: string;
  by: string;
  about: string;
  reason: ReportReason;
  note: string;
  at: string;
  status: "open" | "dismissed" | "actioned";
  /** The conversation when it was reported, oldest first. */
  context: { id: string; from: string; body: string; at: string }[];
  action?: string;
  closedAt?: string;
};
const reportKey = (id: string) => `dmreport:${id}`;

export async function report(me: string, them: string, reason: ReportReason, note: string, alsoBlock: boolean): Promise<void> {
  await ensure();
  const rows = await prisma.$queryRawUnsafe<Row[]>(`SELECT * FROM "FriendMessage" WHERE "pair" = ${ph(1)} ORDER BY "createdAt" DESC LIMIT 40`, pairKey(me, them));
  const id = randomUUID();
  const r: Report = { id, by: me, about: them, reason, note: note.slice(0, 500), at: new Date().toISOString(), status: "open", context: rows.reverse().map((x) => ({ id: x.id, from: x.fromId, body: x.body, at: x.createdAt })) };
  await prisma.siteFlag.create({ data: { key: reportKey(id), value: JSON.stringify(r) } });
  if (alsoBlock) await block(me, them);
}

export async function reports(): Promise<Report[]> {
  const rows = await prisma.siteFlag.findMany({ where: { key: { startsWith: "dmreport:" } } });
  return rows
    .map((r) => {
      try {
        return JSON.parse(r.value) as Report;
      } catch {
        return null;
      }
    })
    .filter((r): r is Report => !!r)
    .sort((a, b) => (a.status === "open" ? 0 : 1) - (b.status === "open" ? 0 : 1) || b.at.localeCompare(a.at));
}
export const openReports = () => prisma.siteFlag.count({ where: { key: { startsWith: "dmreport:" }, value: { contains: `"status":"open"` } } }).catch(() => 0);

export async function closeReport(id: string, status: "dismissed" | "actioned", action: string): Promise<Report | null> {
  const row = await prisma.siteFlag.findUnique({ where: { key: reportKey(id) } });
  if (!row) return null;
  const r = { ...(JSON.parse(row.value) as Report), status, action, closedAt: new Date().toISOString() };
  await prisma.siteFlag.update({ where: { key: reportKey(id) }, data: { value: JSON.stringify(r) } });
  return r;
}
export async function removeMessages(ids: string[]): Promise<void> {
  await ensure();
  for (const id of ids.slice(0, 100)) await prisma.$executeRawUnsafe(`UPDATE "FriendMessage" SET "removed" = 1 WHERE "id" = ${ph(1)}`, id);
}
