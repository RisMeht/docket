import { prisma } from "@/lib/prisma";
import { applyShopConfig, EMPTY_SHOP_CONFIG, normalizeShopConfig, type ShopConfig } from "@/lib/rewards/shop-config";

/* The admin's Shop setup, in the same small key/value table as the league
   setup ("LeagueSetting", created on first save), so there's no schema
   change. Reading falls back to the catalog as written in code. Cached for
   30 seconds per server. */

const sqlite = () => (process.env.DATABASE_URL ?? "").startsWith("file:");
const ph = (n: number) => (sqlite() ? "?" : `$${n}`);
let cache: { at: number; value: ShopConfig } | null = null;

export async function readShopConfig(): Promise<ShopConfig> {
  if (cache && Date.now() - cache.at < 30_000) return cache.value;
  let value = EMPTY_SHOP_CONFIG;
  try {
    const r = await prisma.$queryRawUnsafe<{ value: string }[]>(`SELECT "value" FROM "LeagueSetting" WHERE "key" = ${ph(1)}`, "shop");
    if (r[0]) value = normalizeShopConfig(JSON.parse(r[0].value));
  } catch {
    // Table not created yet: the catalog as written.
  }
  cache = { at: Date.now(), value };
  return value;
}

/** The catalog with the admin's setup on top (drafts left out), for the
 * server's price and availability checks. */
export async function loadShop(): Promise<ShopConfig> {
  const cfg = await readShopConfig();
  applyShopConfig(cfg);
  return cfg;
}

export async function saveShopConfig(next: unknown): Promise<ShopConfig> {
  const value = normalizeShopConfig(next);
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "LeagueSetting" ("key" TEXT PRIMARY KEY, "value" TEXT NOT NULL, "updatedAt" TEXT NOT NULL)`);
  const json = JSON.stringify(value);
  const at = new Date().toISOString();
  await prisma.$executeRawUnsafe(`INSERT INTO "LeagueSetting" ("key","value","updatedAt") VALUES (${ph(1)},${ph(2)},${ph(3)}) ON CONFLICT ("key") DO UPDATE SET "value" = ${ph(4)}, "updatedAt" = ${ph(5)}`, "shop", json, at, json, at);
  cache = { at: Date.now(), value };
  applyShopConfig(value);
  return value;
}
