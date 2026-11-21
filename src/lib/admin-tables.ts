import { prisma } from "@/lib/prisma";

/*
 * Tables for the admin command center, created on demand (Rishaan approved
 * auto-creating them, Oct 7). Additive and idempotent: CREATE ... IF NOT
 * EXISTS only, nothing existing is touched. Same idea as docket-events.ts.
 * Keep in step with the models at the end of prisma/schema.prisma.
 */

type Col = [name: string, type: "text" | "bool" | "int" | "date", opts?: { null?: boolean; def?: string }];
type Table = { name: string; cols: Col[]; pk: string; userFk?: boolean; unique?: string[][]; index?: string[][] };

const TABLES: Table[] = [
  { name: "PageView", pk: "id", userFk: true, cols: [["id", "text"], ["userId", "text"], ["path", "text"], ["device", "text", { null: true }], ["at", "date", { def: "now" }]], index: [["userId", "at"], ["at"]] },
  { name: "AdminMessage", pk: "id", userFk: true, cols: [["id", "text"], ["userId", "text"], ["fromAdmin", "bool", { def: "true" }], ["body", "text"], ["readAt", "date", { null: true }], ["createdAt", "date", { def: "now" }]], index: [["userId", "createdAt"]] },
  {
    name: "Broadcast",
    pk: "id",
    cols: [
      ["id", "text"], ["kind", "text"], ["title", "text"], ["body", "text", { def: "''" }], ["ctaLabel", "text", { null: true }], ["ctaUrl", "text", { null: true }],
      ["audience", "text", { def: "'all'" }], ["startsAt", "date", { def: "now" }], ["endsAt", "date", { null: true }], ["dismissible", "bool", { def: "true" }], ["active", "bool", { def: "true" }], ["createdAt", "date", { def: "now" }],
    ],
  },
  { name: "BroadcastView", pk: "id", userFk: true, cols: [["id", "text"], ["broadcastId", "text"], ["userId", "text"], ["seenAt", "date", { def: "now" }], ["dismissedAt", "date", { null: true }], ["clickedAt", "date", { null: true }]], unique: [["broadcastId", "userId"]], index: [["userId"]] },
  { name: "AdminUserNote", pk: "userId", userFk: true, cols: [["userId", "text"], ["note", "text", { def: "''" }], ["tags", "text", { def: "'[]'" }], ["updatedAt", "date"]] },
  { name: "AiUsage", pk: "id", userFk: true, cols: [["id", "text"], ["userId", "text"], ["day", "text"], ["requests", "int", { def: "0" }], ["tokensIn", "int", { def: "0" }], ["tokensOut", "int", { def: "0" }]], unique: [["userId", "day"]], index: [["day"]] },
  { name: "AdminAudit", pk: "id", cols: [["id", "text"], ["action", "text"], ["targetUserId", "text", { null: true }], ["detail", "text", { null: true }], ["at", "date", { def: "now" }]], index: [["at"]] },
  { name: "AppReview", pk: "id", userFk: true, cols: [["id", "text"], ["userId", "text"], ["broadcastId", "text", { null: true }], ["stars", "int"], ["comment", "text", { def: "''" }], ["createdAt", "date", { def: "now" }]], index: [["createdAt"], ["userId"]] },
  { name: "SiteFlag", pk: "key", cols: [["key", "text"], ["value", "text"], ["updatedAt", "date"]] },
];

function sqlFor(t: Table, pg: boolean): string[] {
  const type = (c: Col) => ({ text: "TEXT", bool: "BOOLEAN", int: "INTEGER", date: pg ? "TIMESTAMP(3)" : "DATETIME" })[c[1]];
  const def = (c: Col) => {
    const d = c[2]?.def;
    if (!d) return "";
    if (d === "now") return " DEFAULT CURRENT_TIMESTAMP";
    return ` DEFAULT ${d}`;
  };
  const cols = t.cols.map((c) => `"${c[0]}" ${type(c)}${c[2]?.null ? "" : " NOT NULL"}${def(c)}${!pg && c[0] === t.pk ? " PRIMARY KEY" : ""}`);
  if (pg) cols.push(`CONSTRAINT "${t.name}_pkey" PRIMARY KEY ("${t.pk}")`);
  if (!pg && t.userFk) cols.push(`CONSTRAINT "${t.name}_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE`);
  const out = [`CREATE TABLE IF NOT EXISTS "${t.name}" (\n  ${cols.join(",\n  ")}\n)`];
  for (const u of t.unique ?? []) out.push(`CREATE UNIQUE INDEX IF NOT EXISTS "${t.name}_${u.join("_")}_key" ON "${t.name}"(${u.map((x) => `"${x}"`).join(", ")})`);
  for (const i of t.index ?? []) out.push(`CREATE INDEX IF NOT EXISTS "${t.name}_${i.join("_")}_idx" ON "${t.name}"(${i.map((x) => `"${x}"`).join(", ")})`);
  if (pg && t.userFk)
    out.push(`DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '${t.name}_userId_fkey') THEN
      ALTER TABLE "${t.name}" ADD CONSTRAINT "${t.name}_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
  END $$`);
  return out;
}

