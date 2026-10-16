/**
 * What XP buys. Prices live here, the server checks them, and the shop UI
 * only draws what this file lists.
 */
export type ShopKind = "icon" | "frame" | "effect" | "flame" | "glow" | "sound" | "title" | "theme" | "freeze" | "perk";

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

/** Profile icon tiles: a gradient disc with a glyph, or custom art. */
export const ICON_STYLES: Record<string, { glyph: string; from: string; to: string; art?: "gem" | "flame" | "crystal" }> = {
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
};

/** Flame skins recolor the streak flame everywhere it's drawn. */
export const FLAME_SKINS: Record<string, { c: string; b: string; a: string; end: string }> = {
  "flame-blue": { c: "#e0f2fe", b: "#38bdf8", a: "#7dd3fc", end: "#1d4ed8" },
  "flame-violet": { c: "#f5d0fe", b: "#c084fc", a: "#e9d5ff", end: "#6d28d9" },
  "flame-emerald": { c: "#d1fae5", b: "#34d399", a: "#a7f3d0", end: "#047857" },
  "flame-gold": { c: "#fef9c3", b: "#facc15", a: "#fef08a", end: "#b45309" },
  "flame-ghost": { c: "#ffffff", b: "#cbd5e1", a: "#f8fafc", end: "#64748b" },
  "flame-inferno": { c: "#ffffff", b: "#fb923c", a: "#fef08a", end: "#7f1d1d" },
};

/** Today card glows (the soft color in the greeting card's corner). */
export const GLOWS: Record<string, string> = {
  "glow-aurora": "radial-gradient(circle at 70% 30%, rgba(52,211,153,0.55), rgba(56,189,248,0.4) 45%, transparent 70%)",
  "glow-sunset": "radial-gradient(circle at 70% 30%, rgba(251,146,60,0.6), rgba(244,63,94,0.4) 50%, transparent 72%)",
  "glow-mint": "radial-gradient(circle at 70% 30%, rgba(110,231,183,0.6), rgba(167,243,208,0.35) 50%, transparent 72%)",
  "glow-rose": "radial-gradient(circle at 70% 30%, rgba(251,113,133,0.55), rgba(232,121,249,0.35) 50%, transparent 72%)",
  "glow-midnight": "radial-gradient(circle at 70% 30%, rgba(99,102,241,0.6), rgba(30,27,75,0.5) 50%, transparent 72%)",
};

export const SCENE_PRICES: Record<string, number> = { racing: 150, city: 200, synthwave: 200, dragon: 250, space: 250 };

export const SHOP: ShopItem[] = [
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
  { id: "sound-harp", kind: "sound", name: "Harp", desc: "A little rising run", price: 200, minLevel: 5 },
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
  // ---- Themes
  ...Object.entries(SCENE_PRICES).map(([scene, price]) => ({ id: `scene-${scene}`, kind: "theme" as const, name: scene, desc: "A cinematic background", price })),
  // ---- Upgrades (permanent perks) and consumables
  { id: "perk-stash", kind: "perk", name: "Bigger stash", desc: "Hold 3 streak freezes instead of 2", price: 200, minLevel: 4 },
  { id: "perk-weekly", kind: "perk", name: "Weekly freeze", desc: "A free streak freeze every Monday, forever", price: 450, minLevel: 6 },
  { id: "freeze", kind: "freeze", name: "Streak freeze", desc: "Covers one missed weekday, automatically", price: 60 },
];

export const itemById = (id: string) => SHOP.find((i) => i.id === id);

/** Equippable slots, and which shop kind goes in each. */
export const SLOT_KIND = { icon: "icon", frame: "frame", effect: "effect", title: "title", flame: "flame", glow: "glow", sound: "sound" } as const;
export type Slot = keyof typeof SLOT_KIND;
export type Equipped = Record<Slot, string | null>;
export const DEFAULT_EQUIPPED: Equipped = { icon: null, frame: null, effect: null, title: null, flame: null, glow: null, sound: null };

/** The student's rewards preferences (kept with their rewards, so they
 * follow them between devices). */
export interface RewardPrefs {
  enabled: boolean;
  widget: "full" | "compact";
  calm: boolean;
  /** Opted out of the weekly league (everyone is in by default). */
  leagueOut: boolean;
  /** ISO week of the last free weekly freeze. */
  weeklyGrant: string | null;
}
export const DEFAULT_PREFS: RewardPrefs = { enabled: true, widget: "full", calm: false, leagueOut: false, weeklyGrant: null };

export const BASE_FREEZES = 2;
export const maxFreezesFor = (unlocked: string[]) => BASE_FREEZES + (unlocked.includes("perk-stash") ? 1 : 0);
