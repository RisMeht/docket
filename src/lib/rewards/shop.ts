/*
 * The Shop's shape (pure: the client, the server and tests agree on it).
 *
 * Everything sold lives in one catalog (catalog.ts). The Shop groups it into
 * collections, each with a clear status:
 *  - "limited": a drop. Leaves for good on its end date, some pieces are
 *    numbered (#3 of 15). Never comes back, and that is said plainly.
 *  - "seasonal": the Winter Market. Sold through the season, back next year.
 *  - "core": always here.
 *  - "earned": never sold. Unlocks from awards and finishing classwork.
 * A weekly shelf (same for everyone, new each Monday) is only a way to find
 * things: nothing on it is cheaper and nothing off it is missing.
 */
import { HOLIDAY } from "@/lib/rewards/holiday";
import { DROPS, SETS, SHOP, availability, dropById, holidayDropOf, dropEnd, dropStart, forSale, setById, weekOf, type Rarity, type ShopItem } from "@/lib/rewards/catalog";

export type CollectionKind = "limited" | "seasonal" | "core" | "earned";
export type Collection = { id: string; name: string; tagline: string; kind: CollectionKind; color: string; color2: string; starts?: string; ends?: string; reward?: string; custom?: boolean };

/** The avatar lines (new Dec 2026), the earlier sets, and admin-made ones. */
const LINES: Collection[] = [
  { id: "campus", name: "Campus Classics", tagline: "A wide-brim hat, round frames and a gap grin", kind: "core", color: "#2563eb", color2: "#f59e0b" },
  { id: "nightowl", name: "Night Owl", tagline: "A spiked crest, an eye patch and a midnight sky", kind: "core", color: "#4338ca", color2: "#22d3ee" },
  { id: "daydream", name: "Daydream", tagline: "Bantu knots, space buns and bloom", kind: "core", color: "#ec4899", color2: "#fbbf24" },
  { id: "main", name: "Main Character", tagline: "A pompadour, shades and a big afro", kind: "core", color: "#0f172a", color2: "#e11d48" },
];
const SEASON: Collection = { id: "winter-market", name: "Winter Market", tagline: "Holiday pieces for the season", kind: "seasonal", color: "#b91c1c", color2: "#15803d", starts: HOLIDAY.starts, ends: HOLIDAY.ends };
const DROP_COLORS: Record<string, [string, string]> = { "first-frost": ["#0ea5e9", "#e0f2fe"], finals: ["#f59e0b", "#1e1b4b"], "new-year": ["#eab308", "#7c3aed"], "deep-winter": ["#0f766e", "#6366f1"] };
const SET_COLLECTIONS = (): Collection[] => SETS.map((s) => ({ id: `set-${s.id}`, name: s.name, tagline: s.tagline, kind: "core" as const, color: s.color, color2: s.color, reward: s.reward }));
const DROP_COLLECTIONS = (): Collection[] => DROPS.map((d) => ({ id: `drop-${d.id}`, name: d.name, tagline: d.tagline, kind: "limited" as const, color: DROP_COLORS[d.id]?.[0] ?? "#e11d48", color2: DROP_COLORS[d.id]?.[1] ?? "#7c3aed", starts: d.starts, ends: d.ends }));
export const EARNED: Collection = { id: "earned", name: "Earned, never sold", tagline: "Pieces you unlock by doing the work", kind: "earned", color: "#059669", color2: "#a3e635" };

/** Admin-made collections (see shop-config.ts), merged in at runtime. */
export const CUSTOM_COLLECTIONS: (Collection & { items: string[] })[] = [];

export function allCollections(): Collection[] {
  return [SEASON, ...DROP_COLLECTIONS(), ...CUSTOM_COLLECTIONS, ...LINES, ...SET_COLLECTIONS(), EARNED];
}
export const collectionById = (id: string) => allCollections().find((c) => c.id === id);

/** Which collection a piece belongs to. */
export function collectionOf(i: ShopItem): string | null {
  const custom = CUSTOM_COLLECTIONS.find((c) => c.items.includes(i.id));
  if (custom) return custom.id;
  if (i.drop) return `drop-${i.drop}`;
  if (i.holiday && !i.giftOnly) return SEASON.id;
  if (i.collection) return i.collection;
  if (i.set) return `set-${i.set}`;
  if (i.setReward) return `set-${i.setReward}`;
  if (i.price === 0 && (i.badge || i.subject)) return EARNED.id;
  return null;
}

/** Pieces a student can see in the Shop (the catalog minus retired kinds,
 * pass and Guide pieces, and admin drafts unless `admin`). */
