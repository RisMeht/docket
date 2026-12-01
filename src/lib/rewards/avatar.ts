/*
 * Your Docket character (the pure parts, safe on the client, the server and
 * in tests). Characters are KayKit Adventurers by Kay Lousberg (CC0, see
 * public/avatar/kaykit/LICENSE-KayKit.txt), drawn in 3D by
 * lib/rewards/character3d.ts. Docket adds its own backdrops behind them.
 *
 * Every character shares one rig, so a character is a set of slots mixed
 * from any of them: head, top, legs, headwear, back (a cape or a quiver),
 * a piece in each hand and a backdrop, plus colors for skin, hair and the
 * outfit. Who you are (every head, skin and hair color) is free; the rest
 * are Shop items (kind "avatar", see AVATAR_ITEMS in catalog.ts). Stored in
 * the rewards prefs JSON as `avatar` (no schema change), with up to six
 * saved outfits in `looks`.
 */

import type { Look } from "@/lib/rewards/character3d";

export type AvatarPart = "head" | "top" | "legs" | "hat" | "back" | "hand" | "off" | "bg";
export const AVATAR_PARTS: AvatarPart[] = ["head", "top", "legs", "hat", "back", "hand", "off", "bg"];

export type AvatarConfig = {
  /** 3 = KayKit. Anything older is upgraded on read (upgradeAvatar). */
  v?: 3;
  head: string;
  top: string;
  legs: string;
  hat: string | null;
  back: string | null;
  hand: string | null;
  off: string | null;
  skin: string;
  hair: string;
  /** Repaints the top's main cloth; null keeps its painted color. */
  outfit: string | null;
  bg: string;
};

/* ------------------------------------------------------------- colors */

export const SKINS = ["#ffdbb4", "#f5c9a0", "#edb98a", "#e0a46e", "#d08b5b", "#ae5d29", "#8d4a2b", "#614335", "#4a2f25"] as const;
export const HAIR_COLORS = ["#2c1b18", "#4a312c", "#724133", "#a55728", "#b58143", "#d6b370", "#ecdcbf", "#e8e1e1", "#c93305", "#f59797", "#7c5cf0", "#3f8fd8", "#2fa38f"] as const;
export const OUTFIT_COLORS = ["#2f6fd6", "#25557c", "#3fa9e0", "#2f8f6b", "#5a7a2e", "#3c4f5c", "#262e33", "#8a8f96", "#e6e6e6", "#c9a227", "#d9662b", "#c0392b", "#d6457a", "#7a4fd6"] as const;

/* ---------------------------------------------------- free and labels */

/** Free for everyone, by slot. Anything not here is a Shop item id. */
export const FREE: Record<AvatarPart, string[]> = {
  head: ["ranger", "rogue", "knight", "mage", "barbarian"],
  top: ["ranger", "rogue"],
  legs: ["ranger", "rogue"],
  hat: [],
  back: ["ranger"],
  hand: ["spellbook_closed"],
  off: [],
  bg: ["sky", "mint", "peach", "lilac", "cloud"],
};
/** Slots you can leave empty. */
export const OPTIONAL: Partial<Record<AvatarPart, true>> = { hat: true, back: true, hand: true, off: true };

export const PART_LABEL: Record<AvatarPart, string> = { head: "Heads", top: "Tops", legs: "Bottoms", hat: "Headwear", back: "Capes", hand: "In hand", off: "Shields and bows", bg: "Backdrops" };

/** Names of the free choices, by slot (values repeat across slots). */
export const FREE_LABEL: Partial<Record<AvatarPart, Record<string, string>>> = {
  head: { ranger: "Goatee", rogue: "Tousled", knight: "Side part", mage: "Long hair", barbarian: "Big beard" },
  top: { ranger: "Trail jacket", rogue: "Leather vest" },
  legs: { ranger: "Trail pants", rogue: "Leather pants" },
  back: { ranger: "Trail cape" },
  hand: { spellbook_closed: "Notebook" },
  bg: { sky: "Sky", mint: "Mint", peach: "Peach", lilac: "Lilac", cloud: "Cloud" },
};
export const freeLabel = (part: AvatarPart, v: string) => FREE_LABEL[part]?.[v] ?? v;

export const DEFAULT_AVATAR: AvatarConfig = {
  v: 3, head: "ranger", top: "ranger", legs: "ranger", hat: null, back: "ranger", hand: null, off: null,
  skin: SKINS[2], hair: HAIR_COLORS[1], outfit: null, bg: "sky",
};

/* ---------------------------------------------------------- backdrops */

