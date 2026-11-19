/**
 * What XP buys. Prices live here, the server checks them, and the shop UI
 * only draws what this file lists.
 */
export type ShopKind = "icon" | "frame" | "effect" | "flame" | "glow" | "sound" | "title" | "theme" | "freeze" | "perk" | "mystery";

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
}

/** Previous unlocks remain usable in the locker, but leave the new catalogue. */
export const RETIRED_SHOP_ITEMS = new Set(["icon-runner", "icon-pin", "icon-flag", "icon-clock"]);

/** Profile icon tiles: a gradient disc with a glyph, or custom art. */
export const ICON_STYLES: Record<string, { glyph: string; from: string; to: string; art?: "gem" | "flame" | "crystal" | "compass" | "peak" | "satellite" | "book" | "botanical" | "aperture" | "lantern" }> = {
  "icon-folio": { glyph: "PenLine", from: "#9e8a6d", to: "#574c43", art: "book" },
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
};

/** Flame skins recolor the streak flame everywhere it's drawn. */
export const FLAME_SKINS: Record<string, { c: string; b: string; a: string; end: string }> = {
  "flame-blue": { c: "#e0f2fe", b: "#38bdf8", a: "#7dd3fc", end: "#1d4ed8" },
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
};

/** Today card glows (the soft color in the greeting card's corner). */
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
};

export const SCENE_PRICES: Record<string, number> = { cedar: 180, cove: 180, observatory: 220, terrace: 180, lagoon: 180, moonrise: 220, racing: 150, city: 200, synthwave: 200, dragon: 250, space: 250 };

export const SHOP: ShopItem[] = [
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
  { id: "mystery", kind: "mystery", name: "Mystery box", desc: "A random item you don't own yet. Could be legendary.", price: 150, minLevel: 2 },
];

/** What a student sees as an item's rarity. */
export function rarityOf(item: ShopItem): "common" | "rare" | "epic" | "legendary" | "guide" | "gift" {
  if (item.guideOnly) return "guide";
  if (item.giftOnly) return "gift";
  if (item.price >= 500) return "legendary";
  if (item.price >= 250) return "epic";
  if (item.price >= 120) return "rare";
  return "common";
}

/** Cosmetics a mystery box can give. */
export const MYSTERY_POOL = (): ShopItem[] =>
  SHOP.filter((i) => ["icon", "frame", "effect", "flame", "glow", "sound", "title"].includes(i.kind) && i.price > 0 && i.price <= 650 && !i.guideOnly && !i.giftOnly && !i.referral && !i.badge);

/** Today's deal: one cosmetic, 40% off, the same for everyone that day
 * (decided by the date, so the server and the shop always agree). */
export function dealOfDay(day: string): { id: string; price: number } | null {
  const pool = MYSTERY_POOL().filter((i) => i.price >= 120);
  if (!pool.length) return null;
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const item = pool[h % pool.length];
  return { id: item.id, price: Math.round((item.price * 0.6) / 5) * 5 };
}

/** The price right now (deal-aware). */
export function priceFor(item: ShopItem, day: string): number {
  const deal = dealOfDay(day);
  return deal && deal.id === item.id ? deal.price : item.price;
}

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
export const maxFreezesFor = (unlocked: string[]) => BASE_FREEZES + (unlocked.includes("perk-stash") ? 1 : 0) + (unlocked.includes("perk-vault") ? 1 : 0);
