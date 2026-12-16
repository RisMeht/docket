import { DateTime } from "luxon";
import { googleTasksAllowed } from "@/lib/google-tasks-flag";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { refreshGoogleAccessToken, type GoogleCalendarTokens } from "@/lib/google-calendar";

/**
 * Google Tasks import (2026-12-15). Read-only, one way: each Google list the
 * student keeps on becomes a Docket list, and its tasks follow Google
 * (new, renamed, re-dated, completed or deleted there). Nothing is written
 * back to Google.
 *
 * Stored in two runtime tables (created on demand like RewardBoard), so no
 * Prisma migration: the link (tokens, which lists are on) and a map from
 * Google task ids to Docket task ids.
 */

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const API = "https://tasks.googleapis.com/tasks/v1";
const SCOPE = "openid email https://www.googleapis.com/auth/tasks.readonly";
/** Syncs on a visit at most this often; "Sync now" skips the wait. */
export const GOOGLE_TASKS_EVERY_MS = 10 * 60_000;

export function isGoogleTasksConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

/** Uses the Google Calendar callback (no new redirect URI to register); the
 * "tasks." state prefix sends it here. */
export const TASKS_STATE_PREFIX = "tasks.";

export function buildGoogleTasksAuthUrl(redirectUri: string, state: string): string {
  const url = new URL(AUTH_URL);
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPE);
  url.searchParams.set("state", state);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  return url.toString();
}

const sqlite = () => (process.env.DATABASE_URL ?? "").startsWith("file:");
const ph = (n: number) => (sqlite() ? "?" : `$${n}`);

const SQL = [
  `CREATE TABLE IF NOT EXISTS "GoogleTasksLink" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "googleEmail" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT NOT NULL,
    "expiresAt" TEXT NOT NULL,
    "lists" TEXT NOT NULL DEFAULT '{}',
    "lastSyncAt" TEXT,
    "error" TEXT,
    "createdAt" TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "GoogleTaskMap" (
    "userId" TEXT NOT NULL,
    "googleTaskId" TEXT NOT NULL,
    "googleListId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "updated" TEXT NOT NULL,
    PRIMARY KEY ("userId", "googleTaskId")
  )`,
];
let ready = false;
async function ensure() {
  if (ready) return;
  for (const s of SQL) await prisma.$executeRawUnsafe(s);
  ready = true;
}

/** Google list id → what Docket keeps for it. */
export type ListPrefs = Record<string, { title: string; on: boolean; docketListId?: string }>;
type LinkRow = { userId: string; googleEmail: string; accessToken: string; refreshToken: string; expiresAt: string; lists: string; lastSyncAt: string | null; error: string | null };

async function linkOf(userId: string): Promise<LinkRow | null> {
  await ensure();
  const r = await prisma.$queryRawUnsafe<LinkRow[]>(`SELECT * FROM "GoogleTasksLink" WHERE "userId" = ${ph(1)}`, userId);
  return r[0] ?? null;
}

function parseLists(raw: string | null | undefined): ListPrefs {
  try {
    const v = JSON.parse(raw ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as ListPrefs) : {};
  } catch {
    return {};
  }
}

export async function saveGoogleTasksLink(userId: string, tokens: GoogleCalendarTokens) {
  await ensure();
  const now = new Date().toISOString();
  const existing = await linkOf(userId);
  if (existing) {
    await prisma.$executeRawUnsafe(
      `UPDATE "GoogleTasksLink" SET "googleEmail" = ${ph(1)}, "accessToken" = ${ph(2)}, "refreshToken" = ${ph(3)}, "expiresAt" = ${ph(4)}, "error" = NULL WHERE "userId" = ${ph(5)}`,
      tokens.email, encryptSecret(tokens.accessToken), encryptSecret(tokens.refreshToken), tokens.expiresAt.toISOString(), userId
    );
    return;
  }
  await prisma.$executeRawUnsafe(
    `INSERT INTO "GoogleTasksLink" ("userId", "googleEmail", "accessToken", "refreshToken", "expiresAt", "lists", "createdAt") VALUES (${ph(1)}, ${ph(2)}, ${ph(3)}, ${ph(4)}, ${ph(5)}, '{}', ${ph(6)})`,
    userId, tokens.email, encryptSecret(tokens.accessToken), encryptSecret(tokens.refreshToken), tokens.expiresAt.toISOString(), now
  );
}