export type Backdrop = { from: string; to: string; dots?: string; dark?: boolean; image?: string };
/** Docket's backdrops: a soft gradient, and for some a quiet pattern. */
export const BACKDROPS: Record<string, Backdrop> = {
  sky: { from: "#e3eeff", to: "#bcd3ff" },
  mint: { from: "#e1f8ef", to: "#b4ead5" },
  peach: { from: "#fff0e4", to: "#ffd1b8" },
  lilac: { from: "#f0e9ff", to: "#d6c6ff" },
  cloud: { from: "#f5f6f8", to: "#dfe3ea" },
  "aa-bg-sunset": { from: "#ffd59e", to: "#ff8aa6" },
  "aa-bg-lagoon": { from: "#9ff0e6", to: "#4fa6f0" },
  "aa-bg-bloom": { from: "#ffe1f0", to: "#f7a8d8", dots: "#ffffff" },
  "aa-bg-citrus": { from: "#fff7a8", to: "#ffc46b" },
  "aa-bg-dusk": { from: "#a28cff", to: "#ff9ec7" },
  "aa-bg-midnight": { from: "#2b3170", to: "#0f1430", dots: "#c9d3ff", dark: true },
  "aa-bg-aurora": { from: "#1b4b5a", to: "#5b2a86", dots: "#9ff7d4", dark: true },
  "aa-bg-gold": { from: "#ffe7a3", to: "#d9982b", dots: "#fff6d8" },
  "aa-bg-spotlight": { from: "#3a2f63", to: "#151022", dots: "#ffd98a", dark: true },
  "aa-bg-halo": { from: "#fffdf2", to: "#ffe9a8", dots: "#ffffff" },
  "aa-bg-snow": { from: "#e8f3ff", to: "#a9c8f0", dots: "#ffffff" },
  "aa-bg-confetti": { from: "#2a2550", to: "#11102a", dots: "#ffd166", dark: true },
  "aa-bg-lab": { from: "#d9fbf4", to: "#7fd8c6", dots: "#ffffff" },
  "aa-bg-studio": { from: "#ffe4f1", to: "#f59ac4", dots: "#ffffff" },
  "aa-bg-graph": { from: "#eef0ff", to: "#a9b2f5", dots: "#ffffff" },
  "aa-bg-library": { from: "#fff3dc", to: "#f0c27a", dots: "#ffffff" },
  "aa-bg-field": { from: "#e4f9d9", to: "#8fd47a", dots: "#ffffff" },
};
/** Admin-made backdrops (two colors, or an uploaded picture), filled in by shop-config. */
export const CUSTOM_BACKDROPS: Record<string, Backdrop> = {};
export const backdropOf = (id: string): Backdrop => CUSTOM_BACKDROPS[id] ?? BACKDROPS[id] ?? BACKDROPS.sky;

/* ------------------------------------------------- item id -> drawing */

/** What a Shop piece draws: the character, headwear or prop it stands
 * for in its slot. Backdrops draw by id. */
export const ITEM_ART: Record<string, { value: string }> = {};
const art = (ids: Record<string, string>) => {
  for (const [id, value] of Object.entries(ids)) ITEM_ART[id] = { value };
};
art({
  "kk-head-hooded": "hooded",
  "kk-top-mage": "mage", "kk-top-hooded": "hooded", "kk-top-knight": "knight", "kk-top-barbarian": "barbarian",
  "kk-legs-mage": "mage", "kk-legs-hooded": "hooded", "kk-legs-knight": "knight", "kk-legs-barbarian": "barbarian",
  "kk-hat-wizard": "wizard", "kk-hat-helmet": "helmet", "kk-hat-visor": "visor", "kk-hat-bear": "bear", "kk-hat-mask": "mask",
  "kk-back-rogue": "rogue", "kk-back-hooded": "hooded", "kk-back-mage": "mage", "kk-back-knight": "knight", "kk-back-quiver": "quiver",
  "kk-hand-book": "spellbook_open", "kk-hand-mug": "mug_full", "kk-hand-wand": "wand", "kk-hand-staff": "staff", "kk-hand-sword": "sword_1handed",
  "kk-off-badge": "shield_badge_color", "kk-off-round": "shield_round_color", "kk-off-square": "shield_square_color", "kk-off-spikes": "shield_spikes_color", "kk-off-bow": "bow_withString",
});
/** The drawing value of a slot (a free name, or a Shop piece's art). */
export const artValue = (id: string) => ITEM_ART[id]?.value ?? id;

