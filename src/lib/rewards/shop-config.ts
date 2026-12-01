/*
 * What admins change about the Shop without a deploy (pure, so the client
 * and the server apply it the same way). The catalog in code is the base;
 * this layers on top of it:
 *  - overrides: per item price, rarity, sale window, hidden, collection
 *  - items: admin-made pieces drawn from colors (banners, name colors and
 *    avatar backdrops), each a draft until it's published
 *  - collections: admin-made collections with a window, a kind and pieces
 * Stored as one JSON value (see shop-config-server.ts).
 */
import { BANNERS, NAME_STYLES, PRICE_TIERS, RARITIES, SHOP, tierPrice, type Rarity, type ShopItem } from "@/lib/rewards/catalog";
import { CUSTOM_COLLECTIONS, type Collection, type CollectionKind } from "@/lib/rewards/shop";
import { CUSTOM_BACKDROPS } from "@/lib/rewards/avatar";
import { BADGES } from "@/lib/rewards/engine";

/** `badge`: earned with that award instead of sold. */
export type ItemOverride = { price?: number; rarity?: Rarity; starts?: string | null; ends?: string | null; hidden?: boolean; collection?: string | null; badge?: string | null };
export type CustomKind = "banner" | "namestyle" | "backdrop";
/** `image`: an uploaded picture (see /api/shop/asset), drawn instead of the colors. `badge`: earned with that award instead of sold. */
export type CustomItem = { id: string; kind: CustomKind; name: string; desc: string; price: number; rarity: Rarity; colors: string[]; draft: boolean; starts?: string | null; ends?: string | null; image?: string | null; badge?: string | null };
export type CustomCollection = { id: string; name: string; tagline: string; kind: Exclude<CollectionKind, "earned">; color: string; color2: string; starts?: string | null; ends?: string | null; items: string[]; draft: boolean };
export type ShopConfig = { overrides: Record<string, ItemOverride>; items: CustomItem[]; collections: CustomCollection[] };
export const EMPTY_SHOP_CONFIG: ShopConfig = { overrides: {}, items: [], collections: [] };


const DAY = /^\d{4}-\d{2}-\d{2}$/;
const HEX = /^#[0-9a-f]{6}$/i;
/** Where uploaded pictures are served from. */
export const ASSET = /^\/api\/shop\/asset\/[a-z0-9]{8,24}$/;
const BADGE_IDS = new Set(BADGES.map((b) => b.id));
const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");
const day = (s: unknown) => (typeof s === "string" && DAY.test(s) ? s : null);

/** Anything malformed is dropped, so a bad save can't break the Shop. */
export function normalizeShopConfig(raw: unknown): ShopConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<ShopConfig>;
  const overrides: Record<string, ItemOverride> = {};
  for (const [id, o] of Object.entries(r.overrides ?? {})) {
    if (!o || typeof o !== "object") continue;
    const v: ItemOverride = {};
    if (typeof o.price === "number" && (PRICE_TIERS as readonly number[]).includes(o.price)) v.price = o.price;
    if (o.rarity && RARITIES.includes(o.rarity)) v.rarity = o.rarity;
    if (o.starts !== undefined) v.starts = day(o.starts);
    if (o.ends !== undefined) v.ends = day(o.ends);
    if (typeof o.hidden === "boolean") v.hidden = o.hidden;
    if (o.collection !== undefined) v.collection = typeof o.collection === "string" ? clean(o.collection, 40) || null : null;
    if (o.badge !== undefined) v.badge = typeof o.badge === "string" && BADGE_IDS.has(o.badge) ? o.badge : null;
    if (Object.keys(v).length) overrides[clean(id, 60)] = v;
  }
  const items: CustomItem[] = (Array.isArray(r.items) ? r.items : []).slice(0, 200).flatMap((i) => {
    if (!i || !["banner", "namestyle", "backdrop"].includes(i.kind)) return [];
    const colors = (Array.isArray(i.colors) ? i.colors : []).filter((c) => typeof c === "string" && HEX.test(c)).slice(0, 4);
    const id = clean(i.id, 40);
    if (!/^cx-[a-z0-9-]{2,36}$/.test(id) || colors.length < 2 || !clean(i.name, 40)) return [];
    return [{ id, kind: i.kind, name: clean(i.name, 40), desc: clean(i.desc, 90), price: (PRICE_TIERS as readonly number[]).includes(i.price) ? i.price : 300, rarity: RARITIES.includes(i.rarity) ? i.rarity : "rare", colors, draft: i.draft !== false, starts: day(i.starts), ends: day(i.ends), image: typeof i.image === "string" && ASSET.test(i.image) ? i.image : null, badge: typeof i.badge === "string" && BADGE_IDS.has(i.badge) ? i.badge : null }];
  });
  const collections: CustomCollection[] = (Array.isArray(r.collections) ? r.collections : []).slice(0, 40).flatMap((c) => {
    const id = clean(c?.id, 40);
    if (!c || !/^cc-[a-z0-9-]{2,36}$/.test(id) || !clean(c.name, 40)) return [];
    const kind = (["limited", "seasonal", "core"] as const).includes(c.kind) ? c.kind : "core";
    return [{ id, name: clean(c.name, 40), tagline: clean(c.tagline, 90), kind, color: HEX.test(c.color) ? c.color : "#5b7cf0", color2: HEX.test(c.color2) ? c.color2 : "#ec4899", starts: day(c.starts), ends: day(c.ends), items: (Array.isArray(c.items) ? c.items : []).filter((x) => typeof x === "string").slice(0, 60), draft: c.draft !== false }];
  });
  return { overrides, items, collections };
}