export const ADMIN_TABLE_NAMES = TABLES.map((t) => t.name);

export async function ensureAdminTables(): Promise<void> {
  const pg = !(process.env.DATABASE_URL ?? "").startsWith("file:");
  for (const t of TABLES) for (const statement of sqlFor(t, pg)) await prisma.$executeRawUnsafe(statement);
}

let probe: { at: number; ok: boolean } | null = null;
let creating: Promise<boolean> | null = null;

/** Whether the admin tables exist; the first time they're missing this
 * creates them (once per server instance, retried after a minute). */
export async function adminTablesReady(): Promise<boolean> {
  if (probe && (probe.ok || Date.now() - probe.at < 60_000)) return probe.ok;
  if (creating) return creating;
  creating = (async () => {
    try {
      await Promise.all([prisma.siteFlag.findFirst({ select: { key: true } }), prisma.pageView.findFirst({ select: { id: true } }), prisma.aiUsage.findFirst({ select: { id: true } }), prisma.adminAudit.findFirst({ select: { id: true } })]);
      probe = { at: Date.now(), ok: true };
    } catch {
      try {
        await ensureAdminTables();
        probe = { at: Date.now(), ok: true };
      } catch (err) {
        console.error("admin tables", err);
        probe = { at: Date.now(), ok: false };
      }
    }
    creating = null;
    return probe.ok;
  })();
  return creating;
}

/* The review table came after the others, so existing databases won't have
 * it even when adminTablesReady() is true. Create just this one on demand. */
let reviewsProbe: { at: number; ok: boolean } | null = null;
export async function appReviewsReady(): Promise<boolean> {
  if (reviewsProbe && (reviewsProbe.ok || Date.now() - reviewsProbe.at < 60_000)) return reviewsProbe.ok;
  try {
    await prisma.appReview.findFirst({ select: { id: true } });
    reviewsProbe = { at: Date.now(), ok: true };
  } catch {
    try {
      const pg = !(process.env.DATABASE_URL ?? "").startsWith("file:");
      const table = TABLES.find((t) => t.name === "AppReview")!;
      for (const statement of sqlFor(table, pg)) await prisma.$executeRawUnsafe(statement);
      reviewsProbe = { at: Date.now(), ok: true };
    } catch (err) {
      console.error("review table", err);
      reviewsProbe = { at: Date.now(), ok: false };
    }
  }
  return reviewsProbe.ok;
}

/** Records an admin action for the audit log (best-effort). */
export async function audit(action: string, targetUserId?: string | null, detail?: string) {
  if (!(await adminTablesReady())) return;
  await prisma.adminAudit.create({ data: { action, targetUserId: targetUserId ?? null, detail: detail?.slice(0, 500) ?? null } }).catch(() => {});
}

/* Global switches. Missing flag = its default. */
export const FLAG_DEFAULTS = { ai_assistant: true, signups: true } as const;
export type FlagKey = keyof typeof FLAG_DEFAULTS;

let flagCache: { at: number; flags: Record<FlagKey, boolean> } | null = null;
export async function siteFlags(): Promise<Record<FlagKey, boolean>> {
  if (flagCache && Date.now() - flagCache.at < 30_000) return flagCache.flags;
  const flags: Record<FlagKey, boolean> = { ...FLAG_DEFAULTS };
  if (await adminTablesReady()) {
    // Only the flag rows: SiteFlag also holds friendships and other records.
    const rows = await prisma.siteFlag.findMany({ where: { key: { in: Object.keys(flags) } } }).catch(() => []);
    for (const r of rows) if (r.key in flags) flags[r.key as FlagKey] = r.value === "true";
  }
  flagCache = { at: Date.now(), flags };
  return flags;
}
export function clearFlagCache() {
  flagCache = null;
}
