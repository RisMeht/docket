import { randomBytes, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";

/*
 * The private calendar feed: `/api/calendar-feed/<userId>.<key>`. The key
 * is random and lives in the account's settings JSON (User.workspaceEmoji)
 * as `calendarFeedKey`, so turning it off or rotating it just clears or
 * replaces that value. Anyone with the link can read due dates, nothing else.
 */

function readJson(raw: string | null | undefined): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function getFeedToken(userId: string): Promise<string | null> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  const key = readJson(u?.workspaceEmoji).calendarFeedKey;
  return typeof key === "string" && key ? `${userId}.${key}` : null;
}

export async function setFeedKey(userId: string, enabled: boolean): Promise<string | null> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
  const raw = readJson(u?.workspaceEmoji);
  const key = enabled ? randomBytes(24).toString("base64url") : null;
  if (key) raw.calendarFeedKey = key;
  else delete raw.calendarFeedKey;
  await prisma.user.update({ where: { id: userId }, data: { workspaceEmoji: Object.keys(raw).length ? JSON.stringify(raw) : null } });
  return key ? `${userId}.${key}` : null;
}

/** The user id a token belongs to, or null when it's wrong or switched off. */
export async function userForFeedToken(token: string): Promise<string | null> {
  const dot = token.indexOf(".");
  if (dot < 1) return null;
  const userId = token.slice(0, dot);
  const given = token.slice(dot + 1);
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true, isActive: true } });
  const key = readJson(u?.workspaceEmoji).calendarFeedKey;
  if (!u?.isActive || typeof key !== "string" || !key) return null;
  const a = Buffer.from(key);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b) ? userId : null;
}
