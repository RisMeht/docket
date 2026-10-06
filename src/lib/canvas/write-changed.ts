import { prisma } from "@/lib/prisma";

/**
 * Sync used to upsert every row one at a time (two database round trips
 * per assignment, per sync, per user). That kept Neon awake for minutes on
 * every run and rewrote thousands of unchanged rows, which also bloats
 * Neon's restore history. This compares what Canvas sent with what's stored
 * and only writes rows that are new or actually changed, in batches.
 */

type Value = unknown;

function same(a: Value, b: Value): boolean {
  if (a instanceof Date || b instanceof Date) {
    const x = a instanceof Date ? a.getTime() : a == null ? null : new Date(a as string).getTime();
    const y = b instanceof Date ? b.getTime() : b == null ? null : new Date(b as string).getTime();
    return x === y;
  }
  if (a == null && b == null) return true;
  return a === b;
}

/** True when any field in `next` differs from `stored`. */
export function changed(stored: Record<string, Value>, next: Record<string, Value>): boolean {
  for (const k of Object.keys(next)) {
    if (!same(stored[k], next[k])) return true;
  }
  return false;
}

const BATCH = 50;

/** Runs prisma operations in transactions of BATCH, so a sync with 40
 * changed rows is one round trip instead of 40. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function runBatched(ops: any[]) {
  for (let i = 0; i < ops.length; i += BATCH) {
    await prisma.$transaction(ops.slice(i, i + BATCH));
  }
}

export interface Plan<Row> {
  /** Rows that don't exist yet. */
  creates: Row[];
  /** [stored row id, fields to write] for rows that changed. */
  updates: [string, Partial<Row>][];
}

/**
 * Splits incoming rows into creates and updates against what's stored.
 * `keyOf` must give the same key for a stored row and its incoming twin.
 */
export function planWrites<Stored extends { id: string }, Row extends Record<string, Value>>(
  stored: Stored[],
  incoming: Row[],
  keyOf: (r: Stored | Row) => string,
  /** Fields compared and written on update (defaults to every incoming field). */
  updateFields?: (r: Row) => Partial<Row>
): Plan<Row> {
  const byKey = new Map(stored.map((s) => [keyOf(s), s]));
  const creates: Row[] = [];
  const updates: [string, Partial<Row>][] = [];
  const seen = new Set<string>();
  for (const row of incoming) {
    const key = keyOf(row);
    if (seen.has(key)) continue;
    seen.add(key);
    const prev = byKey.get(key);
    const fields = updateFields ? updateFields(row) : row;
    if (!prev) creates.push(row);
    else if (changed(prev as unknown as Record<string, Value>, fields as Record<string, Value>)) updates.push([prev.id, fields]);
  }
  return { creates, updates };
}

/** The row minus its identity columns, for comparing and updating. */
export function without<T extends object, K extends keyof T>(row: T, ...keys: K[]): Omit<T, K> {
  const out = { ...row };
  for (const k of keys) delete out[k];
  return out;
}