/** What the 3D renderer draws for a look. */
export function lookOf(a: AvatarConfig): Look {
  const v = (x: string | null) => (x ? artValue(x) : null);
  const hat = v(a.hat);
  const back = v(a.back);
  return {
    head: artValue(a.head) as Look["head"],
    top: artValue(a.top) as Look["top"],
    legs: artValue(a.legs) as Look["legs"],
    hat: hat && hat !== "mask" ? (hat as Look["hat"]) : null,
    mask: hat === "mask",
    cape: back && back !== "quiver" ? (back as Look["cape"]) : null,
    quiver: back === "quiver",
    hand: v(a.hand) as Look["hand"],
    off: v(a.off) as Look["off"],
    skin: a.skin,
    hair: a.hair,
    outfit: a.outfit,
  };
}

/* ------------------------------------------------- class collections */

export type Subject = "science" | "art" | "math" | "english" | "sports";
export const SUBJECTS: Record<Subject, { name: string; color: string; words: RegExp }> = {
  science: { name: "Lab crew", color: "#14b8a6", words: /\b(bio|biology|chem|chemistry|physics|science|sci|lab|environmental|astronomy|anatomy|earth)\b/i },
  art: { name: "Studio", color: "#ec4899", words: /\b(art|arts|design|studio|drawing|painting|photo|photography|ceramics|music|band|choir|theater|theatre|film)\b/i },
  math: { name: "Mathletes", color: "#6366f1", words: /\b(math|maths|calc|calculus|algebra|geometry|stat|stats|statistics|precalc|trig|trigonometry|quant)\b/i },
  english: { name: "Bookworms", color: "#f59e0b", words: /\b(english|literature|lit|writing|reading|humanities|history|social|language|spanish|french|latin|chinese|japanese)\b/i },
  sports: { name: "Team spirit", color: "#ef4444", words: /\b(pe|p\.e\.|physical|sport|sports|health|athletics|fitness|wellness|dance)\b/i },
};
export function subjectOf(courseName: string | null | undefined): Subject | null {
  if (!courseName) return null;
  for (const [k, v] of Object.entries(SUBJECTS) as [Subject, (typeof SUBJECTS)[Subject]][]) if (v.words.test(courseName)) return k;
  return null;
}
/** Finished assignments per subject, from (course name, finished) pairs. */
export function subjectCounts(items: { course: string | null | undefined; done: boolean }[]): Record<Subject, number> {
  const out = { science: 0, art: 0, math: 0, english: 0, sports: 0 } as Record<Subject, number>;
  for (const i of items) {
    if (!i.done) continue;
    const s = subjectOf(i.course);
    if (s) out[s]++;
  }
  return out;
}

