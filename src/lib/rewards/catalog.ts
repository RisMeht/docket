/**
 * What XP buys. Prices live here, the server checks them, and the shop UI
 * only draws what this file lists.
 */
export type HolidayArt = "candycane" | "gingerbread" | "ornament" | "snowglobe" | "cocoa" | "snowman" | "wreath" | "star" | "gift";
export type ShopKind = "icon" | "frame" | "effect" | "flame" | "glow" | "sound" | "title" | "theme" | "freeze" | "perk" | "mystery" | "banner" | "namestyle" | "pet" | "boost" | "avatar";

import { HOLIDAY } from "@/lib/rewards/holiday";
import type { HolidayEventPrefs } from "@/lib/rewards/holiday-event";
import type { AvatarPart, Subject } from "@/lib/rewards/avatar";

export interface ShopItem {
  id: string;
  kind: ShopKind;
  name: string;
  desc: string;
  /** Gems. 0 with `badge` means it unlocks by earning that badge. */
  price: number;
  minLevel?: number;
  badge?: string;
  /** How many (freeze packs). */
  qty?: number;
  /** Only Docket Guides can claim it (free). */
  guideOnly?: boolean;
  /** Lowest Guide tier that can claim it (default "guide"). */
  guideTier?: "rising" | "guide" | "og";
  /** Can't be bought: only the admin can give it. */
  giftOnly?: boolean;
  /** Earned by inviting this many friends who stick around (also gift-only). */
  referral?: number;
  /** Set for everything sold in the shop (see RARITY). */
  rarity?: Rarity;
  /** Part of a limited-time drop (see DROPS). */
  drop?: string;
  /** Only this many will ever exist. Each one is numbered. */
  supply?: number;
  /** A drop item only Docket Guides can buy (with gems). */
  guideBuy?: boolean;
  /** Part of a set (see SETS). */
  set?: string;
  /** Free, claimed by owning every piece of this set. */
  setReward?: string;
  /** Only from this season's Docket Pass (see pass.ts). */
  pass?: string;
  /** Holidays on Docket: sold for candy canes in the Winter Market. */
  canes?: number;
  /** Boosts: how long double gems lasts (2 if unset). */
  hours?: number;
  /** Holiday piece (Winter Market, advent door or holiday invite). */
  holiday?: boolean;
  /** Holiday event piece (lib/rewards/holiday-event.ts): only event accounts
   * see it, in the event's own shop. Owners keep it after the event. */
  event?: string;
  /** Holiday drop week (1 to 4, HOLIDAY_DROPS): sold that week only. */
  week?: number;
  /** Avatar pieces: which part of the avatar it is (see lib/rewards/avatar). */
  part?: AvatarPart;
  /** Class collections: free once you finish `count` assignments in classes of this subject. */
  subject?: Subject;
  count?: number;
  /** The Shop collection it belongs to (see COLLECTIONS). */
  collection?: string;
  /** When it first came out (YYYY-MM-DD): shown as New for three weeks. */
  added?: string;
  /** Admin-set window (YYYY-MM-DD, Pacific midnight): only sold between these. */
  starts?: string;
  ends?: string;
  /** Admin: taken out of the Shop (owners keep it). */
  hidden?: boolean;
  /** Admin-made piece: its colors (banner, name color or avatar background). */
  colors?: string[];
  /** Admin-made piece that is still a draft (only admins see it). */
  draft?: boolean;
}

/* ------------------------------------------------------------- Rarity
   Prices follow rarity, and rarity follows how long it takes to earn.
   A typical student earns about 150 gems a week, a very active one 600+.
   Common is a few days, Rare a couple of weeks, Epic a month or more,
   Legendary a whole season. Exclusive only comes in limited, numbered drops. */

export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";
export const RARITIES: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];
export const RARITY: Record<Rarity, { label: string; color: string; points: number }> = {
  common: { label: "Common", color: "#94a3b8", points: 1 },
  uncommon: { label: "Uncommon", color: "#16a34a", points: 2 },
  rare: { label: "Rare", color: "#3b82f6", points: 3 },
  epic: { label: "Epic", color: "#8b5cf6", points: 10 },
  legendary: { label: "Legendary", color: "#f59e0b", points: 30 },
  // Shown as "Exclusive": limited, numbered drops only (the id stays "mythic").
  mythic: { label: "Exclusive", color: "#e11d48", points: 100 },
};

/** Previous unlocks remain usable in the locker, but leave the new catalogue.
 * Nov 29, 2026: near-duplicates left the shop so each piece earns its
 * place (Ember looked like Flame, Ocean like Blue flame, Toxic like
 * Emerald, Shadow like Violet, Mint ring like Sky ring, Pastel like the
 * new Bubbles). Anyone who owns one keeps it and can still wear it. */
export const RETIRED_SHOP_ITEMS = new Set(["icon-runner", "icon-pin", "icon-flag", "icon-clock", "icon-ember", "flame-ocean", "flame-toxic", "flame-shadow", "frame-mint", "frame-candy", "fx-pastel"]);
/** Kinds that left the shop in Rewards 3: your avatar is your picture
 * (icons), titles come from awards, and the gambling and boost pieces
 * are gone. Owners keep what they have. */
// Dec 2026: profile pictures (icons) are back, for anyone who wants one instead of a character.
export const RETIRED_KINDS = new Set<ShopItem["kind"]>(["title", "mystery", "boost", "perk"]);
/** Still sold: not retired, not a limited drop, not a numbered piece. */
/** Still part of the catalog. Dec 2026: limited drops are back (numbered
 * pieces included), so drop pieces count; availability() checks their window. */
export const forSale = (i: ShopItem) => !RETIRED_SHOP_ITEMS.has(i.id) && !RETIRED_KINDS.has(i.kind);

/** Profile icon tiles: a gradient disc with a glyph, or custom art. */
export const ICON_STYLES: Record<string, { glyph: string; from: string; to: string; art?: "gem" | "flame" | "crystal" | "compass" | "peak" | "satellite" | "book" | "botanical" | "aperture" | "lantern" | HolidayArt }> = {
  "icon-folio": { glyph: "PenLine", from: "#9e8a6d", to: "#574c43", art: "book" },
  "icon-candycane": { glyph: "Sparkles", from: "#fecdd3", to: "#be123c", art: "candycane" },
  "icon-hd-badge": { glyph: "Star", from: "#fff1c2", to: "#b45309" },
  "icon-hd-party": { glyph: "Sparkles", from: "#fde68a", to: "#7c3aed" },
  "icon-wb-snowflake": { glyph: "Sparkle", from: "#e0f2fe", to: "#3b82f6" },
  "icon-wb-cocoa": { glyph: "Heart", from: "#fde4cf", to: "#9a3412" },
  "icon-wb-sparkles": { glyph: "Sparkles", from: "#ede9fe", to: "#6366f1" },
  "icon-wb-penguin": { glyph: "Smile", from: "#dbeafe", to: "#1e3a8a" },
  "icon-wb-candycane": { glyph: "Sparkles", from: "#ffe4e6", to: "#16a34a" },
  "icon-wb-snowman": { glyph: "Smile", from: "#f0f9ff", to: "#60a5fa" },
  "icon-wb-tree": { glyph: "Star", from: "#dcfce7", to: "#166534" },
  "icon-wb-gift": { glyph: "Heart", from: "#fee2e2", to: "#b91c1c" },
  "icon-wb-lantern": { glyph: "Sun", from: "#fef3c7", to: "#c2410c" },
  "icon-wb-deer": { glyph: "Star", from: "#fde68a", to: "#78350f" },
  "icon-wb-polarbear": { glyph: "Heart", from: "#f1f5f9", to: "#0e7490" },
  "icon-gingerbread": { glyph: "Heart", from: "#fcd9b6", to: "#9a5b2e", art: "gingerbread" },
  "icon-ornament": { glyph: "Sparkle", from: "#bfdbfe", to: "#1e3a8a", art: "ornament" },
  "icon-snowglobe": { glyph: "Moon", from: "#e0f2fe", to: "#0c4a6e", art: "snowglobe" },
  "icon-cocoa": { glyph: "Heart", from: "#f5d0b0", to: "#6b3f24", art: "cocoa" },
  "icon-snowman": { glyph: "Star", from: "#dbeafe", to: "#475569", art: "snowman" },
  "icon-wreath": { glyph: "Trees", from: "#bbf7d0", to: "#14532d", art: "wreath" },
  "icon-advent-star": { glyph: "Star", from: "#fde68a", to: "#92400e", art: "star" },
  "icon-giftbox": { glyph: "Star", from: "#fecaca", to: "#991b1b", art: "gift" },
  "icon-botanical": { glyph: "Trees", from: "#8faaa0", to: "#365e55", art: "botanical" },
  "icon-aperture": { glyph: "Camera", from: "#a3aab8", to: "#434f64", art: "aperture" },
  "icon-lantern": { glyph: "Lightbulb", from: "#b89772", to: "#655363", art: "lantern" },
  "icon-atlas": { glyph: "Target", from: "#aa9878", to: "#4c5954", art: "compass" },
  "icon-summit": { glyph: "Trees", from: "#c39772", to: "#795b4a", art: "peak" },
  "icon-satellite": { glyph: "Orbit", from: "#657394", to: "#283449", art: "satellite" },
  "icon-spark": { glyph: "Sparkles", from: "#60a5fa", to: "#8b5cf6" },
  "icon-flame": { glyph: "Flame", from: "#fb923c", to: "#ef4444" },
  "icon-bolt": { glyph: "Zap", from: "#fde047", to: "#f59e0b" },
  "icon-moon": { glyph: "Moon", from: "#818cf8", to: "#312e81" },
  "icon-sun": { glyph: "Sun", from: "#fbbf24", to: "#f97316" },
  "icon-leaf": { glyph: "Trees", from: "#4ade80", to: "#15803d" },
  "icon-wave": { glyph: "Waves", from: "#22d3ee", to: "#2563eb" },
  "icon-bloom": { glyph: "Flower2", from: "#f9a8d4", to: "#db2777" },
  "icon-orbit": { glyph: "Orbit", from: "#a78bfa", to: "#4c1d95" },
  "icon-target": { glyph: "Target", from: "#f87171", to: "#991b1b" },
  "icon-idea": { glyph: "Lightbulb", from: "#fef08a", to: "#ca8a04" },
  "icon-grad": { glyph: "GraduationCap", from: "#38bdf8", to: "#1e40af" },
  "icon-ember": { glyph: "Flame", from: "#1f2937", to: "#0f172a", art: "flame" },
  "icon-gem": { glyph: "Sparkles", from: "#312e81", to: "#1e1b4b", art: "gem" },
  "icon-frost": { glyph: "Sparkles", from: "#0c4a6e", to: "#082f49", art: "crystal" },
  "icon-star": { glyph: "Star", from: "#fde047", to: "#f97316" },
  "icon-heart": { glyph: "Heart", from: "#fda4af", to: "#e11d48" },
  "icon-palette": { glyph: "Palette", from: "#c4b5fd", to: "#db2777" },
  "icon-runner": { glyph: "Footprints", from: "#86efac", to: "#0d9488" },
  "icon-flag": { glyph: "Flag", from: "#fca5a5", to: "#7c3aed" },
  "icon-camera": { glyph: "Camera", from: "#94a3b8", to: "#0f172a" },
  "icon-pin": { glyph: "Pin", from: "#f472b6", to: "#7e22ce" },
  "icon-palm": { glyph: "Palmtree", from: "#5eead4", to: "#0369a1" },
  "icon-pen": { glyph: "PenLine", from: "#fcd34d", to: "#92400e" },
  "icon-clock": { glyph: "Clock", from: "#a5b4fc", to: "#1e3a8a" },
  "icon-guide": { glyph: "Star", from: "#fcd34d", to: "#b45309" },
  "icon-rising": { glyph: "Sparkles", from: "#7dd3fc", to: "#0369a1" },
  "icon-og": { glyph: "Crown", from: "#c4b5fd", to: "#2e1065" },
  "icon-hof": { glyph: "Crown", from: "#fde68a", to: "#be185d" },
  "icon-founder": { glyph: "Sparkles", from: "#111827", to: "#000000", art: "gem" },
  "icon-squad": { glyph: "Users", from: "#34d399", to: "#7c3aed" },
  "icon-plusone": { glyph: "Heart", from: "#f9a8d4", to: "#8b5cf6" },
  "icon-frostmoon": { glyph: "Moon", from: "#e0f2fe", to: "#1e3a8a" },
  "icon-allnighter": { glyph: "Lightbulb", from: "#fde68a", to: "#1e1b4b" },
  "icon-midnightspark": { glyph: "Sparkles", from: "#fde68a", to: "#6d28d9" },
  "icon-snowline": { glyph: "Trees", from: "#f1f5f9", to: "#334155" },
  "icon-study": { glyph: "BookOpen", from: "#f5e6c8", to: "#7c4a1e" },
  "icon-flask": { glyph: "FlaskConical", from: "#bef264", to: "#0f766e" },
  "icon-plane": { glyph: "Plane", from: "#bae6fd", to: "#1d4ed8" },
  "icon-mic": { glyph: "Mic", from: "#f0abfc", to: "#86198f" },
  "icon-lotus": { glyph: "Flower2", from: "#fbcfe8", to: "#0f766e" },
  "icon-arcade": { glyph: "Sparkle", from: "#22d3ee", to: "#db2777" },
  "icon-glass": { glyph: "Sparkle", from: "#e0f2fe", to: "#93c5fd" },
  "icon-comet": { glyph: "Sparkles", from: "#1e3a8a", to: "#020617", art: "gem" },
};