export function shopVisible(i: ShopItem, admin = false): boolean {
  if (!forSale(i)) return false;
  if (i.draft && !admin) return false;
  if (i.pass || i.guideOnly || i.referral || i.kind === "theme" || i.kind === "freeze") return false;
  if (i.giftOnly) return false;
  // Holiday event pieces live in the event's own shop (event accounts only).
  if (i.event) return false;
  return true;
}
export const collectionItems = (id: string, admin = false) => SHOP.filter((i) => collectionOf(i) === id && shopVisible(i, admin) && !i.setReward);

const pacific = (day: string) => new Date(`${day}T08:00:00Z`).getTime();

/** Where a collection stands right now. */
export type Status = { live: boolean; upcoming: boolean; over: boolean; label: string; detail: string; endsAt?: number };
export function collectionStatus(c: Collection, now = Date.now()): Status {
  const fmt = (day: string) => new Date(`${day}T20:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const lastDay = (day: string) => fmt(new Date(pacific(day) - 86_400_000).toISOString().slice(0, 10));
  if (c.kind === "core") return { live: true, upcoming: false, over: false, label: "Always here", detail: "Part of the Shop all year" };
  if (c.kind === "earned") return { live: true, upcoming: false, over: false, label: "Earned", detail: "Can't be bought. Unlock them by doing the work" };
  const s = c.starts ? pacific(c.starts) : 0;
  const e = c.ends ? pacific(c.ends) : Infinity;
  if (now < s) return { live: false, upcoming: true, over: false, label: `Opens ${fmt(c.starts!)}`, detail: c.kind === "limited" ? "A limited drop" : "Seasonal" };
  if (now >= e) return { live: false, upcoming: false, over: true, label: c.kind === "limited" ? "Ended" : "Back next year", detail: c.kind === "limited" ? "This drop is over. Its pieces won't be sold again" : "Back next season" };
  const days = Math.ceil((e - now) / 86_400_000);
  const until = c.ends ? `Last day ${lastDay(c.ends)}` : "";
  return c.kind === "limited"
    ? { live: true, upcoming: false, over: false, label: days <= 1 ? "Last day" : `${days} days left`, detail: `Limited. ${until}. These pieces won't be sold again`, endsAt: e }
    : { live: true, upcoming: false, over: false, label: `Until ${lastDay(c.ends!)}`, detail: `Seasonal. ${until}, back next December`, endsAt: e };
}

/** Collections on the Shop's front page: what's live and limited first,
 * then the season, then the newest line, then one core line that turns
 * over each week. */
export function featuredCollections(day: string, now = Date.now()): Collection[] {
  const live = allCollections().filter((c) => c.kind !== "core" && c.kind !== "earned" && collectionStatus(c, now).live && collectionItems(c.id).length > 0);
  const lines = [...CUSTOM_COLLECTIONS.filter((c) => c.kind === "core"), ...LINES];
  const w = Math.round(pacific(weekOf(day)) / (7 * 86_400_000));
  const pick = lines[((w % lines.length) + lines.length) % lines.length];
  const order = (c: Collection) => (c.kind === "limited" ? 0 : c.kind === "seasonal" ? 1 : 2);
  return [...live.sort((a, b) => order(a) - order(b)), ...(pick && !live.includes(pick) ? [pick] : [])].slice(0, 4);
}

const hash = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
};

/** Eight picks for the week, the same for everyone: a mix of kinds, at
 * least one Epic or better. Only for finding things; prices don't change. */
export function weeklyPicks(day: string, now = Date.now()): ShopItem[] {
  const week = weekOf(day);
  const pool = SHOP.filter((i) => shopVisible(i) && i.price > 0 && availability(i, day, { now }).ok && !i.drop && !i.holiday).map((i) => ({ i, h: hash(`${week}:${i.id}`) })).sort((a, b) => a.h - b.h);
  const out: ShopItem[] = [];
  const kinds = new Map<string, number>();
  const big = pool.find((x) => x.i.rarity === "epic" || x.i.rarity === "legendary");
  if (big) {
    out.push(big.i);
    kinds.set(big.i.kind === "avatar" ? `avatar-${big.i.part}` : big.i.kind, 1);
  }
  for (const { i } of pool) {
    if (out.length >= 8) break;
    if (out.includes(i)) continue;
    const k = i.kind === "avatar" ? `avatar-${i.part}` : i.kind;
    if ((kinds.get(k) ?? 0) >= 2) continue;
    kinds.set(k, (kinds.get(k) ?? 0) + 1);
    out.push(i);
  }
  return out;
}

/** New: added in the last three weeks. */
export const isNew = (i: ShopItem, day: string) => !!i.added && i.added <= day && pacific(day) - pacific(i.added) < 21 * 86_400_000;
export const newArrivals = (day: string, now = Date.now()) => SHOP.filter((i) => shopVisible(i) && isNew(i, day) && availability(i, day, { now }).ok);