async function accessTokenFor(link: LinkRow): Promise<string> {
  if (new Date(link.expiresAt).getTime() - Date.now() >= 60_000) return decryptSecret(link.accessToken);
  const fresh = await refreshGoogleAccessToken(decryptSecret(link.refreshToken));
  await prisma.$executeRawUnsafe(
    `UPDATE "GoogleTasksLink" SET "accessToken" = ${ph(1)}, "expiresAt" = ${ph(2)} WHERE "userId" = ${ph(3)}`,
    encryptSecret(fresh.accessToken), fresh.expiresAt.toISOString(), link.userId
  );
  return fresh.accessToken;
}

async function google<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (res.status === 401 || res.status === 403) throw new GoogleTasksAccessError();
  if (!res.ok) throw new Error(`Google Tasks answered ${res.status}`);
  return (await res.json()) as T;
}

export class GoogleTasksAccessError extends Error {
  constructor() {
    super("Google stopped letting Docket read your tasks. Connect again to keep them in sync.");
  }
}

type GList = { id: string; title: string };
type GTask = { id: string; title?: string; notes?: string; status?: "needsAction" | "completed"; due?: string; completed?: string; deleted?: boolean; hidden?: boolean; updated: string };

async function allLists(token: string): Promise<GList[]> {
  const out: GList[] = [];
  let page: string | undefined;
  do {
    const r = await google<{ items?: GList[]; nextPageToken?: string }>(token, `/users/@me/lists?maxResults=100${page ? `&pageToken=${encodeURIComponent(page)}` : ""}`);
    out.push(...(r.items ?? []));
    page = r.nextPageToken;
  } while (page);
  return out;
}

async function tasksOf(token: string, listId: string, updatedMin?: string): Promise<GTask[]> {
  const out: GTask[] = [];
  let page: string | undefined;
  do {
    const q = new URLSearchParams({ maxResults: "100", showCompleted: "true", showHidden: "true", showDeleted: updatedMin ? "true" : "false" });
    if (updatedMin) q.set("updatedMin", updatedMin);
    if (page) q.set("pageToken", page);
    const r = await google<{ items?: GTask[]; nextPageToken?: string }>(token, `/lists/${encodeURIComponent(listId)}/tasks?${q}`);
    out.push(...(r.items ?? []));
    page = r.nextPageToken;
  } while (page);
  return out;
}

/** Google's due is a date (sent as midnight UTC); Docket keeps date-only
 * work at 11:59 PM in the student's time zone, like typing "Friday". */
export function googleDue(due: string | undefined, timezone: string): Date | null {
  if (!due) return null;
  const day = DateTime.fromISO(due.slice(0, 10), { zone: timezone });
  if (!day.isValid) return null;
  return day.set({ hour: 23, minute: 59, second: 0, millisecond: 0 }).toJSDate();
}

export type GoogleTasksStatus = {
  configured: boolean;
  connected: boolean;
  email?: string;
  lists?: { id: string; title: string; on: boolean }[];
  lastSyncAt?: string | null;
  error?: string | null;
};

export async function googleTasksStatus(userId: string): Promise<GoogleTasksStatus> {
  const configured = isGoogleTasksConfigured();
  const link = await linkOf(userId);
  if (!link) return { configured, connected: false };
  const lists = parseLists(link.lists);
  return {
    configured,
    connected: true,
    email: link.googleEmail,
    lists: Object.entries(lists).map(([id, l]) => ({ id, title: l.title, on: l.on })),
    lastSyncAt: link.lastSyncAt,
    error: link.error,
  };
}