/** The art each kind of custom piece gets. */
export const customBanner = (c: string[], image?: string | null) => (image ? `url("${image}") center / cover no-repeat, linear-gradient(120deg, ${c.join(", ")})` : `linear-gradient(120deg, ${c.join(", ")})`);
export const customName = (c: string[]) => `linear-gradient(90deg, ${c.join(", ")})`;

export function customToItem(c: CustomItem): ShopItem {
  return {
    id: c.id,
    kind: c.kind === "backdrop" ? "avatar" : c.kind,
    ...(c.kind === "backdrop" ? { part: "bg" as const } : {}),
    name: c.name,
    desc: c.desc,
    price: c.badge ? 0 : tierPrice(c.price),
    ...(c.badge ? { badge: c.badge } : {}),
    rarity: c.rarity,
    colors: c.colors,
    draft: c.draft,
    added: undefined,
    ...(c.starts ? { starts: c.starts } : {}),
    ...(c.ends ? { ends: c.ends } : {}),
  };
}

/* ------------------------------------------------------------- applying */

// The catalog's own values, so a changed or removed override can go back.
const base = new Map<string, Partial<ShopItem>>();
const KEYS = ["price", "rarity", "starts", "ends", "hidden", "collection", "badge"] as const;
let applied = "";
/** An item's own catalog value, before any admin override. */
export function catalogValue<K extends (typeof KEYS)[number]>(item: ShopItem, k: K): ShopItem[K] {
  const b = base.get(item.id);
  return (b && k in b ? b[k] : item[k]) as ShopItem[K];
}

/** Layers the config onto the catalog in place (SHOP, BANNERS, NAME_STYLES,
 * the custom backdrops and collections). Safe to call again with a new one. */
export function applyShopConfig(cfg: ShopConfig, opts: { admin?: boolean } = {}): void {
  const key = JSON.stringify([cfg, !!opts.admin]);
  if (key === applied) return;
  applied = key;
  // 1. Undo the last config: drop custom pieces, restore base values.
  for (let i = SHOP.length - 1; i >= 0; i--) if (SHOP[i].id.startsWith("cx-")) SHOP.splice(i, 1);
  for (const [id, orig] of base) {
    const item = SHOP.find((x) => x.id === id);
    if (!item) continue;
    for (const k of KEYS) {
      if (orig[k] === undefined) delete item[k];
      else (item as unknown as Record<string, unknown>)[k] = orig[k];
    }
  }
  for (const k of Object.keys(CUSTOM_BACKDROPS)) delete CUSTOM_BACKDROPS[k];
  CUSTOM_COLLECTIONS.length = 0;
  // 2. Custom pieces (drafts only for admins).
  for (const c of cfg.items) {
    if (c.draft && !opts.admin) continue;
    SHOP.push(customToItem(c));
    if (c.kind === "banner") BANNERS[c.id] = customBanner(c.colors, c.image);
    if (c.kind === "namestyle") NAME_STYLES[c.id] = customName(c.colors);
    if (c.kind === "backdrop") CUSTOM_BACKDROPS[c.id] = { from: c.colors[0], to: c.colors[1], image: c.image ?? undefined };
  }
  // 3. Overrides.
  for (const [id, o] of Object.entries(cfg.overrides)) {
    const item = SHOP.find((x) => x.id === id);
    if (!item) continue;
    if (!base.has(id)) base.set(id, Object.fromEntries(KEYS.map((k) => [k, item[k]])));
    if (o.price !== undefined && item.price > 0) item.price = o.price;
    // Earned with an award instead of sold, or (null) back on sale at its price.
    if (o.badge) {
      item.price = 0;
      item.badge = o.badge;
    }
    if (o.rarity) item.rarity = o.rarity;
    if (o.starts !== undefined) {
      if (o.starts) item.starts = o.starts;
      else delete item.starts;
    }
    if (o.ends !== undefined) {
      if (o.ends) item.ends = o.ends;
      else delete item.ends;
    }
    if (o.hidden !== undefined) item.hidden = o.hidden;
    if (o.collection !== undefined) {
      if (o.collection) item.collection = o.collection;
      else delete item.collection;
    }
  }
  // 4. Collections.
  for (const c of cfg.collections) {
    if (c.draft && !opts.admin) continue;
    const col: Collection & { items: string[] } = { id: c.id, name: c.name, tagline: c.tagline, kind: c.kind, color: c.color, color2: c.color2, custom: true, items: c.items, ...(c.starts ? { starts: c.starts } : {}), ...(c.ends ? { ends: c.ends } : {}) };
    CUSTOM_COLLECTIONS.push(col);
    // A limited or seasonal collection's window is its pieces' window too.
    if (c.kind !== "core") for (const id of c.items) {
      const item = SHOP.find((x) => x.id === id);
      if (!item || item.drop || item.holiday) continue;
      if (!base.has(id)) base.set(id, Object.fromEntries(KEYS.map((k) => [k, item[k]])));
      if (c.starts && !item.starts) item.starts = c.starts;
      if (c.ends && !item.ends) item.ends = c.ends;
    }
  }
}

/** Only what students need: drafts left out. */
export function publicShopConfig(cfg: ShopConfig): ShopConfig {
  return { overrides: cfg.overrides, items: cfg.items.filter((i) => !i.draft), collections: cfg.collections.filter((c) => !c.draft) };
}