/** Flame skins recolor the streak flame everywhere it's drawn. */
export const FLAME_SKINS: Record<string, { c: string; b: string; a: string; end: string }> = {
  "flame-blue": { c: "#e0f2fe", b: "#38bdf8", a: "#7dd3fc", end: "#1d4ed8" },
  "flame-peppermint": { c: "#ffffff", b: "#f43f5e", a: "#fecdd3", end: "#9f1239" },
  "flame-hd-hearth": { c: "#fff7d6", b: "#f97316", a: "#fde047", end: "#9a3412" },
  "flame-evergreen": { c: "#fefce8", b: "#22c55e", a: "#fde68a", end: "#14532d" },
  "flame-violet": { c: "#f5d0fe", b: "#c084fc", a: "#e9d5ff", end: "#6d28d9" },
  "flame-emerald": { c: "#d1fae5", b: "#34d399", a: "#a7f3d0", end: "#047857" },
  "flame-gold": { c: "#fef9c3", b: "#facc15", a: "#fef08a", end: "#b45309" },
  "flame-ghost": { c: "#ffffff", b: "#cbd5e1", a: "#f8fafc", end: "#64748b" },
  "flame-inferno": { c: "#ffffff", b: "#fb923c", a: "#fef08a", end: "#7f1d1d" },
  "flame-rose": { c: "#ffe4e6", b: "#fb7185", a: "#fecdd3", end: "#9f1239" },
  "flame-toxic": { c: "#f7fee7", b: "#a3e635", a: "#d9f99d", end: "#3f6212" },
  "flame-ocean": { c: "#ecfeff", b: "#22d3ee", a: "#a5f3fc", end: "#155e75" },
  "flame-shadow": { c: "#e9d5ff", b: "#6d28d9", a: "#a78bfa", end: "#0f0a1f" },
  "flame-candy": { c: "#fff1f2", b: "#f472b6", a: "#a5f3fc", end: "#7c3aed" },
  "flame-guide": { c: "#ffffff", b: "#fbbf24", a: "#fef3c7", end: "#92400e" },
  "flame-rising": { c: "#ffffff", b: "#38bdf8", a: "#e0f2fe", end: "#075985" },
  "flame-og": { c: "#fef3c7", b: "#a855f7", a: "#fbbf24", end: "#2e1065" },
  "flame-cosmic": { c: "#ffffff", b: "#818cf8", a: "#f0abfc", end: "#1e1b4b" },
  "flame-wildfire": { c: "#ffffff", b: "#22d3ee", a: "#f472b6", end: "#7c3aed" },
  "flame-frostbite": { c: "#ffffff", b: "#7dd3fc", a: "#f0f9ff", end: "#0e7490" },
  "flame-midnightoil": { c: "#fff7ed", b: "#f59e0b", a: "#fde68a", end: "#1e1b4b" },
  "flame-champagne": { c: "#fffbeb", b: "#fcd34d", a: "#fef9c3", end: "#a16207" },
  "flame-balldrop": { c: "#ffffff", b: "#cbd5e1", a: "#fde68a", end: "#475569" },
  "flame-polaraurora": { c: "#ecfeff", b: "#34d399", a: "#a5f3fc", end: "#4c1d95" },
  "flame-candle": { c: "#fffbeb", b: "#fbbf24", a: "#fef3c7", end: "#92400e" },
  "flame-plasma": { c: "#f5f3ff", b: "#22d3ee", a: "#e879f9", end: "#4c1d95" },
  "flame-glass": { c: "#ffffff", b: "#bae6fd", a: "#38bdf8", end: "#1e3a8a" },
  "flame-goldenhour": { c: "#fff7ed", b: "#fb923c", a: "#fde68a", end: "#7e22ce" },
  "flame-neonpink": { c: "#fdf4ff", b: "#ec4899", a: "#f0abfc", end: "#581c87" },
  "flame-koi": { c: "#ffffff", b: "#fb923c", a: "#fed7aa", end: "#b91c1c" },
  "flame-8bit": { c: "#f0fdf4", b: "#22c55e", a: "#bbf7d0", end: "#14532d" },
};

/**
 * Glows, redesigned (Nov 29): each glow is three colours of light, not a
 * blob. They drift as a slow aurora across the Today card, catch its top
 * edge as a lit line and cast a soft coloured light under the card. Rare
 * glows add a soft glint along the edge, Epic and up breathe slowly.
 * See glow-light.tsx and the "Glows" block in globals.css.
 */
export const GLOW_LIGHTS: Record<string, [string, string, string]> = {
  "glow-mint": ["#6ee7b7", "#a7f3d0", "#5eead4"],
  "glow-rose": ["#fb7185", "#e879f9", "#f9a8d4"],
  "glow-sunset": ["#fb923c", "#f43f5e", "#fbbf24"],
  "glow-aurora": ["#34d399", "#38bdf8", "#a78bfa"],
  "glow-midnight": ["#818cf8", "#6366f1", "#3b82f6"],
  "glow-peach": ["#fdba74", "#fca5a5", "#fde68a"],
  "glow-ocean": ["#22d3ee", "#2563eb", "#38bdf8"],
  "glow-lavender": ["#c4b5fd", "#f472b6", "#a78bfa"],
  "glow-forest": ["#4ade80", "#15803d", "#a3e635"],
  "glow-candy": ["#f472b6", "#7dd3fc", "#c4b5fd"],
  "glow-gold": ["#facc15", "#d97706", "#fde68a"],
  "glow-guide": ["#fbbf24", "#fff7d6", "#f59e0b"],
  "glow-rising": ["#7dd3fc", "#f0f9ff", "#0ea5e9"],
  "glow-og": ["#a78bfa", "#fbbf24", "#7c3aed"],
  "glow-snowfall": ["#f8fafc", "#bae6fd", "#7dd3fc"],
  "glow-hoarfrost": ["#e2e8f0", "#94a3b8", "#bae6fd"],
  "glow-library": ["#fdba74", "#b45309", "#fcd34d"],
  "glow-countdown": ["#fcd34d", "#8b5cf6", "#f0abfc"],
  "glow-polar": ["#34d399", "#1d4ed8", "#22d3ee"],
  "glow-lamplight": ["#fde68a", "#16a34a", "#f59e0b"],
  "glow-reactor": ["#bef264", "#0d9488", "#4ade80"],
  "glow-glass": ["#fefce8", "#bae6fd", "#ddd6fe"],
  "glow-goldenhour": ["#fdba74", "#f472b6", "#9333ea"],
  "glow-stage": ["#f0abfc", "#c026d3", "#818cf8"],
  "glow-pond": ["#99f6e4", "#0f766e", "#fbcfe8"],
  "glow-crt": ["#67e8f9", "#34d399", "#0ea5e9"],
  "glow-northstar": ["#ffffff", "#bfdbfe", "#6366f1"],
};
export type GlowTier = "soft" | "shimmer" | "radiant";
/** How much a glow does: common soft, rare shimmers, epic and up radiant. */
export function glowTier(item: ShopItem | undefined): GlowTier {
  if (!item) return "soft";
  const r = rarityOf(item);
  if (r === "common") return "soft";
  if (r === "rare") return "shimmer";
  return "radiant";
}

/** Old flat gradients, kept for small swatches. */
export const GLOWS: Record<string, string> = {
  "glow-aurora": "radial-gradient(circle at 70% 30%, rgba(52,211,153,0.55), rgba(56,189,248,0.4) 45%, transparent 70%)",
  "glow-sunset": "radial-gradient(circle at 70% 30%, rgba(251,146,60,0.6), rgba(244,63,94,0.4) 50%, transparent 72%)",
  "glow-mint": "radial-gradient(circle at 70% 30%, rgba(110,231,183,0.6), rgba(167,243,208,0.35) 50%, transparent 72%)",
  "glow-rose": "radial-gradient(circle at 70% 30%, rgba(251,113,133,0.55), rgba(232,121,249,0.35) 50%, transparent 72%)",
  "glow-midnight": "radial-gradient(circle at 70% 30%, rgba(99,102,241,0.6), rgba(30,27,75,0.5) 50%, transparent 72%)",
  "glow-ocean": "radial-gradient(circle at 70% 30%, rgba(34,211,238,0.55), rgba(37,99,235,0.4) 50%, transparent 72%)",
  "glow-lavender": "radial-gradient(circle at 70% 30%, rgba(196,181,253,0.65), rgba(244,114,182,0.3) 50%, transparent 72%)",
  "glow-peach": "radial-gradient(circle at 70% 30%, rgba(253,186,116,0.6), rgba(252,165,165,0.35) 50%, transparent 72%)",
  "glow-forest": "radial-gradient(circle at 70% 30%, rgba(74,222,128,0.5), rgba(21,128,61,0.4) 50%, transparent 72%)",
  "glow-candy": "radial-gradient(circle at 70% 30%, rgba(244,114,182,0.55), rgba(125,211,252,0.45) 50%, transparent 72%)",
  "glow-gold": "radial-gradient(circle at 70% 30%, rgba(250,204,21,0.6), rgba(217,119,6,0.4) 50%, transparent 72%)",
  "glow-guide": "radial-gradient(circle at 70% 30%, rgba(251,191,36,0.7), rgba(255,255,255,0.35) 40%, rgba(245,158,11,0.3) 60%, transparent 75%)",
  "glow-rising": "radial-gradient(circle at 70% 30%, rgba(125,211,252,0.7), rgba(255,255,255,0.35) 40%, rgba(14,165,233,0.3) 60%, transparent 75%)",
  "glow-og": "radial-gradient(circle at 70% 30%, rgba(167,139,250,0.75), rgba(251,191,36,0.35) 42%, rgba(46,16,101,0.35) 62%, transparent 76%)",
  "glow-snowfall": "radial-gradient(circle at 70% 25%, rgba(255,255,255,0.85), rgba(186,230,253,0.5) 40%, rgba(125,211,252,0.25) 62%, transparent 76%)",
  "glow-hoarfrost": "radial-gradient(circle at 70% 30%, rgba(226,232,240,0.85), rgba(148,163,184,0.5) 40%, rgba(186,230,253,0.35) 62%, transparent 76%)",
  "glow-library": "radial-gradient(circle at 72% 28%, rgba(253,186,116,0.75), rgba(180,83,9,0.4) 45%, rgba(30,27,75,0.3) 66%, transparent 78%)",
  "glow-countdown": "radial-gradient(circle at 70% 30%, rgba(252,211,77,0.75), rgba(139,92,246,0.45) 45%, transparent 74%)",
  "glow-polar": "radial-gradient(circle at 70% 30%, rgba(52,211,153,0.55), rgba(30,58,138,0.55) 45%, rgba(15,23,42,0.35) 66%, transparent 78%)",
  "glow-lamplight": "radial-gradient(circle at 72% 30%, rgba(253,230,138,0.7), rgba(21,128,61,0.35) 45%, rgba(120,53,15,0.25) 66%, transparent 78%)",
  "glow-reactor": "radial-gradient(circle at 70% 30%, rgba(190,242,100,0.75), rgba(13,148,136,0.4) 45%, transparent 74%)",
  "glow-glass": "radial-gradient(circle at 70% 30%, rgba(254,252,232,0.8), rgba(186,230,253,0.45) 45%, transparent 74%)",
  "glow-goldenhour": "radial-gradient(circle at 72% 28%, rgba(253,186,116,0.75), rgba(244,114,182,0.4) 45%, rgba(126,34,206,0.25) 66%, transparent 78%)",
  "glow-stage": "radial-gradient(circle at 70% 30%, rgba(240,171,252,0.75), rgba(192,38,211,0.45) 45%, rgba(46,16,101,0.3) 66%, transparent 78%)",
  "glow-pond": "radial-gradient(circle at 70% 30%, rgba(153,246,228,0.7), rgba(15,118,110,0.45) 45%, rgba(251,207,232,0.2) 66%, transparent 78%)",
  "glow-crt": "radial-gradient(circle at 70% 30%, rgba(103,232,249,0.7), rgba(52,211,153,0.35) 40%, rgba(15,23,42,0.35) 62%, transparent 78%)",
  "glow-northstar": "radial-gradient(circle at 74% 24%, rgba(255,255,255,0.95), rgba(191,219,254,0.45) 18%, rgba(30,41,59,0.4) 52%, transparent 76%)",
};

export const SCENE_PRICES: Record<string, number> = { cedar: 180, cove: 180, observatory: 220, terrace: 180, lagoon: 180, moonrise: 220, racing: 150, city: 200, synthwave: 200, dragon: 250, space: 250 };

