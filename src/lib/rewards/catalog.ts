/**
 * What XP buys. Prices live here, the server checks them, and the shop UI
 * only draws what this file lists.
 */
export type ShopKind = "icon" | "frame" | "effect" | "title" | "theme" | "freeze";

export interface ShopItem {
  id: string;
  kind: ShopKind;
  name: string;
  desc: string;
  /** XP. 0 with `badge` means it unlocks by earning that badge. */
  price: number;
  minLevel?: number;
  badge?: string;
}

/** Colors for a profile icon tile (the glyph is mapped in the UI). */
export const ICON_STYLES: Record<string, { glyph: string; from: string; to: string }> = {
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
};

export const SCENE_PRICES: Record<string, number> = { racing: 150, city: 200, synthwave: 200, dragon: 250, space: 250 };

export const SHOP: ShopItem[] = [
  // Profile icons
  { id: "icon-spark", kind: "icon", name: "Spark", desc: "A little glimmer", price: 40 },
  { id: "icon-flame", kind: "icon", name: "Flame", desc: "For streak keepers", price: 70 },
  { id: "icon-bolt", kind: "icon", name: "Bolt", desc: "Fast finisher", price: 70 },
  { id: "icon-moon", kind: "icon", name: "Moon", desc: "Night owl energy", price: 90 },
  { id: "icon-sun", kind: "icon", name: "Sun", desc: "Early riser", price: 90 },
  { id: "icon-leaf", kind: "icon", name: "Grove", desc: "Calm and steady", price: 110 },
  { id: "icon-wave", kind: "icon", name: "Wave", desc: "Go with the flow", price: 110 },
  { id: "icon-bloom", kind: "icon", name: "Bloom", desc: "Growing every day", price: 140, minLevel: 3 },
  { id: "icon-orbit", kind: "icon", name: "Orbit", desc: "In your own orbit", price: 180, minLevel: 4 },
  { id: "icon-target", kind: "icon", name: "Bullseye", desc: "Never misses", price: 220, minLevel: 6 },
  { id: "icon-idea", kind: "icon", name: "Bright idea", desc: "Always thinking", price: 260, minLevel: 8 },
  { id: "icon-grad", kind: "icon", name: "Scholar", desc: "Top of the class", price: 400, minLevel: 10 },
  // Avatar frames
  { id: "frame-sky", kind: "frame", name: "Sky ring", desc: "A clean blue ring", price: 60 },
  { id: "frame-gold", kind: "frame", name: "Gold ring", desc: "Shiny and proud", price: 150, minLevel: 3 },
  { id: "frame-aurora", kind: "frame", name: "Aurora", desc: "Shifting northern lights", price: 220, minLevel: 5 },
  { id: "frame-ember", kind: "frame", name: "Ember", desc: "A slow, warm glow", price: 250, minLevel: 6 },
  { id: "frame-prism", kind: "frame", name: "Prism", desc: "Every color at once", price: 320, minLevel: 8 },
  // Check-off effects
  { id: "fx-gold", kind: "effect", name: "Gold burst", desc: "Sparks of gold on every check-off", price: 90 },
  { id: "fx-rainbow", kind: "effect", name: "Rainbow", desc: "A spectrum of sparks", price: 160, minLevel: 3 },
  { id: "fx-stars", kind: "effect", name: "Stars", desc: "Tiny stars pop out", price: 200, minLevel: 4 },
  { id: "fx-confetti", kind: "effect", name: "Confetti", desc: "Party every time", price: 260, minLevel: 6 },
  // Titles (earned with badges)
  { id: "title-earlybird", kind: "title", name: "Early bird", desc: "Earn the Early bird badge", price: 0, badge: "early-10" },
  { id: "title-keeper", kind: "title", name: "Streak keeper", desc: "Earn A full week", price: 0, badge: "streak-7" },
  { id: "title-sweeper", kind: "title", name: "Clean sweeper", desc: "Earn Clean sweeps", price: 0, badge: "perfect-5" },
  { id: "title-focused", kind: "title", name: "Deep focus", desc: "Earn Deep focus", price: 0, badge: "focus-10h" },
  { id: "title-centurion", kind: "title", name: "Centurion", desc: "Earn Centurion", price: 0, badge: "done-100" },
  { id: "title-legend", kind: "title", name: "Legend", desc: "Earn Legendary", price: 0, badge: "done-500" },
  // Themes
  ...Object.entries(SCENE_PRICES).map(([scene, price]) => ({ id: `scene-${scene}`, kind: "theme" as const, name: scene, desc: "A cinematic background", price })),
  // Consumable
  { id: "freeze", kind: "freeze", name: "Streak freeze", desc: "Covers one missed weekday, automatically", price: 60 },
];

export const itemById = (id: string) => SHOP.find((i) => i.id === id);

/** What a slot shows when nothing is equipped. */
export const DEFAULT_EQUIPPED = { icon: null, frame: null, effect: null, title: null } as const;
export type Equipped = { icon: string | null; frame: string | null; effect: string | null; title: string | null };

export const RULES_MAX_FREEZES = 2;