export async function setGoogleListOn(userId: string, googleListId: string, on: boolean) {
  const link = await linkOf(userId);
  if (!link) return;
  const lists = parseLists(link.lists);
  if (!lists[googleListId]) return;
  lists[googleListId].on = on;
  await prisma.$executeRawUnsafe(`UPDATE "GoogleTasksLink" SET "lists" = ${ph(1)} WHERE "userId" = ${ph(2)}`, JSON.stringify(lists), userId);
}

type MapRow = { googleTaskId: string; googleListId: string; taskId: string; updated: string };

/**
 * Brings Docket up to date with Google. New lists are on by default. A list
 * turned off stops syncing; what came in already stays. Returns how many
 * Docket tasks changed. `force` re-reads everything (Sync now after a
 * list is turned back on).
 */
export async function syncGoogleTasks(userId: string, timezone: string, opts: { force?: boolean; ifOlderThanMs?: number } = {}) {
  const link = await linkOf(userId);
  if (!link) return { changed: 0, skipped: true };
  if (opts.ifOlderThanMs && link.lastSyncAt && Date.now() - new Date(link.lastSyncAt).getTime() < opts.ifOlderThanMs) return { changed: 0, skipped: true };
  const startedAt = new Date().toISOString();
  try {
    const token = await accessTokenFor(link);
    const prefs = parseLists(link.lists);
    const gLists = await allLists(token);
    for (const l of gLists) {
      const known = prefs[l.id];
      prefs[l.id] = { title: l.title, on: known ? known.on : true, docketListId: known?.docketListId };
    }
    for (const id of Object.keys(prefs)) if (!gLists.some((l) => l.id === id)) delete prefs[id];

    const maps = await prisma.$queryRawUnsafe<MapRow[]>(`SELECT "googleTaskId", "googleListId", "taskId", "updated" FROM "GoogleTaskMap" WHERE "userId" = ${ph(1)}`, userId);
    const byGoogle = new Map(maps.map((m) => [m.googleTaskId, m]));
    // Re-read in full the first time, on Sync now, and for a list that
    // has nothing mapped yet (just turned on); otherwise only what changed.
    const since = link.lastSyncAt && !opts.force ? new Date(new Date(link.lastSyncAt).getTime() - 60_000).toISOString() : undefined;
    let changed = 0;

    for (const l of gLists) {
      const pref = prefs[l.id];
      if (!pref.on) continue;
      // One Docket list per Google list, made the first time it syncs (or
      // again if the student deleted it).
      const docketList = pref.docketListId ? await prisma.list.findFirst({ where: { id: pref.docketListId, userId }, select: { id: true } }) : null;
      if (!docketList) {
        const made = await prisma.list.create({ data: { userId, name: l.title.slice(0, 80) || "Google Tasks" } });
        pref.docketListId = made.id;
      }
      const listId = pref.docketListId!;
      const fresh = !maps.some((m) => m.googleListId === l.id);
      const items = await tasksOf(token, l.id, fresh ? undefined : since);

      for (const g of items) {
        const mapped = byGoogle.get(g.id);
        const existing = mapped ? await prisma.task.findFirst({ where: { id: mapped.taskId, userId }, select: { id: true } }) : null;
        if (g.deleted) {
          if (existing) await prisma.task.delete({ where: { id: existing.id } });
          if (mapped) await prisma.$executeRawUnsafe(`DELETE FROM "GoogleTaskMap" WHERE "userId" = ${ph(1)} AND "googleTaskId" = ${ph(2)}`, userId, g.id);
          if (existing) changed++;
          continue;
        }
        const title = (g.title ?? "").trim();
        if (!title) continue;
        if (mapped && existing && mapped.updated >= g.updated) continue;
        const done = g.status === "completed";
        const data = {
          title: title.slice(0, 500),
          description: g.notes?.trim() ? g.notes.slice(0, 5000) : null,
          dueAt: googleDue(g.due, timezone),
          completed: done,
          completedAt: done ? (g.completed ? new Date(g.completed) : new Date()) : null,
        };
        let taskId: string;
        if (existing) {
          await prisma.task.update({ where: { id: existing.id }, data });
          taskId = existing.id;
        } else {
          // Already finished in Google before it was ever imported: leave it there.
          if (done && !mapped) continue;
          const made = await prisma.task.create({ data: { userId, listId, ...data } });
          taskId = made.id;
        }
        changed++;
        if (mapped) {
          await prisma.$executeRawUnsafe(
            `UPDATE "GoogleTaskMap" SET "taskId" = ${ph(1)}, "updated" = ${ph(2)}, "googleListId" = ${ph(3)} WHERE "userId" = ${ph(4)} AND "googleTaskId" = ${ph(5)}`,
            taskId, g.updated, l.id, userId, g.id
          );
        } else {
          await prisma.$executeRawUnsafe(
            `INSERT INTO "GoogleTaskMap" ("userId", "googleTaskId", "googleListId", "taskId", "updated") VALUES (${ph(1)}, ${ph(2)}, ${ph(3)}, ${ph(4)}, ${ph(5)})`,
            userId, g.id, l.id, taskId, g.updated
          );
        }
        byGoogle.set(g.id, { googleTaskId: g.id, googleListId: l.id, taskId, updated: g.updated });
      }
    }

    await prisma.$executeRawUnsafe(
      `UPDATE "GoogleTasksLink" SET "lists" = ${ph(1)}, "lastSyncAt" = ${ph(2)}, "error" = NULL WHERE "userId" = ${ph(3)}`,
      JSON.stringify(prefs), startedAt, userId
    );
    return { changed, skipped: false };
  } catch (err) {
    const message = err instanceof GoogleTasksAccessError ? err.message : "Couldn't reach Google Tasks. Docket will try again.";
    await prisma.$executeRawUnsafe(`UPDATE "GoogleTasksLink" SET "error" = ${ph(1)} WHERE "userId" = ${ph(2)}`, message, userId);
    throw err;
  }
}