const BASE_SHOP: ShopItem[] = [
  { id: "icon-folio", kind: "icon", name: "Folio", desc: "An open ivory book with a brass bookmark", price: 70 },
  { id: "icon-botanical", kind: "icon", name: "Botanical", desc: "A pale sculpted branch on deep sage", price: 90, minLevel: 2 },
  { id: "icon-aperture", kind: "icon", name: "Aperture", desc: "A six-blade lens in cool brushed silver", price: 120, minLevel: 2 },
  { id: "icon-lantern", kind: "icon", name: "Lantern", desc: "A small warm light in smoked amber glass", price: 140, minLevel: 3 },
  { id: "frame-graphite", kind: "frame", name: "Graphite", desc: "Satin charcoal with a fine silver edge", price: 80 },
  { id: "frame-opal", kind: "frame", name: "Opal", desc: "A quiet iridescent rim in pearl and lavender", price: 160, minLevel: 3 },
  { id: "icon-atlas", kind: "icon", name: "Atlas", desc: "An ivory compass on brushed olive", price: 100, minLevel: 2 },
  { id: "icon-summit", kind: "icon", name: "Summit crest", desc: "Layered peaks in warm terracotta", price: 140, minLevel: 3 },
  { id: "icon-satellite", kind: "icon", name: "Satellite", desc: "A silver moon with a fine gold orbit", price: 180, minLevel: 3 },
  { id: "frame-brass", kind: "frame", name: "Brushed brass", desc: "A warm metallic rim, quietly lit", price: 90, minLevel: 2 },
  { id: "frame-porcelain", kind: "frame", name: "Porcelain", desc: "An ivory enamel frame with a charcoal edge", price: 110, minLevel: 2 },
  { id: "frame-tide", kind: "frame", name: "Sea glass", desc: "Translucent teal with a pale rim", price: 140, minLevel: 3 },
  // ---- Profile icons
  { id: "icon-spark", kind: "icon", name: "Spark", desc: "A little glimmer", price: 40 },
  { id: "icon-flame", kind: "icon", name: "Flame", desc: "For streak keepers", price: 70 },
  { id: "icon-bolt", kind: "icon", name: "Bolt", desc: "Fast finisher", price: 70 },
  { id: "icon-moon", kind: "icon", name: "Moon", desc: "Night owl energy", price: 90 },
  { id: "icon-sun", kind: "icon", name: "Sun", desc: "Early riser", price: 90 },
  { id: "icon-leaf", kind: "icon", name: "Grove", desc: "Calm and steady", price: 110 },
  { id: "icon-wave", kind: "icon", name: "Wave", desc: "Go with the flow", price: 110 },
  { id: "icon-bloom", kind: "icon", name: "Bloom", desc: "Growing every day", price: 140, minLevel: 3 },
  { id: "icon-orbit", kind: "icon", name: "Orbit", desc: "In your own orbit", price: 180, minLevel: 4 },
  { id: "icon-ember", kind: "icon", name: "Ember", desc: "A flame in the dark", price: 220, minLevel: 5 },
  { id: "icon-target", kind: "icon", name: "Bullseye", desc: "Never misses", price: 240, minLevel: 6 },
  { id: "icon-frost", kind: "icon", name: "Frost", desc: "Cool under pressure", price: 280, minLevel: 7 },
  { id: "icon-idea", kind: "icon", name: "Bright idea", desc: "Always thinking", price: 300, minLevel: 8 },
  { id: "icon-gem", kind: "icon", name: "Gemstone", desc: "Rare and brilliant", price: 520, minLevel: 10 },
  { id: "icon-grad", kind: "icon", name: "Scholar", desc: "Top of the class", price: 650, minLevel: 12 },
  // ---- Frames
  { id: "frame-sky", kind: "frame", name: "Sky ring", desc: "A clean blue ring", price: 60 },
  { id: "frame-glacier", kind: "frame", name: "Glacier", desc: "Pale ice, sharp edges", price: 120, minLevel: 2 },
  { id: "frame-sakura", kind: "frame", name: "Sakura", desc: "Soft pink petals", price: 160, minLevel: 3 },
  { id: "frame-gold", kind: "frame", name: "Gold ring", desc: "Shiny and proud", price: 190, minLevel: 4 },
  { id: "frame-neon", kind: "frame", name: "Neon", desc: "Cyan and magenta glow", price: 240, minLevel: 5 },
  { id: "frame-aurora", kind: "frame", name: "Aurora", desc: "Shifting northern lights", price: 300, minLevel: 6 },
  { id: "frame-ember", kind: "frame", name: "Ember", desc: "A slow, warm glow", price: 340, minLevel: 7 },
  { id: "frame-void", kind: "frame", name: "Void", desc: "Deep space, tiny stars", price: 420, minLevel: 9 },
  { id: "frame-prism", kind: "frame", name: "Prism", desc: "Every color at once", price: 520, minLevel: 10 },
  { id: "frame-holo", kind: "frame", name: "Holo", desc: "Holographic foil", price: 700, minLevel: 12 },
  // ---- Check-off effects
  { id: "fx-gold", kind: "effect", name: "Gold burst", desc: "Sparks of gold", price: 90 },
  { id: "fx-petals", kind: "effect", name: "Petals", desc: "Soft pink petals drift out", price: 140, minLevel: 2 },
  { id: "fx-rainbow", kind: "effect", name: "Rainbow", desc: "A spectrum of sparks", price: 180, minLevel: 3 },
  { id: "fx-stars", kind: "effect", name: "Stars", desc: "Tiny stars pop out", price: 220, minLevel: 4 },
  { id: "fx-confetti", kind: "effect", name: "Confetti", desc: "A party every time", price: 300, minLevel: 6 },
  { id: "fx-fireworks", kind: "effect", name: "Fireworks", desc: "A wide double burst", price: 420, minLevel: 8 },
  { id: "fx-cosmic", kind: "effect", name: "Cosmic", desc: "A violet shockwave and stardust", price: 560, minLevel: 10 },
  // ---- Flame skins
  { id: "flame-blue", kind: "flame", name: "Blue flame", desc: "Colder, hotter", price: 200, minLevel: 3 },
  { id: "flame-emerald", kind: "flame", name: "Emerald", desc: "A forest fire", price: 260, minLevel: 4 },
  { id: "flame-violet", kind: "flame", name: "Violet", desc: "Royal and a little spooky", price: 280, minLevel: 5 },
  { id: "flame-ghost", kind: "flame", name: "Ghost", desc: "Silver and silent", price: 340, minLevel: 7 },
  { id: "flame-gold", kind: "flame", name: "Solid gold", desc: "Burns bright, worth more", price: 480, minLevel: 9 },
  { id: "flame-inferno", kind: "flame", name: "Inferno", desc: "White hot to blood red", price: 650, minLevel: 12 },
  // ---- Today glows
  { id: "glow-mint", kind: "glow", name: "Mint", desc: "Fresh and light", price: 90 },
  { id: "glow-rose", kind: "glow", name: "Rose", desc: "Pink and violet", price: 110, minLevel: 2 },
  { id: "glow-sunset", kind: "glow", name: "Sunset", desc: "Orange into red", price: 140, minLevel: 3 },
  { id: "glow-aurora", kind: "glow", name: "Aurora", desc: "Green into sky blue", price: 180, minLevel: 4 },
  { id: "glow-midnight", kind: "glow", name: "Midnight", desc: "Deep indigo", price: 240, minLevel: 6 },
  // ---- Sounds
  { id: "sound-pop", kind: "sound", name: "Pop", desc: "A soft bubble", price: 60 },
  { id: "sound-chime", kind: "sound", name: "Chime", desc: "A clean two note chime", price: 90 },
  { id: "sound-arcade", kind: "sound", name: "Arcade", desc: "Retro coin pickup", price: 140, minLevel: 3 },
  { id: "sound-harp", kind: "sound", name: "Strings", desc: "A little rising run", price: 200, minLevel: 5 },
  // ---- Titles
  { id: "title-nightowl", kind: "title", name: "Night owl", desc: "For late finishers", price: 80 },
  { id: "title-overachiever", kind: "title", name: "Overachiever", desc: "Always a bit ahead", price: 120, minLevel: 3 },
  { id: "title-slayer", kind: "title", name: "Procrastination slayer", desc: "Done is better", price: 180, minLevel: 5 },
  { id: "title-planner", kind: "title", name: "Planner prime", desc: "Three steps ahead", price: 240, minLevel: 7 },
  { id: "title-legend", kind: "title", name: "Docket legend", desc: "A real one", price: 500, minLevel: 15 },
  { id: "title-earlybird", kind: "title", name: "Early bird", desc: "Earn the Early bird badge", price: 0, badge: "early-10" },
  { id: "title-keeper", kind: "title", name: "Streak keeper", desc: "Earn A full week", price: 0, badge: "streak-7" },
  { id: "title-sweeper", kind: "title", name: "Clean sweeper", desc: "Earn Clean sweeps", price: 0, badge: "perfect-5" },
  { id: "title-focused", kind: "title", name: "Deep focus", desc: "Earn Deep focus", price: 0, badge: "focus-10h" },
  { id: "title-centurion", kind: "title", name: "Centurion", desc: "Earn Centurion", price: 0, badge: "done-100" },
  { id: "title-legendary", kind: "title", name: "Legendary", desc: "Earn Legendary", price: 0, badge: "done-500" },
  // ---- More profile icons
  { id: "icon-heart", kind: "icon", name: "Heart", desc: "Do it with love", price: 60 },
  { id: "icon-clock", kind: "icon", name: "Clockwork", desc: "Right on time", price: 80 },
  { id: "icon-pen", kind: "icon", name: "Writer", desc: "Essays fear you", price: 100, minLevel: 2 },
  { id: "icon-palette", kind: "icon", name: "Artist", desc: "Make it pretty", price: 120, minLevel: 2 },
  { id: "icon-runner", kind: "icon", name: "Runner", desc: "Always moving", price: 130, minLevel: 3 },
  { id: "icon-pin", kind: "icon", name: "Pinned", desc: "Nothing slips", price: 150, minLevel: 3 },
  { id: "icon-palm", kind: "icon", name: "Vacation mode", desc: "Done early, beach time", price: 200, minLevel: 4 },
  { id: "icon-camera", kind: "icon", name: "Snapshot", desc: "Picture perfect", price: 210, minLevel: 5 },
  { id: "icon-flag", kind: "icon", name: "Summit", desc: "Planted the flag", price: 320, minLevel: 8 },
  { id: "icon-star", kind: "icon", name: "Superstar", desc: "Shine on", price: 600, minLevel: 11 },
  // ---- More frames
  { id: "frame-mint", kind: "frame", name: "Mint", desc: "Fresh green ring", price: 80 },
  { id: "frame-mono", kind: "frame", name: "Mono", desc: "Black and white, very serious", price: 140, minLevel: 2 },
  { id: "frame-candy", kind: "frame", name: "Candy", desc: "Pink and blue swirl", price: 200, minLevel: 4 },
  { id: "frame-sunrise", kind: "frame", name: "Sunrise", desc: "Warm gold into pink", price: 260, minLevel: 5 },
  { id: "frame-lava", kind: "frame", name: "Lava", desc: "Molten and slowly turning", price: 380, minLevel: 8 },
  { id: "frame-galaxy", kind: "frame", name: "Galaxy", desc: "A spinning nebula", price: 600, minLevel: 11 },
  // ---- More effects
  { id: "fx-ice", kind: "effect", name: "Ice shards", desc: "Cold blue sparks", price: 120, minLevel: 2 },
  { id: "fx-matrix", kind: "effect", name: "Matrix", desc: "Green code rain energy", price: 200, minLevel: 4 },
  { id: "fx-lava", kind: "effect", name: "Lava pop", desc: "Orange and red embers", price: 260, minLevel: 5 },
  { id: "fx-pastel", kind: "effect", name: "Pastel", desc: "Soft candy colors", price: 340, minLevel: 7 },
  // ---- More flame skins
  { id: "flame-rose", kind: "flame", name: "Rose", desc: "Pink and fierce", price: 220, minLevel: 3 },
  { id: "flame-ocean", kind: "flame", name: "Ocean", desc: "Teal like deep water", price: 260, minLevel: 4 },
  { id: "flame-toxic", kind: "flame", name: "Toxic", desc: "Radioactive green", price: 300, minLevel: 6 },
  { id: "flame-candy", kind: "flame", name: "Cotton candy", desc: "Pink to blue", price: 360, minLevel: 7 },
  { id: "flame-shadow", kind: "flame", name: "Shadow", desc: "A purple flame in the dark", price: 540, minLevel: 10 },
  // ---- More glows
  { id: "glow-peach", kind: "glow", name: "Peach", desc: "Warm and soft", price: 90 },
  { id: "glow-ocean", kind: "glow", name: "Ocean", desc: "Cyan into blue", price: 120, minLevel: 2 },
  { id: "glow-lavender", kind: "glow", name: "Lavender", desc: "Calm purple", price: 130, minLevel: 2 },
  { id: "glow-forest", kind: "glow", name: "Forest", desc: "Deep greens", price: 160, minLevel: 3 },
  { id: "glow-candy", kind: "glow", name: "Candy", desc: "Pink meets sky blue", price: 200, minLevel: 5 },
  { id: "glow-gold", kind: "glow", name: "Gold", desc: "Rich and warm", price: 300, minLevel: 8 },
  // ---- More sounds
  { id: "sound-bubble", kind: "sound", name: "Bubbles", desc: "Three tiny pops", price: 80 },
  { id: "sound-marimba", kind: "sound", name: "Marimba", desc: "Wooden and warm", price: 130, minLevel: 2 },
  { id: "sound-zen", kind: "sound", name: "Zen bowl", desc: "One calm ring", price: 170, minLevel: 4 },
  { id: "sound-levelup", kind: "sound", name: "Level up", desc: "A tiny victory jingle", price: 260, minLevel: 6 },
  // ---- More titles
  { id: "title-calm", kind: "title", name: "Calm and collected", desc: "Nothing rattles you", price: 70 },
  { id: "title-chaos", kind: "title", name: "Organized chaos", desc: "It works, somehow", price: 90 },
  { id: "title-quiet", kind: "title", name: "Quiet achiever", desc: "Lets the work talk", price: 110, minLevel: 2 },
  { id: "title-ontime", kind: "title", name: "Always on time", desc: "Never late, never sorry", price: 140, minLevel: 3 },
  { id: "title-speedrun", kind: "title", name: "Speedrunner", desc: "Any percent homework", price: 170, minLevel: 4 },
  { id: "title-grind", kind: "title", name: "Grind mode", desc: "Locked in", price: 200, minLevel: 5 },
  { id: "title-main", kind: "title", name: "Main character", desc: "It's your story", price: 260, minLevel: 6 },
  { id: "title-captain", kind: "title", name: "Captain", desc: "Leads the way", price: 320, minLevel: 8 },
  { id: "title-mvp", kind: "title", name: "MVP", desc: "Most valuable planner", price: 420, minLevel: 10 },
  { id: "title-goat", kind: "title", name: "The GOAT", desc: "Greatest of all time", price: 900, minLevel: 18 },
  // ---- Guides only (free to claim)
  { id: "icon-guide", kind: "icon", name: "Guide star", desc: "Only Docket Guides have this", price: 0, guideOnly: true },
  { id: "frame-guide", kind: "frame", name: "Guide halo", desc: "A shimmering gold halo", price: 0, guideOnly: true },
  { id: "flame-guide", kind: "flame", name: "Guide flame", desc: "White gold", price: 0, guideOnly: true },
  { id: "glow-guide", kind: "glow", name: "Guide light", desc: "A golden glow", price: 0, guideOnly: true },
  { id: "fx-guide", kind: "effect", name: "Guide burst", desc: "Gold and white sparks", price: 0, guideOnly: true },
  { id: "sound-fanfare", kind: "sound", name: "Fanfare", desc: "A little trumpet", price: 0, guideOnly: true },
  { id: "title-guide", kind: "title", name: "Docket Guide", desc: "The real deal", price: 0, guideOnly: true },
  // ---- Rising Guides (and up)
  { id: "icon-rising", kind: "icon", name: "Rising spark", desc: "For Rising Guides", price: 0, guideOnly: true, guideTier: "rising" },
  { id: "frame-rising", kind: "frame", name: "Rising ring", desc: "A sky blue ring that turns", price: 0, guideOnly: true, guideTier: "rising" },
  { id: "flame-rising", kind: "flame", name: "Sky flame", desc: "White and sky blue", price: 0, guideOnly: true, guideTier: "rising" },
  { id: "glow-rising", kind: "glow", name: "First light", desc: "A clear morning glow", price: 0, guideOnly: true, guideTier: "rising" },
  { id: "fx-rising", kind: "effect", name: "Liftoff", desc: "Sparks that rise", price: 0, guideOnly: true, guideTier: "rising" },
  { id: "title-rising", kind: "title", name: "Rising Guide", desc: "Off to a strong start", price: 0, guideOnly: true, guideTier: "rising" },
  // ---- OG Guides only
  { id: "icon-og", kind: "icon", name: "OG crown", desc: "Only 3 people have this", price: 0, guideOnly: true, guideTier: "og" },
  { id: "frame-og", kind: "frame", name: "OG halo", desc: "Violet and gold, always turning", price: 0, guideOnly: true, guideTier: "og" },
  { id: "flame-og", kind: "flame", name: "Royal flame", desc: "Violet with a gold heart", price: 0, guideOnly: true, guideTier: "og" },
  { id: "glow-og", kind: "glow", name: "Crown light", desc: "Violet and gold", price: 0, guideOnly: true, guideTier: "og" },
  { id: "fx-og", kind: "effect", name: "Coronation", desc: "A crown of gold and violet stars", price: 0, guideOnly: true, guideTier: "og" },
  { id: "title-og-guide", kind: "title", name: "OG Guide", desc: "One of three", price: 0, guideOnly: true, guideTier: "og" },
  // Season titles: earned by Guides who open 4 chests that season, never sold, never back.
  { id: "title-guide-fall26", kind: "title", name: "Fall '26 Guide", desc: "Earned by Guides in Fall 2026. Gone for good after", price: 0, giftOnly: true },
  { id: "title-guide-spring27", kind: "title", name: "Spring '27 Guide", desc: "Earned by Guides in Spring 2027. Gone for good after", price: 0, giftOnly: true },
  { id: "title-guide-fall27", kind: "title", name: "Fall '27 Guide", desc: "Earned by Guides in Fall 2027. Gone for good after", price: 0, giftOnly: true },
  // ---- Gifts (only the admin can give these)
  { id: "icon-founder", kind: "icon", name: "Founder", desc: "Given by Docket", price: 0, giftOnly: true },
  { id: "frame-crown", kind: "frame", name: "Royal", desc: "Given by Docket", price: 0, giftOnly: true },
  { id: "flame-cosmic", kind: "flame", name: "Cosmic flame", desc: "Given by Docket", price: 0, giftOnly: true },
  { id: "fx-supernova", kind: "effect", name: "Supernova", desc: "Given by Docket", price: 0, giftOnly: true },
  { id: "title-og", kind: "title", name: "OG", desc: "Given by Docket", price: 0, giftOnly: true },
  { id: "title-champion", kind: "title", name: "League champion", desc: "Given by Docket", price: 0, giftOnly: true },
  { id: "title-diamond", kind: "title", name: "Diamond champion", desc: "First place in the Diamond league", price: 0, giftOnly: true },
  { id: "title-founding", kind: "title", name: "Founding member", desc: "Given by Docket", price: 0, giftOnly: true },
  // Weekly global board (global-board.ts): top three by XP across every league.
  { id: "title-weekly-champion", kind: "title", name: "Weekly Champion", desc: "First on all of Docket for a week", price: 0, giftOnly: true },
  { id: "title-weekly-second", kind: "title", name: "Weekly runner-up", desc: "Second on all of Docket for a week", price: 0, giftOnly: true },
  { id: "title-weekly-third", kind: "title", name: "Weekly top three", desc: "Third on all of Docket for a week", price: 0, giftOnly: true },
  // ---- Referral rewards (invite friends who stick around)
  { id: "icon-plusone", kind: "icon", name: "Plus one", desc: "Joined with a friend's invite", price: 0, giftOnly: true },
  { id: "title-recruiter", kind: "title", name: "Recruiter", desc: "Invite 1 friend", price: 0, giftOnly: true, referral: 1 },
  { id: "icon-squad", kind: "icon", name: "Squad", desc: "Invite 2 friends", price: 0, giftOnly: true, referral: 2 },
  { id: "frame-ambassador", kind: "frame", name: "Ambassador", desc: "Invite 3 friends", price: 0, giftOnly: true, referral: 3 },
  { id: "flame-wildfire", kind: "flame", name: "Wildfire", desc: "Invite 5 friends", price: 0, giftOnly: true, referral: 5 },
  { id: "fx-party", kind: "effect", name: "Party mode", desc: "Invite 10 friends", price: 0, giftOnly: true, referral: 10 },
  { id: "title-ambassador", kind: "title", name: "Docket Ambassador", desc: "Invite 10 friends", price: 0, giftOnly: true, referral: 10 },
  { id: "icon-hof", kind: "icon", name: "Hall of Fame", desc: "Invite 25 friends", price: 0, giftOnly: true, referral: 25 },
  { id: "frame-hof", kind: "frame", name: "Hall of Fame ring", desc: "Invite 25 friends", price: 0, giftOnly: true, referral: 25 },
  { id: "title-hof", kind: "title", name: "Hall of Fame", desc: "Invite 25 friends", price: 0, giftOnly: true, referral: 25 },
  { id: "title-top-inviter", kind: "title", name: "Inviter of the month", desc: "The month's top inviter", price: 0, giftOnly: true },
  // ---- Themes
  ...Object.entries(SCENE_PRICES).map(([scene, price]) => ({ id: `scene-${scene}`, kind: "theme" as const, name: ({ terrace: "Terraces", synthwave: "Night Drive", dragon: "Ember", racing: "Circuit", city: "Metropolis", space: "Deep Space" } as Record<string, string>)[scene] ?? scene[0].toUpperCase() + scene.slice(1), desc: ({ cedar: "Layered cedar forests and a quiet woodland path", cove: "Sheltered headlands, pale sand and reflected light", observatory: "A small hilltop observatory beneath a field of stars", terrace: "Sculpted green terraces following the hillside", lagoon: "Soft water bands in misty jade", moonrise: "A pale moon above layered blue mountains" } as Record<string, string>)[scene] ?? "A background for your workspace", price })),
  // ---- Upgrades (permanent perks) and consumables
  { id: "perk-stash", kind: "perk", name: "Bigger stash", desc: "Hold 3 streak freezes instead of 2", price: 200, minLevel: 4 },
  { id: "perk-weekly", kind: "perk", name: "Weekly freeze", desc: "A free streak freeze every Monday, forever", price: 450, minLevel: 6 },
  { id: "perk-vault", kind: "perk", name: "Freeze vault", desc: "Hold one more streak freeze (stacks with Bigger stash)", price: 380, minLevel: 7 },
  { id: "freeze", kind: "freeze", name: "Streak freeze", desc: "Covers one missed weekday, automatically", price: 60 },
  { id: "freeze-3", kind: "freeze", name: "Freeze pack", desc: "Three streak freezes, a little cheaper", price: 160, qty: 3, minLevel: 3 },
  { id: "mystery", kind: "mystery", name: "Mystery box", desc: "A random item you don't own yet. Odds are shown before you open it.", price: 300, minLevel: 3 },
];