/* ------------------------------------------------------------- shelves */

/** The Shop's departments, each named for where the piece shows up. */
export type Department = "avatar" | "profile" | "docket" | "companion";
export type Shelf = { id: string; label: string; dept: Department; match: (i: ShopItem) => boolean };
export const SHELVES: Shelf[] = [
  { id: "head", label: "Hair and hats", dept: "avatar", match: (i) => i.kind === "avatar" && i.part === "head" },
  { id: "face", label: "Faces", dept: "avatar", match: (i) => i.kind === "avatar" && (i.part === "face" || i.part === "beard") },
  { id: "acc", label: "Glasses", dept: "avatar", match: (i) => i.kind === "avatar" && i.part === "acc" },
  { id: "bg", label: "Backdrops", dept: "avatar", match: (i) => i.kind === "avatar" && i.part === "bg" },
  { id: "icon", label: "Profile pictures", dept: "profile", match: (i) => i.kind === "icon" },
  { id: "frame", label: "Frames", dept: "profile", match: (i) => i.kind === "frame" },
  { id: "banner", label: "Banners", dept: "profile", match: (i) => i.kind === "banner" },
  { id: "namestyle", label: "Name colors", dept: "profile", match: (i) => i.kind === "namestyle" },
  { id: "flame", label: "Streak flames", dept: "profile", match: (i) => i.kind === "flame" },
  { id: "title", label: "Titles", dept: "profile", match: (i) => i.kind === "title" },
  { id: "glow", label: "Glows", dept: "docket", match: (i) => i.kind === "glow" },
  { id: "effect", label: "Check-off effects", dept: "docket", match: (i) => i.kind === "effect" },
  { id: "sound", label: "Sounds", dept: "docket", match: (i) => i.kind === "sound" },
  { id: "pet", label: "Companions", dept: "companion", match: (i) => i.kind === "pet" },
];
export const DEPARTMENTS: { id: Department; label: string; line: string }[] = [
  { id: "avatar", label: "Character", line: "Everything your character wears" },
  { id: "profile", label: "Profile", line: "What friends and your league see" },
  { id: "docket", label: "Docket", line: "What you see while you work" },
  { id: "companion", label: "Companions", line: "A friend that grows as you work" },
];
export const shelfOf = (i: ShopItem) => SHELVES.find((s) => s.match(i)) ?? null;

/* -------------------------------------------------------------- rarity */

/** Rarity order for sorting, low to high. */
export const RARITY_RANK: Record<Rarity, number> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 };

/** What the status line on an item says. */
export function itemAvailability(i: ShopItem, day: string, now = Date.now()): { tag: "limited" | "seasonal" | "earned" | "gone" | null; text: string } {
  if (i.price === 0 && (i.badge || i.subject)) return { tag: "earned", text: i.desc };
  const open = availability(i, day, { now });
  if (i.event) {
    const d = holidayDropOf(i.week);
    if (!open.ok) return now < new Date(`${i.starts}T08:00:00Z`).getTime() ? { tag: "limited", text: `Comes out with the ${d?.name ?? "next"} drop` } : { tag: "gone", text: d ? `From the ${d.name} drop. It won't be sold again` : "From the Holiday event 2026" };
    const days = Math.ceil((new Date(`${i.ends}T08:00:00Z`).getTime() - now) / 86_400_000);
    const left = days <= 1 ? "Last day to get it" : `Leaves in ${days} days`;
    return { tag: "limited", text: d ? `${d.name} drop. ${left} and won't come back` : `Holiday event. ${left}` };
  }
  if (i.drop) {
    const d = dropById(i.drop);
    if (!d) return { tag: "gone", text: "No longer sold" };
    if (now >= dropEnd(d)) return { tag: "gone", text: `From ${d.name}. It won't be sold again` };
    if (now < dropStart(d)) return { tag: "limited", text: `Comes out with ${d.name}` };
    const days = Math.ceil((dropEnd(d) - now) / 86_400_000);
    return { tag: "limited", text: `${d.name}. ${days <= 1 ? "Last day to get it" : `Leaves in ${days} days and won't come back`}` };
  }
  if (i.holiday) return open.ok ? { tag: "seasonal", text: "Winter Market. Sold until Jan 4, back next December" } : { tag: "gone", text: "Back next December" };
  if (!open.ok) return { tag: "gone", text: open.reason };
  if (i.ends) return { tag: "limited", text: `Sold until ${new Date(pacific(i.ends) - 86_400_000).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}` };
  return { tag: null, text: "Always in the Shop" };
}

export { setById };
