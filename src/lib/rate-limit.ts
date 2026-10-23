import { prisma } from "@/lib/prisma";

/**
 * Fixed-window rate limits kept in the database, so they hold across every
 * server instance (an in-memory counter resets on each cold start).
 *
 * The table is created on first use (additive, like RewardState), one row
 * per key and window. Old rows are cleared now and then.
 */

const DDL = `CREATE TABLE IF NOT EXISTS "RateLimit" (
  "key" TEXT NOT NULL,
  "window" BIGINT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("key", "window")
)`;

let ready: Promise<void> | null = null;
function ensure() {
  ready ??= prisma.$executeRawUnsafe(DDL).then(() => undefined).catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

const isPostgres = () => !(process.env.DATABASE_URL ?? "").startsWith("file:");

export type Limit = { ok: boolean; remaining: number; retryAfter: number };

/**
 * Counts one hit against `key` and says whether it's within `max` per
 * `windowSec`. Fails open (allows) if the database can't be reached, so a
 * hiccup never locks everyone out.
 */
export async function hit(key: string, max: number, windowSec: number): Promise<Limit> {
  const now = Math.floor(Date.now() / 1000);
  const window = Math.floor(now / windowSec) * windowSec;
  const retryAfter = window + windowSec - now;
  try {
    await ensure();
    const sql = isPostgres()
      ? `INSERT INTO "RateLimit" ("key","window","count") VALUES ($1,$2,1) ON CONFLICT ("key","window") DO UPDATE SET "count" = "RateLimit"."count" + 1 RETURNING "count"`
      : `INSERT INTO "RateLimit" ("key","window","count") VALUES (?,?,1) ON CONFLICT ("key","window") DO UPDATE SET "count" = "count" + 1 RETURNING "count"`;
    const rows = await prisma.$queryRawUnsafe<{ count: number | bigint }[]>(sql, key, window);
    const count = Number(rows[0]?.count ?? 1);
    // Tidy up about once in 200 hits.
    if (Math.random() < 0.005) {
      const cutoff = now - 2 * 86400;
      void prisma.$executeRawUnsafe(isPostgres() ? `DELETE FROM "RateLimit" WHERE "window" < $1` : `DELETE FROM "RateLimit" WHERE "window" < ?`, cutoff).catch(() => {});
    }
    return { ok: count <= max, remaining: Math.max(0, max - count), retryAfter };
  } catch {
    return { ok: true, remaining: max, retryAfter: 0 };
  }
}

/** Checks several limits at once; the first one that's over wins. */
export async function hitAll(limits: [key: string, max: number, windowSec: number][]): Promise<Limit> {
  const results = await Promise.all(limits.map(([k, m, w]) => hit(k, m, w)));
  return results.find((r) => !r.ok) ?? { ok: true, remaining: Math.min(...results.map((r) => r.remaining)), retryAfter: 0 };
}

/** Undo the count for a key (e.g. a successful login clears failed tries). */
export async function clear(key: string): Promise<void> {
  try {
    await ensure();
    await prisma.$executeRawUnsafe(isPostgres() ? `DELETE FROM "RateLimit" WHERE "key" = $1` : `DELETE FROM "RateLimit" WHERE "key" = ?`, key);
  } catch {
    // fine
  }
}

/** The caller's IP as Vercel reports it. */
export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for") ?? "";
  return (request.headers.get("x-real-ip") ?? fwd.split(",")[0] ?? "").trim() || "unknown";
}

/** A 429 with a plain message and Retry-After. */
export function tooMany(retryAfter: number, message?: string): Response {
  const mins = Math.max(1, Math.ceil(retryAfter / 60));
  return new Response(JSON.stringify({ error: message ?? `Too many tries. Wait ${mins} minute${mins === 1 ? "" : "s"} and try again.` }), {
    status: 429,
    headers: { "Content-Type": "application/json", "Retry-After": String(Math.max(1, retryAfter)) },
  });
}