/* Old prices were set when the shop was small. Each band is scaled so the
   rarity means something: Rare x1.75, Epic x2.5, Legendary x4, with a level
   floor so new accounts can't skip straight to the top. */
const BANDS: { min: number; rarity: Rarity; x: number; level: number }[] = [
  { min: 500, rarity: "legendary", x: 4, level: 10 },
  { min: 250, rarity: "epic", x: 2.5, level: 6 },
  { min: 120, rarity: "rare", x: 1.75, level: 3 },
  { min: 0, rarity: "common", x: 1, level: 0 },
];
const FIXED: Record<string, Partial<ShopItem>> = {
  freeze: { price: 80, rarity: "common" },
  "freeze-3": { price: 210, rarity: "common" },
  "perk-stash": { price: 450, rarity: "rare", minLevel: 4 },
  "perk-vault": { price: 900, rarity: "epic", minLevel: 7 },
  "perk-weekly": { price: 1500, rarity: "legendary", minLevel: 8 },
  mystery: { rarity: "rare" },
};
const round10 = (n: number) => Math.round(n / 10) * 10;
function rebalance(i: ShopItem): ShopItem {
  if (i.price <= 0) return i;
  if (FIXED[i.id]) return { ...i, ...FIXED[i.id] };
  const b = BANDS.find((x) => i.price >= x.min)!;
  const level = Math.max(i.minLevel ?? 0, b.level);
  return { ...i, rarity: b.rarity, price: round10(i.price * b.x), ...(level ? { minLevel: level } : {}) };
}

/* -------------------------------------------------------------- Drops
   A drop is a short window with its own items. Mythic pieces are numbered
   (#4 of 20) and once they're gone, they're gone. Everything in a drop
   leaves for good when the drop ends. Guides get in early (see guide-tiers),
   and every drop has one piece only Guides can buy. Times are midnight
   Pacific. */

export type Drop = { id: string; name: string; tagline: string; starts: string; ends: string };
export const DROPS: Drop[] = [
  { id: "first-frost", name: "First Frost", tagline: "The first cold weeks of the year", starts: "2026-11-16", ends: "2026-12-01" },
  { id: "finals", name: "Finals Season", tagline: "For the long nights before break", starts: "2026-12-01", ends: "2026-12-22" },
  { id: "new-year", name: "New Year", tagline: "Start 2027 loud", starts: "2026-12-22", ends: "2027-01-12" },
  { id: "deep-winter", name: "Deep Winter", tagline: "Cold outside, locked in inside", starts: "2027-01-12", ends: "2027-02-02" },
];
export const dropStart = (d: Drop) => new Date(`${d.starts}T08:00:00Z`).getTime();
export const dropEnd = (d: Drop) => new Date(`${d.ends}T08:00:00Z`).getTime();
export const dropById = (id: string | undefined) => DROPS.find((d) => d.id === id);

/** The drop that's on now, or the next one (with how early this student can
 * get in, in hours). */
export function currentDrop(now = Date.now(), earlyHours = 0): { drop: Drop; open: boolean; early: boolean } | null {
  const live = DROPS.find((d) => now >= dropStart(d) - earlyHours * 3_600_000 && now < dropEnd(d));
  if (live) return { drop: live, open: true, early: now < dropStart(live) };
  const next = DROPS.find((d) => now < dropStart(d));
  return next ? { drop: next, open: false, early: false } : null;
}

const DROP_ITEMS: ShopItem[] = [
  // First Frost
  { id: "flame-frostbite", kind: "flame", name: "Frostbite", desc: "Ice white with a deep glacier core", price: 2400, minLevel: 8, rarity: "mythic", drop: "first-frost", supply: 20 },
  { id: "glow-snowfall", kind: "glow", name: "Snowfall", desc: "Cold white light drifting down", price: 900, minLevel: 5, rarity: "epic", drop: "first-frost", supply: 40 },
  { id: "icon-frostmoon", kind: "icon", name: "Frost moon", desc: "A pale moon on a freezing night", price: 350, minLevel: 3, rarity: "rare", drop: "first-frost" },
  { id: "title-firstfrost", kind: "title", name: "First frost", desc: "Here when the cold came in", price: 300, rarity: "rare", drop: "first-frost" },
  { id: "glow-hoarfrost", kind: "glow", name: "Hoarfrost", desc: "Silver frost. Only Guides could buy it", price: 1200, rarity: "mythic", drop: "first-frost", supply: 10, guideBuy: true },
  // Finals Season
  { id: "flame-midnightoil", kind: "flame", name: "Midnight oil", desc: "Amber burning into deep night", price: 2800, minLevel: 8, rarity: "mythic", drop: "finals", supply: 15 },
  { id: "glow-library", kind: "glow", name: "Library lamp", desc: "A warm desk light at 1 a.m.", price: 900, minLevel: 5, rarity: "epic", drop: "finals", supply: 40 },
  { id: "icon-allnighter", kind: "icon", name: "All-nighter", desc: "One bright idea in the dark", price: 350, minLevel: 3, rarity: "rare", drop: "finals" },
  { id: "title-finals", kind: "title", name: "Survived finals", desc: "Made it through finals season", price: 800, minLevel: 4, rarity: "epic", drop: "finals" },
  { id: "title-finalsmentor", kind: "title", name: "Finals mentor", desc: "Only Guides could buy it", price: 1000, rarity: "mythic", drop: "finals", supply: 10, guideBuy: true },
  // New Year
  { id: "flame-champagne", kind: "flame", name: "Champagne", desc: "Pale gold and fizzing", price: 2600, minLevel: 8, rarity: "mythic", drop: "new-year", supply: 20 },
  { id: "glow-countdown", kind: "glow", name: "Countdown", desc: "Gold and violet at midnight", price: 900, minLevel: 5, rarity: "epic", drop: "new-year", supply: 40 },
  { id: "icon-midnightspark", kind: "icon", name: "Midnight spark", desc: "The first spark of 2027", price: 350, minLevel: 3, rarity: "rare", drop: "new-year" },
  { id: "title-2027", kind: "title", name: "Twenty twenty-seven", desc: "Started the year on Docket", price: 300, rarity: "rare", drop: "new-year" },
  { id: "flame-balldrop", kind: "flame", name: "Ball drop", desc: "Silver and gold. Only Guides could buy it", price: 1400, rarity: "mythic", drop: "new-year", supply: 10, guideBuy: true },
  // Deep Winter
  { id: "flame-polaraurora", kind: "flame", name: "Polar aurora", desc: "Green fire under violet skies", price: 2600, minLevel: 8, rarity: "mythic", drop: "deep-winter", supply: 20 },
  { id: "glow-polar", kind: "glow", name: "Polar night", desc: "Blue dark with a green edge", price: 900, minLevel: 5, rarity: "epic", drop: "deep-winter", supply: 40 },
  { id: "icon-snowline", kind: "icon", name: "Snowline", desc: "Pines under fresh snow", price: 350, minLevel: 3, rarity: "rare", drop: "deep-winter" },
  { id: "title-coldblooded", kind: "title", name: "Cold-blooded", desc: "Nothing slows you down", price: 300, rarity: "rare", drop: "deep-winter" },
  { id: "glow-northstar", kind: "glow", name: "North star", desc: "One cold bright point. Only Guides could buy it", price: 1200, rarity: "mythic", drop: "deep-winter", supply: 10, guideBuy: true },
];

/* --------------------------------------------------------------- Sets
   Themed sets of five to seven pieces across every slot. Buy the pieces one
   by one, or the whole set at 20% off in the week it's featured. Own every
   piece and the set's own title is yours, free, and worth Legendary points. */

export type ItemSet = { id: string; name: string; tagline: string; color: string; reward: string };
export const SETS: ItemSet[] = [
  { id: "study", name: "Study Hall", tagline: "Oak desks, lamplight and a candle burning low", color: "#b45309", reward: "title-headlibrarian" },
  { id: "lab", name: "Lab Coat", tagline: "Glassware, circuits and a little plasma", color: "#0d9488", reward: "title-nobel" },
  { id: "travel", name: "Jet Lag", tagline: "Boarding passes and golden hour at 30,000 feet", color: "#2563eb", reward: "title-worldtraveler" },
  { id: "stage", name: "Encore", tagline: "Spotlights, neon and one more song", color: "#c026d3", reward: "title-platinum" },
  { id: "koi", name: "Koi Pond", tagline: "Jade, lotus and very still water", color: "#0f766e", reward: "title-zenmaster" },
  { id: "arcade", name: "Arcade", tagline: "Pixels, CRT glow and a new high score", color: "#db2777", reward: "title-finalboss" },
  { id: "glass", name: "Liquid Glass", tagline: "Clear glass, daylight and a soft bright ring", color: "#38bdf8", reward: "title-glassblower" },
];
export const setById = (id: string | undefined) => SETS.find((x) => x.id === id);