/** Stops syncing and lets Google forget Docket. Imported tasks stay unless
 * `removeTasks`; their Docket lists stay either way (now ordinary lists). */
export async function disconnectGoogleTasks(userId: string, removeTasks = false) {
  const link = await linkOf(userId);
  if (!link) return;
  try {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(decryptSecret(link.refreshToken))}`, { method: "POST" });
  } catch { /* Revoking is a courtesy; the link is removed either way. */ }
  if (removeTasks) {
    const maps = await prisma.$queryRawUnsafe<{ taskId: string }[]>(`SELECT "taskId" FROM "GoogleTaskMap" WHERE "userId" = ${ph(1)}`, userId);
    if (maps.length) await prisma.task.deleteMany({ where: { userId, id: { in: maps.map((m) => m.taskId) } } });
  }
  await prisma.$executeRawUnsafe(`DELETE FROM "GoogleTaskMap" WHERE "userId" = ${ph(1)}`, userId);
  await prisma.$executeRawUnsafe(`DELETE FROM "GoogleTasksLink" WHERE "userId" = ${ph(1)}`, userId);
}

/** The daily cron: everyone connected, a few at a time, so students who
 * connected on another device stay in sync too. */
export async function syncAllGoogleTasks() {
  await ensure();
  const links = await prisma.$queryRawUnsafe<{ userId: string }[]>(`SELECT "userId" FROM "GoogleTasksLink"`);
  let ok = 0;
  for (let i = 0; i < links.length; i += 6) {
    const batch = links.slice(i, i + 6);
    const found = await prisma.user.findMany({ where: { id: { in: batch.map((l) => l.userId) } }, select: { id: true, timezone: true, email: true, notificationEmail: true } });
    // Only accounts the google-tasks flag lets in (until Google verifies the app).
    const users = (await Promise.all(found.map(async (u) => ((await googleTasksAllowed(u)) ? u : null)))).filter((u) => u !== null);
    const done = await Promise.allSettled(users.map((u) => syncGoogleTasks(u.id, u.timezone, { ifOlderThanMs: GOOGLE_TASKS_EVERY_MS })));
    ok += done.filter((d) => d.status === "fulfilled").length;
  }
  return { total: links.length, ok };
}