/* ---------------------------------------------------------- upgrading */

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
/** The closest color in a palette (older saves used other palettes). */
export function nearest(hex: unknown, list: readonly string[], fallback: string): string {
  if (typeof hex !== "string" || !/^#[0-9a-f]{6}$/i.test(hex)) return fallback;
  const h = hex.toLowerCase();
  if (list.includes(h)) return h;
  const [r, g, b] = rgb(h);
  let best = fallback;
  let d = Infinity;
  for (const c of list) {
    const [x, y, z] = rgb(c);
    const e = (r - x) ** 2 + (g - y) ** 2 + (b - z) ** 2;
    if (e < d) [d, best] = [e, c];
  }
  return best;
}

/** Any saved avatar, read the current way. Earlier characters (Avataaars
 * and before) keep their skin, hair color, outfit color and backdrop; their
 * Shop pieces were refunded (RETIRED_AVATAR). */
export function upgradeAvatar(raw: Record<string, unknown> | Partial<AvatarConfig> | null | undefined): AvatarConfig {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (r.v === 3) return { ...DEFAULT_AVATAR, ...(r as Partial<AvatarConfig>), v: 3 };
  if (!raw) return { ...DEFAULT_AVATAR };
  const bg = typeof r.bg === "string" ? r.bg : "";
  return {
    ...DEFAULT_AVATAR,
    skin: nearest(r.skin, SKINS, DEFAULT_AVATAR.skin),
    hair: nearest(r.hairColor, HAIR_COLORS, DEFAULT_AVATAR.hair),
    outfit: typeof r.outfitColor === "string" ? nearest(r.outfitColor, OUTFIT_COLORS, OUTFIT_COLORS[0]) : null,
    bg: FREE.bg.includes(bg) || BACKDROPS[bg] || CUSTOM_BACKDROPS[bg] ? bg : DEFAULT_AVATAR.bg,
  };
}

/* ----------------------------------------------------------- checking */

type Owned = (id: string) => boolean;

/** Is this a value the slot can hold (free, or a piece for that slot)? */
export function fitsSlot(part: AvatarPart, v: string, itemPart?: (id: string) => AvatarPart | undefined): boolean {
  return FREE[part].includes(v) || itemPart?.(v) === part || (part === "bg" && !!CUSTOM_BACKDROPS[v]);
}

/** The avatar with anything they don't own (or that doesn't fit) swapped
 * back to a free choice. `itemPart` says which slot a Shop piece is for. */
export function sanitizeAvatar(raw: Partial<AvatarConfig> | null | undefined, owns: Owned, itemPart?: (id: string) => AvatarPart | undefined): AvatarConfig {
  const a = upgradeAvatar(raw);
  const out: AvatarConfig = {
    ...DEFAULT_AVATAR,
    skin: nearest(a.skin, SKINS, DEFAULT_AVATAR.skin),
    hair: nearest(a.hair, HAIR_COLORS, DEFAULT_AVATAR.hair),
    outfit: a.outfit == null ? null : nearest(a.outfit, OUTFIT_COLORS, OUTFIT_COLORS[0]),
  };
  for (const part of AVATAR_PARTS) {
    const v = a[part];
    if (v == null) {
      if (OPTIONAL[part]) (out as Record<string, unknown>)[part] = null;
      continue;
    }
    const ok = fitsSlot(part, v, itemPart) && (FREE[part].includes(v) || owns(v));
    (out as Record<string, unknown>)[part] = ok ? v : OPTIONAL[part] ? null : DEFAULT_AVATAR[part];
  }
  return out;
}
/** Pieces they put on but don't own (the server refuses the save). */
export function unownedParts(raw: Partial<AvatarConfig>, owns: Owned): string[] {
  const a = upgradeAvatar(raw);
  return AVATAR_PARTS.filter((p) => { const v = a[p]; return !!v && !FREE[p].includes(v) && !owns(v); }).map((p) => a[p] as string);
}

/* --------------------------------------------------------- saved looks */

export type SavedLook = { id: string; name: string; avatar: AvatarConfig };
export const MAX_LOOKS = 6;

/* ------------------------------------------------------ earned pieces */

/** What the student has done that unlocks pieces you can't buy. */
export type EarnCtx = { badges: Set<string>; subjects: Record<Subject, number> };
export const NO_EARN: EarnCtx = { badges: new Set(), subjects: { science: 0, art: 0, math: 0, english: 0, sports: 0 } };

/** Earned (not bought) and done: an award piece whose award is earned, or a
 * class collection piece whose subject count is reached. */
export function earnedPiece(item: { badge?: string; subject?: Subject; count?: number; price: number }, ctx: EarnCtx): boolean {
  if (item.price > 0) return false;
  if (item.subject) return (ctx.subjects[item.subject] ?? 0) >= (item.count ?? 1);
  if (item.badge) return ctx.badges.has(item.badge);
  return false;
}

/** Finished assignments per subject since `since` (when Rewards started), so
 * collections grow with new work instead of unlocking all at once. */
export function subjectCountsSince(items: { course: string | null | undefined; done: boolean; at: string | null }[], since: string): Record<Subject, number> {
  return subjectCounts(items.filter((i) => i.done && !!i.at && i.at >= since));
}

/** The avatar someone shows as their picture (from their stored prefs), or
 * null. Only the drawing's ids and colors, nothing else about them. */
export function shownAvatar(prefs: { avatar?: Partial<AvatarConfig> | null; avatarPic?: boolean } | null | undefined): AvatarConfig | null {
  if (!prefs?.avatar || prefs.avatarPic === false) return null;
  return upgradeAvatar(prefs.avatar);
}

/** A random outfit from what you can wear (Wayground's Random Shuffle). */
export function shuffleAvatar(base: AvatarConfig, options: Record<AvatarPart, string[]>, rand = Math.random): AvatarConfig {
  const pick = <T,>(l: readonly T[]) => l[Math.floor(rand() * l.length)];
  const next = { ...base };
  // Who you are stays; what you wear changes.
  const chance: Partial<Record<AvatarPart, number>> = { hat: 0.35, back: 0.6, hand: 0.5, off: 0.3 };
  for (const part of ["top", "legs", "hat", "back", "hand", "off", "bg"] as AvatarPart[]) {
    const l = options[part];
    (next as Record<string, unknown>)[part] = OPTIONAL[part] && (rand() > (chance[part] ?? 1) || !l.length) ? null : l.length ? pick(l) : base[part];
  }
  next.outfit = rand() < 0.4 ? null : pick(OUTFIT_COLORS);
  return next;
}