const SET_ITEMS: ShopItem[] = [
  // Study Hall
  { id: "icon-study", kind: "icon", name: "Open book", desc: "Ivory pages on warm walnut", price: 320, minLevel: 3, rarity: "rare", set: "study" },
  { id: "frame-oak", kind: "frame", name: "Oak", desc: "Polished grain that slowly turns", price: 850, minLevel: 6, rarity: "epic", set: "study" },
  { id: "flame-candle", kind: "flame", name: "Candlelight", desc: "Soft wax and a steady amber flame", price: 950, minLevel: 6, rarity: "epic", set: "study" },
  { id: "glow-lamplight", kind: "glow", name: "Lamplight", desc: "A green banker's lamp at midnight", price: 300, minLevel: 3, rarity: "rare", set: "study" },
  { id: "fx-pages", kind: "effect", name: "Turning pages", desc: "Paper scraps flutter out", price: 900, minLevel: 6, rarity: "epic", set: "study" },
  { id: "title-studyhall", kind: "title", name: "Study hall regular", desc: "Same seat every day", price: 120, rarity: "common", set: "study" },
  // Lab Coat
  { id: "icon-flask", kind: "icon", name: "Flask", desc: "Something green and bubbling", price: 320, minLevel: 3, rarity: "rare", set: "lab" },
  { id: "frame-circuit", kind: "frame", name: "Circuit", desc: "Traces of green and cyan current", price: 900, minLevel: 6, rarity: "epic", set: "lab" },
  { id: "flame-plasma", kind: "flame", name: "Plasma", desc: "Cyan and magenta at a million degrees", price: 2200, minLevel: 10, rarity: "legendary", set: "lab" },
  { id: "glow-reactor", kind: "glow", name: "Reactor", desc: "A safe, mostly, green core", price: 320, minLevel: 3, rarity: "rare", set: "lab" },
  { id: "fx-atoms", kind: "effect", name: "Atoms", desc: "Electrons spin out of every check", price: 950, minLevel: 6, rarity: "epic", set: "lab" },
  { id: "title-madscientist", kind: "title", name: "Mad scientist", desc: "It worked in the lab", price: 300, minLevel: 3, rarity: "rare", set: "lab" },
  // Jet Lag
  { id: "icon-plane", kind: "icon", name: "Window seat", desc: "Wheels up, sky blue", price: 320, minLevel: 3, rarity: "rare", set: "travel" },
  { id: "frame-passport", kind: "frame", name: "Passport", desc: "Navy, red and a gold stamp", price: 850, minLevel: 6, rarity: "epic", set: "travel" },
  { id: "flame-goldenhour", kind: "flame", name: "Golden hour", desc: "Orange into violet over the wing", price: 1000, minLevel: 6, rarity: "epic", set: "travel" },
  { id: "glow-goldenhour", kind: "glow", name: "Sunset gate", desc: "Warm light through the terminal glass", price: 300, minLevel: 3, rarity: "rare", set: "travel" },
  { id: "sound-boarding", kind: "sound", name: "Now boarding", desc: "The two note cabin chime", price: 350, minLevel: 3, rarity: "rare", set: "travel" },
  { id: "title-frequentflyer", kind: "title", name: "Frequent flyer", desc: "Always going somewhere", price: 140, rarity: "common", set: "travel" },
  // Encore
  { id: "icon-mic", kind: "icon", name: "Mic drop", desc: "Magenta, center stage", price: 340, minLevel: 3, rarity: "rare", set: "stage" },
  { id: "frame-spotlight", kind: "frame", name: "Spotlight", desc: "White light sweeping the ring", price: 900, minLevel: 6, rarity: "epic", set: "stage" },
  { id: "flame-neonpink", kind: "flame", name: "Neon sign", desc: "Hot pink tubes buzzing in the dark", price: 2400, minLevel: 10, rarity: "legendary", set: "stage" },
  { id: "glow-stage", kind: "glow", name: "Stage lights", desc: "Magenta and violet wash", price: 320, minLevel: 3, rarity: "rare", set: "stage" },
  { id: "sound-encore", kind: "sound", name: "Encore", desc: "A bright rising chord", price: 800, minLevel: 6, rarity: "epic", set: "stage" },
  { id: "fx-spotlight", kind: "effect", name: "Curtain call", desc: "Stars and a magenta spotlight ring", price: 950, minLevel: 6, rarity: "epic", set: "stage" },
  { id: "title-headliner", kind: "title", name: "Headliner", desc: "Top of the poster", price: 380, minLevel: 3, rarity: "rare", set: "stage" },
  // Koi Pond
  { id: "icon-lotus", kind: "icon", name: "Lotus", desc: "Pink petals on jade water", price: 320, minLevel: 3, rarity: "rare", set: "koi" },
  { id: "frame-jade", kind: "frame", name: "Jade", desc: "Carved green stone, slowly turning", price: 850, minLevel: 6, rarity: "epic", set: "koi" },
  { id: "flame-koi", kind: "flame", name: "Koi", desc: "White and orange, like the fish", price: 1000, minLevel: 6, rarity: "epic", set: "koi" },
  { id: "glow-pond", kind: "glow", name: "Still pond", desc: "Teal water and soft light", price: 300, minLevel: 3, rarity: "rare", set: "koi" },
  { id: "title-stillwaters", kind: "title", name: "Still waters", desc: "Calm, and deep", price: 120, rarity: "common", set: "koi" },
  // Arcade
  { id: "icon-arcade", kind: "icon", name: "Insert coin", desc: "Cyan and magenta pixels", price: 340, minLevel: 3, rarity: "rare", set: "arcade" },
  { id: "frame-pixel", kind: "frame", name: "8-bit", desc: "Hard pixel edges in four colors", price: 900, minLevel: 6, rarity: "epic", set: "arcade" },
  { id: "flame-8bit", kind: "flame", name: "Extra life", desc: "A green power-up flame", price: 950, minLevel: 6, rarity: "epic", set: "arcade" },
  { id: "glow-crt", kind: "glow", name: "CRT", desc: "Blue-green screen glow", price: 300, minLevel: 3, rarity: "rare", set: "arcade" },
  { id: "fx-pixel", kind: "effect", name: "Pixel burst", desc: "Square pixels pop out", price: 900, minLevel: 6, rarity: "epic", set: "arcade" },
  { id: "title-highscore", kind: "title", name: "High score", desc: "Top of the board", price: 300, minLevel: 3, rarity: "rare", set: "arcade" },
  // Liquid Glass (Nov 29, 2026): made for Docket's glass look
  { id: "icon-glass", kind: "icon", name: "Glass marble", desc: "A clear marble holding the sky", price: 320, minLevel: 3, rarity: "rare", set: "glass" },
  { id: "frame-glass", kind: "frame", name: "Liquid glass", desc: "A thick clear rim with light running round it", price: 900, minLevel: 6, rarity: "epic", set: "glass" },
  { id: "flame-glass", kind: "flame", name: "Clear flame", desc: "Ice white with a blue heart", price: 950, minLevel: 6, rarity: "epic", set: "glass" },
  { id: "glow-glass", kind: "glow", name: "Daylight", desc: "Morning light through a window", price: 300, minLevel: 3, rarity: "rare", set: "glass" },
  { id: "fx-glass", kind: "effect", name: "Bubbles", desc: "Clear bubbles float up and pop", price: 900, minLevel: 6, rarity: "epic", set: "glass" },
  { id: "sound-glass", kind: "sound", name: "Crystal", desc: "A fingertip on a glass rim", price: 350, minLevel: 3, rarity: "rare", set: "glass" },
  { id: "title-clearhead", kind: "title", name: "Clear head", desc: "Nothing on your mind but the next thing", price: 120, rarity: "common", set: "glass" },
  // Set rewards: free when the set is complete
  { id: "title-headlibrarian", kind: "title", name: "Head librarian", desc: "Complete the Study Hall set", price: 0, rarity: "legendary", setReward: "study" },
  { id: "title-nobel", kind: "title", name: "Nobel material", desc: "Complete the Lab Coat set", price: 0, rarity: "legendary", setReward: "lab" },
  { id: "title-worldtraveler", kind: "title", name: "World traveler", desc: "Complete the Jet Lag set", price: 0, rarity: "legendary", setReward: "travel" },
  { id: "title-platinum", kind: "title", name: "Platinum record", desc: "Complete the Encore set", price: 0, rarity: "legendary", setReward: "stage" },
  { id: "title-zenmaster", kind: "title", name: "Zen master", desc: "Complete the Koi Pond set", price: 0, rarity: "legendary", setReward: "koi" },
  { id: "title-finalboss", kind: "title", name: "Final boss", desc: "Complete the Arcade set", price: 0, rarity: "legendary", setReward: "arcade" },
  { id: "title-glassblower", kind: "title", name: "Glassblower", desc: "Complete the Liquid Glass set", price: 0, rarity: "legendary", setReward: "glass" },
  // Standalone showpieces
  { id: "frame-prismglass", kind: "frame", name: "Prism glass", desc: "Clear glass that splits the light into color", price: 2400, minLevel: 10, rarity: "legendary" },
  { id: "frame-eclipse", kind: "frame", name: "Eclipse", desc: "A black sun with a gold corona", price: 2600, minLevel: 12, rarity: "legendary" },
  { id: "icon-comet", kind: "icon", name: "Comet", desc: "A streak of white across deep blue", price: 2000, minLevel: 10, rarity: "legendary" },
  { id: "title-untouchable", kind: "title", name: "Untouchable", desc: "Nobody's catching you", price: 2200, minLevel: 12, rarity: "legendary" },
];

// Existing pieces that belong to a set.
const JOINS: Record<string, string> = { "sound-zen": "koi", "sound-arcade": "arcade" };

/* ------------------------------------------------- Banners and names
   Two slots that show on the league board: a banner behind your row and a
   style for your name. */

export const BANNERS: Record<string, string> = {
  "banner-dawn": "linear-gradient(110deg, #fde68a 0%, #fbcfe8 55%, #c4b5fd 100%)",
  "banner-wb-night": "url(/shop-art/winter-night.svg) center 62% / cover no-repeat, linear-gradient(180deg, #0b1636, #27477f)",
  "banner-hd-firstsnow": "url(/shop-art/first-snow.svg) center 60% / cover no-repeat, linear-gradient(180deg, #fbcfe8, #dbeafe)",
  "banner-hd-fireside": "url(/shop-art/fireside.svg) center 55% / cover no-repeat, linear-gradient(180deg, #7c2d12, #431407)",
  "banner-hd-eve": "url(/shop-art/holiday-eve.svg) center 58% / cover no-repeat, linear-gradient(180deg, #0b1636, #1e3a5f)",
  "banner-hd-midnight": "url(/shop-art/midnight.svg) center 45% / cover no-repeat, linear-gradient(180deg, #0c0a2a, #3b0764)",
  "banner-stringlights": "radial-gradient(circle at 8% 38%, #fde047 0 3px, transparent 5px), radial-gradient(circle at 24% 52%, #f87171 0 3px, transparent 5px), radial-gradient(circle at 40% 40%, #4ade80 0 3px, transparent 5px), radial-gradient(circle at 56% 54%, #60a5fa 0 3px, transparent 5px), radial-gradient(circle at 72% 40%, #f472b6 0 3px, transparent 5px), radial-gradient(circle at 88% 52%, #fde047 0 3px, transparent 5px), linear-gradient(170deg, transparent 44%, rgba(255,255,255,0.25) 45%, transparent 47%), linear-gradient(110deg, #0f172a, #1e293b 60%, #312e81)",
  "banner-snowypines": "radial-gradient(circle at 15% 20%, #fff 0 1.5px, transparent 2.5px), radial-gradient(circle at 45% 35%, #fff 0 1px, transparent 2px), radial-gradient(circle at 75% 15%, #fff 0 1.5px, transparent 2.5px), radial-gradient(circle at 90% 40%, #fff 0 1px, transparent 2px), linear-gradient(180deg, transparent 62%, #f8fafc 62%), conic-gradient(from 150deg at 20% 30%, transparent 0 60deg, #166534 60deg 120deg, transparent 120deg), conic-gradient(from 150deg at 60% 25%, transparent 0 60deg, #15803d 60deg 120deg, transparent 120deg), linear-gradient(180deg, #1e3a8a, #60a5fa)",
  "banner-candystripe": "repeating-linear-gradient(135deg, #fff 0 10px, #e11d48 10px 20px, #fff 20px 26px, #16a34a 26px 30px)",
  "banner-cabin": "radial-gradient(60% 120% at 50% 110%, rgba(251,146,60,0.75), transparent 60%), radial-gradient(circle at 30% 30%, #fde68a 0 2px, transparent 4px), radial-gradient(circle at 70% 25%, #fde68a 0 2px, transparent 4px), linear-gradient(110deg, #431407, #7c2d12 55%, #1c1917)",
  "banner-advent": "radial-gradient(circle at 85% 30%, #fde68a 0 6px, rgba(253,230,138,0.35) 7px, transparent 18px), linear-gradient(110deg, #7f1d1d, #b91c1c 45%, #14532d)",
  "banner-meadow": "linear-gradient(110deg, #bbf7d0 0%, #a7f3d0 40%, #bae6fd 100%)",
  "banner-dusk": "linear-gradient(110deg, #fdba74 0%, #f472b6 50%, #6366f1 100%)",
  "banner-ocean": "linear-gradient(110deg, #67e8f9 0%, #3b82f6 60%, #1e3a8a 100%)",
  "banner-grid": "linear-gradient(rgba(99,102,241,0.18) 1px, transparent 1px) 0 0 / 14px 14px, linear-gradient(90deg, rgba(99,102,241,0.18) 1px, transparent 1px) 0 0 / 14px 14px, linear-gradient(110deg, #e0e7ff, #f5f3ff)",
  "banner-stripes": "repeating-linear-gradient(135deg, #fef3c7 0 12px, #fde68a 12px 24px)",
  "banner-confetti": "radial-gradient(circle at 12% 30%, #f472b6 0 3px, transparent 4px), radial-gradient(circle at 38% 70%, #60a5fa 0 3px, transparent 4px), radial-gradient(circle at 64% 25%, #facc15 0 3px, transparent 4px), radial-gradient(circle at 86% 65%, #34d399 0 3px, transparent 4px), linear-gradient(110deg, #fff7ed, #fdf2f8)",
  "banner-aurora": "radial-gradient(120% 140% at 0% 100%, rgba(52,211,153,0.75), transparent 55%), radial-gradient(120% 140% at 100% 0%, rgba(168,85,247,0.7), transparent 55%), linear-gradient(110deg, #0f172a, #1e1b4b)",
  "banner-holo": "linear-gradient(110deg, #fda4af, #fde68a, #86efac, #7dd3fc, #c4b5fd, #f0abfc)",
  "banner-midnight": "radial-gradient(circle at 20% 40%, #fff 0 1px, transparent 2px), radial-gradient(circle at 60% 20%, #fff 0 1px, transparent 2px), radial-gradient(circle at 80% 70%, #fff 0 1.5px, transparent 2.5px), radial-gradient(circle at 40% 80%, #fff 0 1px, transparent 2px), linear-gradient(110deg, #0b1020, #1e1b4b)",
  "banner-gold": "linear-gradient(110deg, #78350f, #f59e0b 30%, #fde68a 50%, #f59e0b 70%, #78350f)",
  "banner-guide": "linear-gradient(110deg, #fff7d6, #fbbf24 45%, #fffbeb 60%, #d97706)",
  "banner-frostline": "linear-gradient(110deg, #e0f2fe, #bae6fd 40%, #f0f9ff 60%, #7dd3fc)",
  "banner-solstice": "radial-gradient(120% 160% at 50% 120%, rgba(253,224,71,0.8), transparent 55%), linear-gradient(110deg, #082f49, #312e81 60%, #4c1d95)",
};
/** Banners that are dark enough to need light text over them. */
export const DARK_BANNERS = new Set(["banner-wb-night", "banner-hd-fireside", "banner-hd-eve", "banner-hd-midnight", "banner-stringlights", "banner-snowypines", "banner-cabin", "banner-advent", "banner-aurora", "banner-midnight", "banner-ocean", "banner-dusk", "banner-solstice", "banner-gold"]);

export const NAME_STYLES: Record<string, string> = {
  "name-sunset": "linear-gradient(90deg, #f97316, #db2777)",
  "name-hd-frost": "linear-gradient(100deg, #38bdf8 0%, #a5f3fc 30%, #6366f1 55%, #38bdf8 80%, #e0f2fe 100%)",
  "name-hd-ribbon": "linear-gradient(100deg, #b91c1c 0%, #ef4444 30%, #f59e0b 50%, #dc2626 70%, #991b1b 100%)",
  "name-hd-gold": "linear-gradient(100deg, #a16207 0%, #facc15 25%, #fef3c7 45%, #eab308 60%, #f472b6 85%, #a855f7 100%)",
  "name-ocean": "linear-gradient(90deg, #0ea5e9, #4f46e5)",
  "name-forest": "linear-gradient(90deg, #16a34a, #0d9488)",
  "name-candy": "linear-gradient(90deg, #ec4899, #8b5cf6, #06b6d4)",
  "name-gold": "linear-gradient(90deg, #b45309, #f59e0b, #b45309)",
  "name-rainbow": "linear-gradient(90deg, #ef4444, #f59e0b, #22c55e, #3b82f6, #a855f7)",
  "name-aurora": "linear-gradient(90deg, #10b981, #06b6d4, #8b5cf6)",
  "name-frost": "linear-gradient(90deg, #0284c7, #67e8f9, #0284c7)",
  "name-candycane": "repeating-linear-gradient(90deg, #e11d48 0 8px, #fb7185 8px 16px)",
  "name-tinsel": "linear-gradient(90deg, #b45309, #fde68a, #16a34a, #fde68a, #b91c1c)",
};

/* ---------------------------------------------------------- Companions
   A small creature that lives on your Summary and grows as you finish
   work. Buy an egg; it hatches and grows with the XP you earn after.
   Drawn in components/rewards/pet.tsx. */

