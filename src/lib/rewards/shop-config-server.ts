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

/** The pieces most students own (for the Shop's Popular row). One read of
 * the unlocked lists an hour per server, so the Shop never wakes the
 * database on its own. */
let popular: { at: number; ids: string[] } | null = null;
export async function readPopular(): Promise<string[]> {
  if (popular && Date.now() - popular.at < 3_600_000) return popular.ids;
  const counts = new Map<string, number>();
  try {
    const rows = await prisma.$queryRawUnsafe<{ unlocked: string }[]>(`SELECT "unlocked" FROM "RewardState"`);
    for (const r of rows) {
      let ids: unknown = [];
      try {
        ids = JSON.parse(r.unlocked);
      } catch {}
      if (Array.isArray(ids)) for (const id of new Set(ids)) if (typeof id === "string") counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  } catch {
    // No table yet.
  }
  const ids = [...counts].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([id]) => id);
  popular = { at: Date.now(), ids };
  return ids;
}

/* Uploaded pictures, one row each in the same table ("shop-asset:<id>"),
   stored as a data URL. Small (under 400 KB) and few, so this stays cheap. */
const assetTable = () => prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "LeagueSetting" ("key" TEXT PRIMARY KEY, "value" TEXT NOT NULL, "updatedAt" TEXT NOT NULL)`);
export async function saveShopAsset(type: string, bytes: Buffer): Promise<string> {
  await assetTable();
  const id = Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => (b % 36).toString(36)).join("") + Date.now().toString(36);
  await prisma.$executeRawUnsafe(`INSERT INTO "LeagueSetting" ("key","value","updatedAt") VALUES (${ph(1)},${ph(2)},${ph(3)})`, `shop-asset:${id}`, `data:${type};base64,${bytes.toString("base64")}`, new Date().toISOString());
  return `/api/shop/asset/${id}`;
}
export async function readShopAsset(id: string): Promise<{ type: string; bytes: Buffer } | null> {
  try {
    const r = await prisma.$queryRawUnsafe<{ value: string }[]>(`SELECT "value" FROM "LeagueSetting" WHERE "key" = ${ph(1)}`, `shop-asset:${id}`);
    const m = r[0] && /^data:([^;]+);base64,(.+)$/.exec(r[0].value);
    return m ? { type: m[1], bytes: Buffer.from(m[2], "base64") } : null;
  } catch {
    return null;
  }
}
