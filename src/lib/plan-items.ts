import { prisma } from "@/lib/prisma";

/**
 * The student's own planning on top of Canvas work: how long an assignment
 * will take, and which day they mean to work on it (tonight's plan,
 * tomorrow's plan). Kept in its own table, created on first use like
 * RewardState, so nothing about Canvas's own data changes. Tasks keep their
 * estimate on the Task row; only their planned day lives here.
 */
const DDL = `CREATE TABLE IF NOT EXISTS "PlanItem" (
  "userId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "itemId" TEXT NOT NULL,
  "estimateMinutes" INTEGER,
  "plannedFor" TEXT,
  "position" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TEXT NOT NULL,
  PRIMARY KEY ("userId", "kind", "itemId")
)`;

const sqlite = () => (process.env.DATABASE_URL ?? "").startsWith("file:");
const ph = (n: number) => (sqlite() ? "?" : `$${n}`);

let ready: Promise<void> | null = null;
function ensure() {
  ready ??= prisma
    .$executeRawUnsafe(DDL)
    .then(() => undefined)
    .catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}

export type Kind = "assignment" | "task";
type Row = { kind: Kind; itemId: string; estimateMinutes: number | bigint | null; plannedFor: string | null; position: number | bigint };

export interface PlanInfo {
  estimateMinutes: number | null;
  plannedFor: string | null;
  position: number;
}

/** Everything the student has planned or estimated, keyed "kind:id". */
export async function planMap(userId: string): Promise<Map<string, PlanInfo>> {
  await ensure();
  const rows = await prisma.$queryRawUnsafe<Row[]>(`SELECT "kind","itemId","estimateMinutes","plannedFor","position" FROM "PlanItem" WHERE "userId" = ${ph(1)}`, userId);
  return new Map(rows.map((r) => [`${r.kind}:${r.itemId}`, { estimateMinutes: r.estimateMinutes == null ? null : Number(r.estimateMinutes), plannedFor: r.plannedFor, position: Number(r.position) }]));
}

async function upsert(userId: string, kind: Kind, itemId: string, patch: Partial<PlanInfo>) {
  await ensure();
  const cur = (await planMap(userId)).get(`${kind}:${itemId}`) ?? { estimateMinutes: null, plannedFor: null, position: 0 };
  const next = { ...cur, ...patch };
  const now = new Date().toISOString();
  if (next.estimateMinutes == null && next.plannedFor == null) {
    await prisma.$executeRawUnsafe(`DELETE FROM "PlanItem" WHERE "userId" = ${ph(1)} AND "kind" = ${ph(2)} AND "itemId" = ${ph(3)}`, userId, kind, itemId);
    return;
  }
  await prisma.$executeRawUnsafe(
    `INSERT INTO "PlanItem" ("userId","kind","itemId","estimateMinutes","plannedFor","position","updatedAt") VALUES (${ph(1)},${ph(2)},${ph(3)},${ph(4)},${ph(5)},${ph(6)},${ph(7)})
     ON CONFLICT ("userId","kind","itemId") DO UPDATE SET "estimateMinutes" = ${ph(8)}, "plannedFor" = ${ph(9)}, "position" = ${ph(10)}, "updatedAt" = ${ph(11)}`,
    userId, kind, itemId, next.estimateMinutes, next.plannedFor, next.position, now,
    next.estimateMinutes, next.plannedFor, next.position, now
  );
}

export function setItemPlan(userId: string, kind: Kind, itemId: string, patch: { estimateMinutes?: number | null; plannedFor?: string | null }) {
  const clean: Partial<PlanInfo> = {};
  if (patch.estimateMinutes !== undefined) clean.estimateMinutes = patch.estimateMinutes;
  if (patch.plannedFor !== undefined) {
    clean.plannedFor = patch.plannedFor;
    clean.position = 999;
  }
  return upsert(userId, kind, itemId, clean);
}

/** Replaces a day's plan with these items, in this order. */
export async function setDayPlan(userId: string, day: string, items: { kind: Kind; id: string }[]) {
  const map = await planMap(userId);
  const keep = new Set(items.map((i) => `${i.kind}:${i.id}`));
  for (const [key, info] of map) {
    if (info.plannedFor === day && !keep.has(key)) {
      const [kind, id] = key.split(":") as [Kind, string];
      await upsert(userId, kind, id, { plannedFor: null, position: 0 });
    }
  }
  for (const [i, it] of items.entries()) await upsert(userId, it.kind, it.id, { plannedFor: day, position: i });
}

export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