export type Species = "sprout" | "mochi" | "owl" | "fox" | "dragon";
export const PETS: Record<string, { species: Species; body: string; belly: string; accent: string }> = {
  "pet-sprout": { species: "sprout", body: "#86efac", belly: "#dcfce7", accent: "#16a34a" },
  "pet-mochi": { species: "mochi", body: "#fbcfe8", belly: "#fff1f2", accent: "#db2777" },
  "pet-owl": { species: "owl", body: "#c4a484", belly: "#f5e6c8", accent: "#7c4a1e" },
  "pet-fox": { species: "fox", body: "#fb923c", belly: "#fff7ed", accent: "#9a3412" },
  "pet-dragon": { species: "dragon", body: "#818cf8", belly: "#e0e7ff", accent: "#4338ca" },
  "pet-frostfox": { species: "fox", body: "#bae6fd", belly: "#f0f9ff", accent: "#0284c7" },
  "pet-goldowl": { species: "owl", body: "#fcd34d", belly: "#fffbeb", accent: "#b45309" },
  "pet-penguin": { species: "owl", body: "#334155", belly: "#f8fafc", accent: "#f59e0b" },
  "pet-reindeer": { species: "fox", body: "#a16207", belly: "#fef3c7", accent: "#dc2626" },
  "pet-snowmochi": { species: "mochi", body: "#f8fafc", belly: "#e0f2fe", accent: "#ef4444" },
};

const NEW_KINDS: ShopItem[] = [
  // Banners
  { id: "banner-dawn", kind: "banner", name: "Dawn", desc: "Gold into pink into lilac", price: 120, rarity: "common" },
  { id: "banner-meadow", kind: "banner", name: "Meadow", desc: "Soft greens and sky", price: 120, rarity: "common" },
  { id: "banner-stripes", kind: "banner", name: "Lemonade", desc: "Warm yellow stripes", price: 150, rarity: "common" },
  { id: "banner-grid", kind: "banner", name: "Graph paper", desc: "For the math people", price: 320, minLevel: 3, rarity: "rare" },
  { id: "banner-confetti", kind: "banner", name: "Confetti", desc: "Every day is a party", price: 340, minLevel: 3, rarity: "rare" },
  { id: "banner-dusk", kind: "banner", name: "Dusk", desc: "Orange to violet", price: 380, minLevel: 3, rarity: "rare" },
  { id: "banner-ocean", kind: "banner", name: "Deep water", desc: "Cyan into navy", price: 850, minLevel: 6, rarity: "epic" },
  { id: "banner-midnight", kind: "banner", name: "Night sky", desc: "Stars on deep indigo", price: 950, minLevel: 6, rarity: "epic" },
  { id: "banner-holo", kind: "banner", name: "Holo", desc: "Every color, polished", price: 2200, minLevel: 10, rarity: "legendary" },
  { id: "banner-aurora", kind: "banner", name: "Aurora", desc: "Northern lights behind your name", price: 2600, minLevel: 10, rarity: "legendary" },
  { id: "banner-gold", kind: "banner", name: "Gold bar", desc: "Pure, loud gold", price: 3000, minLevel: 12, rarity: "legendary" },
  { id: "banner-guide", kind: "banner", name: "Guide banner", desc: "Only Docket Guides have this", price: 0, guideOnly: true, guideTier: "guide" },
  // Name styles
  { id: "name-sunset", kind: "namestyle", name: "Sunset name", desc: "Your name in orange and pink", price: 300, minLevel: 3, rarity: "rare" },
  { id: "name-ocean", kind: "namestyle", name: "Ocean name", desc: "Your name in blue and indigo", price: 300, minLevel: 3, rarity: "rare" },
  { id: "name-forest", kind: "namestyle", name: "Forest name", desc: "Your name in green and teal", price: 300, minLevel: 3, rarity: "rare" },
  { id: "name-candy", kind: "namestyle", name: "Candy name", desc: "Pink, violet and cyan", price: 900, minLevel: 6, rarity: "epic" },
  { id: "name-gold", kind: "namestyle", name: "Gold name", desc: "Your name in gold leaf", price: 2400, minLevel: 10, rarity: "legendary" },
  { id: "name-rainbow", kind: "namestyle", name: "Rainbow name", desc: "Every color, end to end", price: 2800, minLevel: 12, rarity: "legendary" },
  // Companions (eggs that hatch)
  { id: "pet-sprout", kind: "pet", name: "Sprout", desc: "A little plant that grows leaves as you work", price: 400, minLevel: 2, rarity: "rare" },
  { id: "pet-mochi", kind: "pet", name: "Mochi", desc: "A round little hamster that bounces when you finish things", price: 450, minLevel: 3, rarity: "rare" },
  { id: "pet-owl", kind: "pet", name: "Hoot", desc: "A study owl that stays up with you", price: 1000, minLevel: 6, rarity: "epic" },
  { id: "pet-fox", kind: "pet", name: "Ember fox", desc: "A quick orange fox with a big tail", price: 1100, minLevel: 6, rarity: "epic" },
  { id: "pet-dragon", kind: "pet", name: "Drake", desc: "A tiny dragon that grows wings", price: 3200, minLevel: 12, rarity: "legendary" },
  // Boosts
  { id: "boost-rush", kind: "boost", name: "Gem Rush", desc: "Double gems on everything you finish for 2 hours. Up to 300 extra", price: 250, minLevel: 4, rarity: "rare" },
  { id: "boost-hour", kind: "boost", name: "Power hour", desc: "Double gems on everything you finish for 1 hour. Up to 300 extra", price: 120, minLevel: 2, rarity: "common", hours: 1 },
  { id: "boost-marathon", kind: "boost", name: "Study marathon", desc: "Double gems on everything you finish for 5 hours. Up to 300 extra", price: 480, minLevel: 8, rarity: "epic", hours: 5 },
  // Docket Pass pieces (Winter '26)
  { id: "banner-frostline", kind: "banner", name: "Frostline", desc: "Docket Pass, Winter '26", price: 0, rarity: "epic", pass: "winter-26" },
  { id: "name-frost", kind: "namestyle", name: "Frost name", desc: "Docket Pass, Winter '26", price: 0, rarity: "epic", pass: "winter-26" },
  { id: "pet-frostfox", kind: "pet", name: "Frost fox", desc: "Docket Pass, Winter '26", price: 0, rarity: "legendary", pass: "winter-26" },
  { id: "title-winterpass", kind: "title", name: "Winter '26", desc: "Docket Pass, Winter '26", price: 0, rarity: "rare", pass: "winter-26" },
  { id: "name-aurora", kind: "namestyle", name: "Aurora name", desc: "Docket Pass, Winter '26", price: 0, rarity: "legendary", pass: "winter-26" },
  { id: "banner-solstice", kind: "banner", name: "Solstice", desc: "Docket Pass, Winter '26, the last tier", price: 0, rarity: "legendary", pass: "winter-26" },
  { id: "title-seasonlegend", kind: "title", name: "Season legend", desc: "Reached the top of the Winter '26 pass", price: 0, rarity: "legendary", pass: "winter-26" },
  { id: "pet-goldowl", kind: "pet", name: "Gold owl", desc: "Only for OG Guides", price: 0, guideOnly: true, guideTier: "og" },
];

/* ---------------------------------------------------- Holidays on Docket
   Sold for candy canes in the Winter Market (see lib/rewards/holiday.ts).
   price 0 keeps them out of the gem shop; `canes` is the price. Advent and
   invite pieces have no cane price: they only come from doors and friends. */
const HOLIDAY_ITEMS: ShopItem[] = [
  { id: "icon-candycane", kind: "icon", name: "Candy cane", desc: "Red and white, slightly bent", price: 0, canes: 60, rarity: "common", holiday: true },
  { id: "icon-gingerbread", kind: "icon", name: "Gingerbread", desc: "Iced buttons and a crooked smile", price: 0, canes: 80, rarity: "common", holiday: true },
  { id: "icon-cocoa", kind: "icon", name: "Cocoa", desc: "A warm mug with marshmallows", price: 0, canes: 80, rarity: "common", holiday: true },
  { id: "icon-ornament", kind: "icon", name: "Ornament", desc: "Deep blue glass with a gold cap", price: 0, canes: 120, rarity: "rare", holiday: true },
  { id: "icon-snowman", kind: "icon", name: "Snowman", desc: "Carrot nose, scarf, slightly lopsided", price: 0, canes: 120, rarity: "rare", holiday: true },
  { id: "icon-wreath", kind: "icon", name: "Wreath", desc: "Evergreen with a red bow", price: 0, canes: 140, rarity: "rare", holiday: true },
  { id: "icon-snowglobe", kind: "icon", name: "Snow globe", desc: "A tiny village in a storm", price: 0, canes: 220, rarity: "epic", holiday: true },
  { id: "frame-tinsel", kind: "frame", name: "Tinsel", desc: "Gold and silver, a little sparkly", price: 0, canes: 140, rarity: "rare", holiday: true },
  { id: "frame-candystripe", kind: "frame", name: "Candy stripe", desc: "A peppermint twist all the way round", price: 0, canes: 160, rarity: "rare", holiday: true },
  { id: "frame-frosted", kind: "frame", name: "Frosted glass", desc: "Ice crystals creeping in from the edge", price: 0, canes: 240, rarity: "epic", holiday: true },
  { id: "flame-peppermint", kind: "flame", name: "Peppermint", desc: "A red and white streak flame", price: 0, canes: 260, rarity: "epic", holiday: true },
  { id: "flame-evergreen", kind: "flame", name: "Evergreen", desc: "Pine green with a gold tip", price: 0, canes: 260, rarity: "epic", holiday: true },
  { id: "fx-snowfall", kind: "effect", name: "Snowfall", desc: "A flurry of snowflakes", price: 0, canes: 180, rarity: "rare", holiday: true },
  { id: "fx-giftburst", kind: "effect", name: "Gift burst", desc: "Ribbons and tiny presents", price: 0, canes: 280, rarity: "epic", holiday: true },
  { id: "sound-sleighbells", kind: "sound", name: "Sleigh bells", desc: "A quick jingle", price: 0, canes: 120, rarity: "rare", holiday: true },
  { id: "banner-stringlights", kind: "banner", name: "String lights", desc: "Colored bulbs on a dark night", price: 0, canes: 160, rarity: "rare", holiday: true },
  { id: "banner-snowypines", kind: "banner", name: "Snowy pines", desc: "Pines, blue sky and fresh snow", price: 0, canes: 160, rarity: "rare", holiday: true },
  { id: "banner-candystripe", kind: "banner", name: "Peppermint", desc: "Candy stripes, red, white and green", price: 0, canes: 120, rarity: "common", holiday: true },
  { id: "banner-cabin", kind: "banner", name: "Cabin", desc: "A fire glowing inside on a cold night", price: 0, canes: 220, rarity: "epic", holiday: true },
  { id: "name-candycane", kind: "namestyle", name: "Candy cane", desc: "Your name in peppermint stripes", price: 0, canes: 180, rarity: "rare", holiday: true },
  { id: "name-tinsel", kind: "namestyle", name: "Tinsel", desc: "Gold, green and red", price: 0, canes: 220, rarity: "epic", holiday: true },
  { id: "pet-penguin", kind: "pet", name: "Penguin", desc: "Waddles a little faster when you finish things", price: 0, canes: 400, rarity: "legendary", holiday: true },
  { id: "pet-reindeer", kind: "pet", name: "Reindeer", desc: "Red nose, very proud of it", price: 0, canes: 400, rarity: "legendary", holiday: true },
  { id: "title-holiday26", kind: "title", name: "Holiday 2026", desc: "Here for the first Docket holidays", price: 0, canes: 100, rarity: "rare", holiday: true },
  { id: "title-elf", kind: "title", name: "Chief elf", desc: "Gets everything done before the 25th", price: 0, canes: 300, rarity: "epic", holiday: true },
  // Advent doors only
  { id: "icon-advent-star", kind: "icon", name: "Advent star", desc: "From door 5 of the advent calendar", price: 0, rarity: "rare", holiday: true, giftOnly: true },
  { id: "sound-musicbox", kind: "sound", name: "Music box", desc: "From door 11 of the advent calendar", price: 0, rarity: "rare", holiday: true, giftOnly: true },
  { id: "banner-advent", kind: "banner", name: "Advent", desc: "From door 17 of the advent calendar", price: 0, rarity: "epic", holiday: true, giftOnly: true },
  { id: "frame-advent", kind: "frame", name: "Christmas Eve", desc: "Behind the last advent door", price: 0, rarity: "legendary", holiday: true, giftOnly: true },
  // Holiday invites only
  { id: "icon-giftbox", kind: "icon", name: "Gift box", desc: "For inviting a friend over the holidays", price: 0, rarity: "epic", holiday: true, giftOnly: true },
  { id: "pet-snowmochi", kind: "pet", name: "Snow mochi", desc: "For inviting a friend over the holidays", price: 0, rarity: "legendary", holiday: true, giftOnly: true },
];
/** What's sold for canes. */
export const WINTER_MARKET = HOLIDAY_ITEMS.filter((i) => i.canes);

/* ------------------------------------------------- Holiday event 2026
   The event shop (lib/rewards/holiday-event.ts), in gems like everything
   else. A core collection for the whole event, and a drop of 4 new pieces
   every Monday that's gone the next Monday. Drawn for the event:
   public/shop-art/candy-cane.svg, winter-night.svg, first-snow.svg,
   fireside.svg, holiday-eve.svg, midnight.svg. Owned pieces stay yours. */
