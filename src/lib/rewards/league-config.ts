import { prisma } from "@/lib/prisma";
import { ladderFrom } from "@/lib/rewards/league-rules";

/* The owner's league setup: which leagues are in use (Diamond always) and
   whether weekly prizes are paid. Stored in one small key/value table that
   is only created the first time the owner saves, so nothing changes in the
   database until then; reading falls back to the defaults (every league on,
   prizes off) if it isn't there yet. */
export type LeagueConfig = { tiers: number[]; prizes: boolean };
export const DEFAULT_LEAGUE_CONFIG: LeagueConfig = { tiers: ladderFrom(null), prizes: false };

const sqlite = () => (process.env.DATABASE_URL ?? "").startsWith("file:");
const ph = (n: number) => (sqlite() ? "?" : `$${n}`);

let cache: { at: number; value: LeagueConfig } | null = null;

export async function readLeagueConfig(): Promise<LeagueConfig> {
  if (cache && Date.now() - cache.at < 30_000) return cache.value;
  let value = DEFAULT_LEAGUE_CONFIG;
  try {
    const r = await prisma.$queryRawUnsafe<{ value: string }[]>(`SELECT "value" FROM "LeagueSetting" WHERE "key" = ${ph(1)}`, "config");
    if (r[0]) {
      const v = JSON.parse(r[0].value) as Partial<LeagueConfig>;
      value = { tiers: ladderFrom(v.tiers), prizes: v.prizes === true };
    }
  } catch {
    // Table not created yet: the defaults.
  }
  cache = { at: Date.now(), value };
  return value;
}

export async function saveLeagueConfig(next: LeagueConfig): Promise<LeagueConfig> {
  const value: LeagueConfig = { tiers: ladderFrom(next.tiers), prizes: !!next.prizes };
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "LeagueSetting" ("key" TEXT PRIMARY KEY, "value" TEXT NOT NULL, "updatedAt" TEXT NOT NULL)`);
  await prisma.$executeRawUnsafe(
    `INSERT INTO "LeagueSetting" ("key","value","updatedAt") VALUES (${ph(1)},${ph(2)},${ph(3)}) ON CONFLICT ("key") DO UPDATE SET "value" = ${ph(4)}, "updatedAt" = ${ph(5)}`,
    "config",
    JSON.stringify(value),
    new Date().toISOString(),
    JSON.stringify(value),
    new Date().toISOString()
  );
  cache = { at: Date.now(), value };
  return value;
}