export type HolidayDrop = { week: number; id: string; name: string; tagline: string; starts: string; ends: string; color: string; color2: string };
export const HOLIDAY_DROPS: HolidayDrop[] = [
  { week: 1, id: "first-snow", name: "First Snow", tagline: "Pink skies, fresh powder and a snowman with opinions", starts: "2026-12-07", ends: "2026-12-14", color: "#f9a8d4", color2: "#93c5fd" },
  { week: 2, id: "fireside", name: "Fireside", tagline: "Cocoa, a crackling fire and snow on the window", starts: "2026-12-14", ends: "2026-12-21", color: "#f97316", color2: "#7c2d12" },
  { week: 3, id: "holiday-eve", name: "Holiday Eve", tagline: "The whole town lit up, one night only", starts: "2026-12-21", ends: "2026-12-28", color: "#dc2626", color2: "#166534" },
  { week: 4, id: "midnight", name: "Midnight", tagline: "Fireworks over the city. Hello, 2027", starts: "2026-12-28", ends: "2027-01-05", color: "#facc15", color2: "#4c1d95" },
];
export const holidayDropOf = (week: number | undefined) => HOLIDAY_DROPS.find((d) => d.week === week) ?? null;
const EV = "holiday-26";
const evCore = (i: Omit<ShopItem, "added" | "event" | "starts" | "ends">): ShopItem => ({ ...i, event: EV, added: "2026-12-09", starts: "2026-12-09", ends: "2027-01-05" });
const evDrop = (week: number, i: Omit<ShopItem, "added" | "event" | "starts" | "ends" | "week">): ShopItem => {
  const d = HOLIDAY_DROPS[week - 1];
  return { ...i, event: EV, week, added: d.starts, starts: d.starts, ends: d.ends };
};
export const HOLIDAY_EVENT_ITEMS: ShopItem[] = [
  // The collection, all event long
  evCore({ id: "icon-hd-badge", kind: "icon", name: "Holidays 2026", desc: "Proof you were here for the first one", price: 100, rarity: "common" }),
  evCore({ id: "icon-wb-snowflake", kind: "icon", name: "First flake", desc: "One perfect snowflake", price: 100, rarity: "common" }),
  evCore({ id: "icon-wb-penguin", kind: "icon", name: "Penguin", desc: "Dressed for the weather already", price: 100, rarity: "common" }),
  evCore({ id: "icon-wb-sparkles", kind: "icon", name: "Frost sparkle", desc: "Cold air, bright morning", price: 100, rarity: "common" }),
  evCore({ id: "icon-wb-candycane", kind: "icon", name: "Candy cane", desc: "Peppermint, with a little green bow", price: 300, rarity: "rare" }),
  evCore({ id: "icon-wb-tree", kind: "icon", name: "Evergreen", desc: "Lights on, all night", price: 300, rarity: "rare" }),
  evCore({ id: "icon-wb-lantern", kind: "icon", name: "Lantern", desc: "A warm light for long nights", price: 300, rarity: "rare" }),
  evCore({ id: "icon-wb-deer", kind: "icon", name: "Reindeer", desc: "Quiet in the snow", price: 300, rarity: "rare" }),
  evCore({ id: "aa-bg-wb-peppermint", kind: "avatar", part: "bg", name: "Peppermint", desc: "Candy pink with snow dots", price: 300, rarity: "rare" }),
  evCore({ id: "icon-wb-polarbear", kind: "icon", name: "Polar bear", desc: "Big, soft, unbothered", price: 800, rarity: "epic" }),
  evCore({ id: "aa-bg-wb-night", kind: "avatar", part: "bg", name: "Northern lights", desc: "Your character under the aurora", price: 800, rarity: "epic" }),
  evCore({ id: "banner-wb-night", kind: "banner", name: "Northern lights", desc: "Aurora over the pines, a cabin and one candy cane", price: 2400, rarity: "legendary" }),
  // Week 1: First Snow
  evDrop(1, { id: "icon-wb-snowman", kind: "icon", name: "Snow day", desc: "Built before breakfast", price: 100, rarity: "common" }),
  evDrop(1, { id: "name-hd-frost", kind: "namestyle", name: "Frostbite", desc: "Your name, iced over", price: 300, rarity: "rare" }),
  evDrop(1, { id: "aa-bg-hd-firstsnow", kind: "avatar", part: "bg", name: "First snow", desc: "Stand in the first snow of the year", price: 300, rarity: "rare" }),
  evDrop(1, { id: "banner-hd-firstsnow", kind: "banner", name: "First snow", desc: "Pink dawn, fresh powder and a proud snowman", price: 800, rarity: "epic" }),
  // Week 2: Fireside
  evDrop(2, { id: "icon-wb-cocoa", kind: "icon", name: "Hot cocoa", desc: "Too hot to drink yet", price: 100, rarity: "common" }),
  evDrop(2, { id: "flame-hd-hearth", kind: "flame", name: "Hearth", desc: "A streak flame that crackles like a fireplace", price: 300, rarity: "rare" }),
  evDrop(2, { id: "aa-bg-hd-cocoa", kind: "avatar", part: "bg", name: "Marshmallow", desc: "Warm cocoa with little marshmallows", price: 300, rarity: "rare" }),
  evDrop(2, { id: "banner-hd-fireside", kind: "banner", name: "Fireside", desc: "Stockings on the mantel, snow on the window", price: 800, rarity: "epic" }),
  // Week 3: Holiday Eve
  evDrop(3, { id: "icon-wb-gift", kind: "icon", name: "Wrapped", desc: "No peeking", price: 100, rarity: "common" }),
  evDrop(3, { id: "name-hd-ribbon", kind: "namestyle", name: "Ribbon", desc: "Red and gold, tied in a bow", price: 300, rarity: "rare" }),
  evDrop(3, { id: "aa-bg-hd-wrap", kind: "avatar", part: "bg", name: "Wrapping paper", desc: "Deep red with gold polka dots", price: 300, rarity: "rare" }),
  evDrop(3, { id: "banner-hd-eve", kind: "banner", name: "Holiday Eve", desc: "The whole town lit up around the big tree", price: 2400, rarity: "legendary" }),
  // Week 4: Midnight
  evDrop(4, { id: "icon-hd-party", kind: "icon", name: "Pop!", desc: "For the first second of 2027", price: 100, rarity: "common" }),
  evDrop(4, { id: "name-hd-gold", kind: "namestyle", name: "Countdown", desc: "Gold, like the last ten seconds of the year", price: 300, rarity: "rare" }),
  evDrop(4, { id: "aa-bg-hd-midnight", kind: "avatar", part: "bg", name: "Midnight", desc: "Fireworks behind you, the city below", price: 800, rarity: "epic" }),
  evDrop(4, { id: "banner-hd-midnight", kind: "banner", name: "Midnight", desc: "Fireworks over the skyline at 12:00", price: 800, rarity: "epic" }),
  // From the first version of the event (owners keep it; titles aren't sold now).
  { id: "title-wb26", kind: "title", name: "Winter Break 2026", desc: "From the first week of the Holiday event", price: 0, rarity: "common", event: EV, hidden: true },
];
export const eventItem = (id: string) => HOLIDAY_EVENT_ITEMS.find((i) => i.id === id) ?? null;
/** The drop on sale at `now` (Pacific midnight to midnight), or null. */
export function liveHolidayDrop(now = Date.now()): HolidayDrop | null {
  return HOLIDAY_DROPS.find((d) => now >= new Date(`${d.starts}T08:00:00Z`).getTime() && now < new Date(`${d.ends}T08:00:00Z`).getTime()) ?? null;
}
export const nextHolidayDrop = (now = Date.now()) => HOLIDAY_DROPS.find((d) => now < new Date(`${d.starts}T08:00:00Z`).getTime()) ?? null;

/* -------------------------------------------------------------- Avatar
   Pieces for your character (Open Peeps art, see lib/rewards/avatar.ts).
   Who you are is always free (skin, everyday hairstyles of every texture,
   head coverings, facial hair, every color); these are the fun parts. Ids
   are `op-<slot>-<Open Peeps value>`. Each bought piece belongs to one line
   (see LINES in shop.ts). Earned pieces unlock with an award (price 0 +
   badge) or by finishing work in a kind of class (price 0 + subject +
   count). Dec 2026: the Avataaars pieces were refunded (RETIRED_AVATAR);
   backdrops kept their ids, so they stay yours. */
const NEW = "2026-12-01";
const op = (part: AvatarPart, value: string, name: string, desc: string, price: number, rarity: Rarity, extra: Partial<ShopItem> = {}): ShopItem => ({ id: `op-${part}-${value}`, kind: "avatar", part, name, desc, price, rarity, added: NEW, ...extra });
const bg = (id: string, name: string, desc: string, price: number, rarity: Rarity, extra: Partial<ShopItem> = {}): ShopItem => ({ id: `aa-bg-${id}`, kind: "avatar", part: "bg", name, desc, price, rarity, added: NEW, ...extra });
export const AVATAR_ITEMS: ShopItem[] = [
  // Hair and hats
  op("head", "medium2", "Tousled", "Just rolled out of first period", 100, "common", { collection: "campus" }),
  op("head", "medium3", "Swept back", "Pushed back, on purpose", 100, "common", { collection: "campus" }),
  op("head", "short4", "Spiky", "A little gel goes a long way", 100, "common", { collection: "campus" }),
  op("head", "bangs2", "Side bangs", "Swept across", 100, "common", { collection: "daydream" }),
  op("head", "bun2", "Low bun", "Tucked and tidy", 100, "common", { collection: "daydream" }),
  op("head", "noHair3", "Tuft", "One curl that won't lie down", 100, "common", { collection: "main" }),
  op("head", "mediumBangs", "Fringe bob", "Blunt and bright", 300, "uncommon", { collection: "daydream" }),
  op("head", "mediumBangs2", "Shag", "Layers on layers", 300, "uncommon", { collection: "nightowl" }),
  op("head", "mediumBangs3", "Curtains", "Parted down the middle", 300, "uncommon", { collection: "daydream" }),
  op("head", "longBangs", "Long fringe", "Down past the shoulders", 300, "uncommon", { collection: "daydream" }),
  op("head", "shaved2", "Fade", "Clean on the sides", 300, "uncommon", { collection: "main" }),
  op("head", "shaved3", "Part fade", "Sharp line, clean sides", 300, "uncommon", { collection: "main" }),
  op("head", "flatTopLong", "Tall flat top", "Squared off and proud", 300, "rare", { collection: "main" }),
  op("head", "cornrows2", "Long cornrows", "Long braids out the back", 300, "rare", { collection: "nightowl" }),
  op("head", "dreads2", "Long locs", "Tied up high", 300, "rare", { collection: "nightowl" }),
  op("head", "twists2", "Long twists", "Springy and long", 300, "rare", { collection: "daydream" }),
  op("head", "buns", "Space buns", "Two buns, zero worries", 300, "rare", { collection: "daydream" }),
  op("head", "bantuKnots", "Bantu knots", "Knots all over", 800, "epic", { collection: "daydream" }),
  op("head", "longAfro", "Big afro", "Volume, all day", 800, "epic", { collection: "main" }),
  op("head", "pomp", "Pompadour", "Swept up and over", 800, "epic", { collection: "main" }),
  op("head", "mohawk", "Mohawk", "A stripe down the middle", 800, "epic", { collection: "nightowl" }),
  op("head", "hatHip", "Wide-brim hat", "For the walk to class", 800, "epic", { collection: "campus" }),
  op("head", "mohawk2", "Spiked crest", "Points to the sky", 2400, "legendary", { collection: "nightowl" }),
  // Faces
  op("face", "smileTeethGap", "Gap grin", "Big and honest", 100, "common", { collection: "campus" }),
  op("face", "awe", "Wow", "Wait, it's due when?", 100, "common", { collection: "campus" }),
  op("face", "tired", "Tired", "Third coffee", 100, "common", { collection: "nightowl" }),
  op("face", "solemn", "Solemn", "Listening very hard", 100, "common", { collection: "main" }),
  op("face", "fear", "Yikes", "Saw the grade", 100, "common", { collection: "nightowl" }),
  op("face", "old", "Wise", "Has seen many finals", 100, "common", { collection: "main" }),
  op("face", "concerned", "Worried", "Did I turn that in?", 100, "common", { collection: "campus" }),
  op("face", "explaining", "Explaining", "Group project leader", 300, "uncommon", { collection: "campus" }),
  op("face", "suspicious", "Suspicious", "That quiz was too easy", 300, "uncommon", { collection: "nightowl" }),
  op("face", "contempt", "Unimpressed", "Sure, sure", 300, "uncommon", { collection: "main" }),
  op("face", "eatingHappy", "Snacking", "Study snacks", 300, "uncommon", { collection: "daydream" }),
  op("face", "smileLOL", "LOL", "Can't stop laughing", 300, "rare", { collection: "daydream" }),
  op("face", "concernedFear", "Pop quiz", "Nobody said there'd be a quiz", 300, "rare", { collection: "nightowl" }),
  op("face", "hectic", "Frazzled", "Five tabs open", 300, "rare", { collection: "campus" }),
  op("face", "veryAngry", "Grumpy", "Before breakfast", 300, "rare", { collection: "main" }),
  op("face", "lovingGrin1", "Smitten", "Loves this class", 800, "epic", { collection: "daydream" }),
  op("face", "angryWithFang", "Fang", "One tooth, all attitude", 800, "epic", { collection: "nightowl" }),
  op("face", "rage", "Fuming", "Lost the essay", 800, "epic", { collection: "main" }),
  op("face", "monster", "Monster", "Rawr", 2400, "legendary", { collection: "nightowl" }),
  op("face", "cyclops", "Cyclops", "One big eye on the prize", 2400, "legendary", { collection: "daydream" }),
  // Glasses
  op("acc", "glasses3", "Round frames", "Thin and round", 300, "uncommon", { collection: "campus" }),
  op("acc", "glasses4", "Bold frames", "Thick and square", 300, "uncommon", { collection: "main" }),
  op("acc", "glasses5", "Big frames", "Oversized, on purpose", 800, "rare", { collection: "daydream" }),
  op("acc", "eyepatch", "Eye patch", "Arr", 800, "epic", { collection: "nightowl" }),
  op("acc", "sunglasses", "Sunglasses", "Dark lenses", 800, "epic", { collection: "main" }),
  op("acc", "sunglasses2", "Shades", "Too cool for class", 2400, "legendary", { collection: "main" }),
  // Backdrops
  bg("citrus", "Citrus", "Lemon to tangerine", 100, "common", { collection: "campus" }),
  bg("lagoon", "Lagoon", "Aqua to ocean blue", 300, "uncommon", { collection: "daydream" }),
  bg("bloom", "Bloom", "Pink, with soft spots", 300, "rare", { collection: "daydream" }),
  bg("sunset", "Sunset", "Gold into pink", 300, "rare", { collection: "main" }),
  bg("dusk", "Dusk", "Violet into rose", 800, "epic", { collection: "main" }),
  bg("midnight", "Midnight", "Deep blue with stars", 800, "epic", { collection: "nightowl" }),
  bg("aurora", "Aurora", "Teal and violet lights", 2400, "legendary", { collection: "nightowl" }),
  // Earned with awards
  op("face", "lovingGrin2", "Starry-eyed", "Finish 10 things early", 0, "rare", { badge: "early-10" }),
  bg("spotlight", "Spotlight", "Reach level 10", 0, "epic", { badge: "level-10" }),
  bg("gold", "Gold", "Reach level 20", 0, "legendary", { badge: "level-20" }),
  bg("halo", "Halo", "Clear 20 days", 0, "legendary", { badge: "perfect-20" }),
  // Class collections: earned by finishing work in that kind of class.
  bg("lab", "Lab", "Finish 8 science assignments", 0, "rare", { subject: "science", count: 8 }),
  bg("studio", "Studio", "Finish 8 art or music assignments", 0, "rare", { subject: "art", count: 8 }),
  bg("graph", "Graph paper", "Finish 8 math assignments", 0, "rare", { subject: "math", count: 8 }),
  bg("library", "Library", "Finish 8 English, history or language assignments", 0, "rare", { subject: "english", count: 8 }),
  bg("field", "Field day", "Finish 8 PE or health assignments", 0, "rare", { subject: "sports", count: 8 }),
  // Winter Market (holiday season only)
  op("head", "hatBeanie", "Beanie", "Knit, for snow days", 300, "rare", { holiday: true }),
  bg("snow", "Snow day", "Pale blue with flakes", 100, "common", { holiday: true }),
  // Drops (limited: they leave for good when the drop ends)
  op("face", "driven", "Locked in", "Nothing gets past you. Finals Season only", 800, "epic", { drop: "finals" }),
  bg("confetti", "Countdown", "Gold confetti at midnight. New Year only", 800, "epic", { drop: "new-year" }),
];
/** Earned, not bought: by an award or a class collection. */
export const isEarnable = (i: ShopItem) => i.price === 0 && (!!i.badge || !!i.subject) && i.kind !== "title";

/* ------------------------------------------------------------ Prices
   Rewards 3: four prices, the same every day. A piece costs what its tier
   costs; there are no daily deals, rotations or level gates to learn. */
export const PRICE_TIERS = [100, 300, 800, 2400] as const;
export const tierPrice = (n: number) => (n <= 0 ? n : n <= 150 ? 100 : n <= 450 ? 300 : n <= 1100 ? 800 : 2400);
const fixPrice = (i: ShopItem): ShopItem => {
  const { minLevel: _gate, ...rest } = i;
  void _gate;
  if (i.kind === "freeze") return rest;
  // Holiday pieces were priced in candy canes; canes are gems now (4 each).
  if (i.holiday && i.canes && i.price <= 0) return { ...rest, price: tierPrice(i.canes * 4) };
  return { ...rest, price: tierPrice(i.price) };
};

export const SHOP: ShopItem[] = [...BASE_SHOP.map(rebalance).map((i) => (JOINS[i.id] ? { ...i, set: JOINS[i.id] } : i)), ...SET_ITEMS, ...NEW_KINDS, ...DROP_ITEMS, ...HOLIDAY_ITEMS, ...AVATAR_ITEMS, ...HOLIDAY_EVENT_ITEMS].map(fixPrice);

/** The pieces of a set (not its reward). */
export const setPieces = (setId: string) => SHOP.filter((i) => i.set === setId);

/** The set featured this week, sold as a bundle at 20% off. */
export function featuredSet(day: string): ItemSet {
  const w = Math.round(new Date(`${weekOf(day)}T12:00:00Z`).getTime() / (7 * 86_400_000));
  return SETS[((w % SETS.length) + SETS.length) % SETS.length];
}
export const BUNDLE_OFF = 0.2;
export const BUNDLE_LEVEL = 6;
/** What the featured bundle costs you: the pieces you don't own yet, 20% off. */
export function bundlePrice(setId: string, unlocked: string[]): { price: number; full: number; pieces: ShopItem[] } {
  const pieces = setPieces(setId).filter((i) => !unlocked.includes(i.id));
  const full = pieces.reduce((n, i) => n + i.price, 0);
  return { price: round10(full * (1 - BUNDLE_OFF)), full, pieces };
}

/* -------------------------------------------------------- Daily shop
   Six pieces picked for each student each day at 10 to 40% off, the same
   all day and different for everyone: two avatar pieces, one Epic or
   better, and three more. A daily pick can be bought even when the piece
   is out of rotation. (Function keeps its old name: the server's price and
   availability checks already read it.) */

export const OFFER_COUNT = 6;
const OFFER_CUTS = [0.1, 0.15, 0.2, 0.25, 0.3, 0.4];
const LOOK_KINDS = ["icon", "frame", "effect", "flame", "glow", "sound", "title", "banner", "namestyle", "pet"];
export function offersFor(userId: string, day: string): { id: string; off: number; price: number }[] {
  const ok = (i: ShopItem) => forSale(i) && i.price >= 100 && !i.pass && !i.drop && !i.guideOnly && !i.giftOnly && !i.referral && !i.badge && !i.holiday && !i.event && !i.subject;
  const ranked = (kinds: string[]) => SHOP.filter((i) => kinds.includes(i.kind) && ok(i)).map((i) => ({ i, h: hash(`${userId}:${day}:${i.id}`) })).sort((a, b) => a.h - b.h);
  const avatar = ranked(["avatar"]).slice(0, 2);
  const looks = ranked(LOOK_KINDS);
  const big = looks.find((x) => x.i.rarity === "epic" || x.i.rarity === "legendary");
  const rest = looks.filter((x) => x !== big).slice(0, OFFER_COUNT - avatar.length - (big ? 1 : 0));
  return [...(big ? [big] : []), ...avatar, ...rest].map(({ i, h }) => {
    const off = OFFER_CUTS[(h >>> 3) % OFFER_CUTS.length];
    return { id: i.id, off, price: round10(i.price * (1 - off)) };
  });
}

/* ---------------------------------------------------------- Rotation
   Common and Rare are always in the shop. Each Epic and Legendary piece is
   only in stock some weeks (about 1 in 3), decided by the week so the server
   and every student agree. Monday to Monday. */

export function weekOf(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
const hash = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
};
export const rotates = (i: ShopItem) => !i.holiday && !i.event && !i.drop && !i.setReward && !i.pass && (i.rarity === "epic" || i.rarity === "legendary") && i.kind !== "perk" && i.kind !== "theme" && i.kind !== "boost";
export function inRotation(i: ShopItem, day: string): boolean {
  if (!rotates(i)) return true;
  return hash(`${i.id}:${weekOf(day)}`) % 3 === 0;
}

/** Can this be bought right now, and if not, why. Shared by the shop and
 * the server. Level and gems are checked separately. */
export function availability(i: ShopItem, day: string, opts: { now?: number; earlyHours?: number; guide?: boolean; userId?: string | null } = {}): { ok: true } | { ok: false; reason: string } {
  const now = opts.now ?? Date.now();
  if (!forSale(i)) return { ok: false, reason: "No longer sold" };
  if (i.hidden || i.draft) return { ok: false, reason: "Not in the Shop right now" };
  if (i.starts && now < new Date(`${i.starts}T08:00:00Z`).getTime()) return { ok: false, reason: "Not out yet" };
  if (i.ends && now >= new Date(`${i.ends}T08:00:00Z`).getTime()) return { ok: false, reason: "No longer sold" };
  if (i.drop) {
    const d = dropById(i.drop);
    if (!d || now >= dropEnd(d)) return { ok: false, reason: "Gone for good" };
    if (now < dropStart(d) - (opts.earlyHours ?? 0) * 3_600_000) return { ok: false, reason: "Not out yet" };
    if (i.guideBuy && !opts.guide) return { ok: false, reason: "Guides only" };
    return { ok: true };
  }
  // Rewards 3: everything for sale is always there. Holiday pieces are
  // sold through the season only.
  if (i.holiday && (day < HOLIDAY.starts || day > HOLIDAY.ends)) return { ok: false, reason: "Back next December" };
  return { ok: true };
}

/** A student's collection score: rarer pieces count for much more. */
export function collectionScore(unlocked: string[]): number {
  let n = 0;
  for (const id of new Set(unlocked)) {
    const i = itemById(id);
    if (!i) continue;
    // Free Guide pieces count a little; you can't buy your way to them, but
    // you didn't spend for them either.
    n += i.rarity ? RARITY[i.rarity].points : i.guideOnly ? 3 : i.giftOnly ? 10 : 0;
  }
  return n;
}

/** What a student sees as an item's rarity. */
export function rarityOf(item: ShopItem): Rarity | "guide" | "gift" {
  if (item.guideOnly) return "guide";
  if (item.giftOnly) return "gift";
  if (item.badge) return "epic";
  return item.rarity ?? "common";
}

/** Cosmetics a mystery box can give (never drop pieces). */
export const MYSTERY_POOL = (): ShopItem[] =>
  SHOP.filter((i) => ["icon", "frame", "effect", "flame", "glow", "sound", "title", "banner", "namestyle"].includes(i.kind) && forSale(i) && i.price > 0 && !i.drop && !i.pass && !i.guideOnly && !i.giftOnly && !i.referral && !i.badge);

/** The mystery box's published odds, by rarity. */
export const MYSTERY_ODDS: Partial<Record<Rarity, number>> = { common: 50, rare: 32, epic: 14, legendary: 4 };

/** Picks one item from a pool, weighted by rarity. `roll` is 0..1. If a
 * rarity has nothing left, its share goes to the others. */
export function pickWeighted(pool: ShopItem[], odds: Partial<Record<Rarity, number>>, roll: number, roll2: number): ShopItem | null {
  const groups = RARITIES.map((r) => ({ r, items: pool.filter((i) => i.rarity === r), w: odds[r] ?? 0 })).filter((g) => g.items.length && g.w > 0);
  const total = groups.reduce((n, g) => n + g.w, 0);
  if (!total) return null;
  let x = roll * total;
  for (const g of groups) {
    if (x < g.w) return g.items[Math.floor(roll2 * g.items.length)] ?? g.items[0];
    x -= g.w;
  }
  const last = groups[groups.length - 1];
  return last.items[Math.floor(roll2 * last.items.length)] ?? null;
}

/** Today's deal: one cosmetic, 40% off, the same for everyone that day
 * (decided by the date, so the server and the shop always agree). */
export function dealOfDay(day: string): { id: string; price: number } | null {
  // Today's deal is always something in the shop today.
  const pool = MYSTERY_POOL().filter((i) => i.price >= 200 && inRotation(i, day));
  if (!pool.length) return null;
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const item = pool[h % pool.length];
  return { id: item.id, price: Math.round((item.price * 0.6) / 5) * 5 };
}

/** The price right now: the best of today's deal and your own offers. */
/** What a piece costs. One price, every day (Rewards 3). */
/** What a piece costs today: its price, or its drop price in the week it's
 * in the Weekly drop. The server charges this (rewards/server.ts). */
export function priceFor(item: ShopItem, day?: string, _userId?: string | null): number {
  void _userId;
  if (day && weeklyDrop(day).items.some((i) => i.id === item.id)) return dropPrice(item);
  return item.price;
}

/* ---------------------------------------------------- Weekly drop
   Three pieces from the Shop each week at a drop price, Monday to Monday at
   midnight Pacific, the same for everyone. The last day it says Last
   chance, then the price goes back and three new pieces come in. 15% off
   keeps the drop price above the most selling back pays (80%), so buying in
   the drop and selling back can never make gems. */
export const WEEKLY_DROP_OFF = 0.15;
const DROP_KINDS = new Set(["icon", "frame", "effect", "flame", "glow", "sound", "banner", "namestyle", "title"]);
export const dropPrice = (i: ShopItem) => round10(i.price * (1 - WEEKLY_DROP_OFF));
const weeklyDropCache = new Map<string, ShopItem[]>();
export function weeklyDrop(day: string, now = Date.now()): { week: string; startsAt: number; endsAt: number; lastChance: boolean; items: ShopItem[] } {
  const week = weekOf(day);
  const startsAt = new Date(`${week}T08:00:00Z`).getTime();
  const endsAt = startsAt + 7 * 86_400_000;
  let items = weeklyDropCache.get(week);
  if (!items) {
    const ok = (i: ShopItem) => forSale(i) && DROP_KINDS.has(i.kind) && i.price >= 200 && !i.hidden && !i.draft && !i.drop && !i.holiday && !i.event && !i.pass && !i.guideOnly && !i.giftOnly && !i.referral && !i.badge && !i.subject && !i.supply && !i.setReward;
    const ranked = SHOP.filter(ok).map((i) => ({ i, h: hash(`drop:${week}:${i.id}`) })).sort((a, b) => a.h - b.h).map((x) => x.i);
    const big = ranked.find((i) => i.rarity === "epic" || i.rarity === "legendary" || i.rarity === "mythic");
    items = big ? [big] : [];
    for (const i of ranked) {
      if (items.length >= 3) break;
      if (!items.includes(i) && !items.some((x) => x.kind === i.kind)) items.push(i);
    }
    weeklyDropCache.set(week, items);
  }
  return { week, startsAt, endsAt, lastChance: endsAt - now <= 86_400_000, items };
}

export const itemById = (id: string) => SHOP.find((i) => i.id === id);

/** Equippable slots, and which shop kind goes in each. */
export const SLOT_KIND = { icon: "icon", frame: "frame", effect: "effect", title: "title", flame: "flame", glow: "glow", sound: "sound", banner: "banner", namestyle: "namestyle", pet: "pet" } as const;
export type Slot = keyof typeof SLOT_KIND;
export type Equipped = Record<Slot, string | null>;
export const DEFAULT_EQUIPPED: Equipped = { icon: null, frame: null, effect: null, title: null, flame: null, glow: null, sound: null, banner: null, namestyle: null, pet: null };

/** The student's rewards preferences (kept with their rewards, so they
 * follow them between devices). */
export interface RewardPrefs {
  enabled: boolean;
  /** When the student chose Simple or Fun (yyyy-mm-dd); see lib/fun-mode.ts. */
  modeChosen?: string;
  /** Simple since this day: the streak is frozen until Fun is back on. */
  simpleSince?: string;
  widget: "full" | "compact";
  calm: boolean;
  /** Opted out of the weekly league (everyone is in by default). */
  leagueOut: boolean;
  /** ISO week of the last free weekly freeze. */
  weeklyGrant: string | null;
  /** Edition numbers of limited pieces this student owns (#4 of 20). */
  editions?: Record<string, number>;
  /** Pieces they're saving for, in order. */
  wishlist?: string[];
  /** For each companion: the XP they had when it was adopted. */
  pets?: Record<string, number>;
  /** Which companion was out with you and since when (perks pay only while
   * one is out). Written by the server on equip; see lib/rewards/pets.ts. */
  petLog?: { id: string | null; at: string }[];
  /** Focus minutes accepted per local day (server cap, see focus-cap.ts). */
  focusLog?: Record<string, number>;
  /** Gem Rush windows. */
  boosts?: { start: string; end: string }[];
  /** Docket Pass progress for the current season. */
  pass?: { season: string; premium: boolean; free: number[]; paid: number[] };
  /** Up to 3 award ids pinned to their profile. */
  showcase?: string[];
  /** Holidays on Docket: canes spent, advent doors opened, canes given. */
  holiday?: { spent: number; advent: number[]; extra: number };
  /** Holiday event: set once the event reaches this account (lib/rewards/holiday-event.ts). */
  winter?: HolidayEventPrefs;
  /** Gentle snow over any theme (holiday season). */
  snow?: boolean;
  /** Christmas mode during the holidays (on unless false). */
  xmas?: boolean;
  /** Christmas mode swaps in the Christmas Eve background (on unless false). */
  xmasScene?: boolean;
  /** Christmas mode plays jingle bells on check-off (on unless false). */
  xmasSound?: boolean;
  /** School breaks: streaks hold, quests and pings pause. */
  breaks?: { start: string; end: string }[];
  /** Your avatar (see lib/rewards/avatar.ts). */
  avatar?: import("@/lib/rewards/avatar").AvatarConfig;
  /** Saved looks: whole outfits you can switch between (up to six). */
  looks?: import("@/lib/rewards/avatar").SavedLook[];
  /** Show the avatar as your picture to friends and in your League (on unless false). */
  avatarPic?: boolean;
  /** Initials as your picture instead of the character: a MONO_COLORS id, or null. */
  mono?: string | null;
  /** Weeks they finished in the global top three (newest last, up to 12). */
  globalWins?: { week: string; rank: number }[];
  /** Retired avatar pieces whose gems were already given back. */
  refunded?: string[];
  /** When each Shop piece was bought, for its sell-back price (lib/rewards/sell.ts). */
  bought?: Record<string, string>;
  /** Rewards 3: levels whose gift you've opened (see lib/rewards/gifts.ts). */
  gifts?: number[];
  /** The daily chest: the last day it was opened and what it gave. */
  chest?: { day: string; gems: number; item: string | null; tier: "wood" | "silver" | "gold" };
}
export const DEFAULT_PREFS: RewardPrefs = { enabled: true, widget: "full", calm: false, leagueOut: false, weeklyGrant: null };

export const BASE_FREEZES = 2;
export const maxFreezesFor = (unlocked: string[]) => BASE_FREEZES + (unlocked.includes("perk-stash") ? 1 : 0) + (unlocked.includes("perk-vault") ? 1 : 0);
