"use client";

/*
 * Check-off effects: a small particle engine drawn on one full-screen canvas
 * (see FxLayer). playFx(id, x, y) bursts the equipped effect from the spot
 * you tapped. Each effect is its own little show (coins, fireworks, petals,
 * code rain...), big enough to actually see, and gone in about a second and
 * a half. Calm mode makes them smaller; reduced motion turns them off.
 */

export type Shape = "dot" | "rect" | "star" | "petal" | "shard" | "coin" | "text" | "streak" | "glow" | "bubble";

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  drag: number;
  life: number;
  max: number;
  size: number;
  color: string;
  shape: Shape;
  rot: number;
  vr: number;
  text?: string;
  sway?: number;
  fade?: "out" | "inout";
  /** Spawned when this one dies (firework shells). */
  burst?: (x: number, y: number) => Particle[];
}

export interface Ring {
  x: number;
  y: number;
  r: number;
  vr: number;
  life: number;
  max: number;
  color: string;
  width: number;
}

export interface Shot {
  particles: Particle[];
  rings: Ring[];
  flash?: { color: string; max: number };
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const ring = (x: number, y: number, color: string, speed = 260, width = 3, max = 0.55): Ring => ({ x, y, r: 6, vr: speed, life: 0, max, color, width });

function radial(x: number, y: number, n: number, o: Omit<Partial<Particle>, "size" | "life"> & { speed: [number, number]; colors: string[]; shape: Shape; size: [number, number]; life?: [number, number] }): Particle[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rnd(-0.25, 0.25);
    const s = rnd(...o.speed);
    return {
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      g: o.g ?? 0,
      drag: o.drag ?? 2.2,
      life: 0,
      max: rnd(...(o.life ?? [0.8, 1.3])),
      size: rnd(...o.size),
      color: pick(o.colors),
      shape: o.shape,
      rot: rnd(0, Math.PI * 2),
      vr: rnd(-8, 8),
      text: o.text,
      sway: o.sway,
      fade: o.fade,
    };
  });
}

function fountain(x: number, y: number, n: number, o: { colors: string[]; shape: Shape; size: [number, number]; speed?: [number, number]; spread?: number; g?: number; life?: [number, number]; texts?: string[] }): Particle[] {
  return Array.from({ length: n }, () => {
    const a = -Math.PI / 2 + rnd(-(o.spread ?? 0.9), o.spread ?? 0.9);
    const s = rnd(...(o.speed ?? [380, 720]));
    return {
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      g: o.g ?? 1100,
      drag: 0.6,
      life: 0,
      max: rnd(...(o.life ?? [1.1, 1.7])),
      size: rnd(...o.size),
      color: pick(o.colors),
      shape: o.shape,
      rot: rnd(0, Math.PI * 2),
      vr: rnd(-10, 10),
      text: o.texts ? pick(o.texts) : undefined,
    };
  });
}

const GOLD = ["#fde047", "#facc15", "#f59e0b", "#fff7d6"];
const RAINBOW = ["#f43f5e", "#f59e0b", "#facc15", "#22c55e", "#06b6d4", "#6366f1", "#d946ef"];
const CONFETTI = ["#f43f5e", "#3b82f6", "#fbbf24", "#22c55e", "#a855f7", "#06b6d4", "#fb923c"];

export const EFFECTS: Record<string, (x: number, y: number) => Shot> = {
  // A shower of spinning gold coins.
  "fx-gold": (x, y) => ({ particles: [...fountain(x, y, 34, { colors: GOLD, shape: "coin", size: [7, 11] }), ...radial(x, y, 14, { speed: [120, 260], colors: GOLD, shape: "dot", size: [2, 3] })], rings: [ring(x, y, "#fbbf24")] }),
  // Petals that float out and drift down, swaying.
  "fx-petals": (x, y) => ({ particles: radial(x, y, 30, { speed: [120, 300], colors: ["#f9a8d4", "#fbcfe8", "#fda4af", "#ffe4e6"], shape: "petal", size: [6, 10], g: 120, drag: 1.6, life: [1.4, 2], sway: 3 }), rings: [] }),
  // Sparks in every color of the rainbow.
  "fx-rainbow": (x, y) => ({ particles: radial(x, y, 42, { speed: [260, 520], colors: RAINBOW, shape: "streak", size: [3, 5], drag: 2.4 }), rings: [ring(x, y, "#6366f1", 300)] }),
  // Twinkling stars.
  "fx-stars": (x, y) => ({ particles: radial(x, y, 22, { speed: [150, 380], colors: ["#fde68a", "#fef9c3", "#fcd34d", "#ffffff"], shape: "star", size: [7, 13], drag: 2, life: [0.9, 1.5] }), rings: [] }),
  // A confetti cannon.
  "fx-confetti": (x, y) => ({ particles: fountain(x, y, 70, { colors: CONFETTI, shape: "rect", size: [6, 10], speed: [450, 850], spread: 1.1, g: 1300 }), rings: [] }),
  // Rockets that climb and pop into colored shells.
  "fx-fireworks": (x, y) => ({
    particles: [0, 1, 2, 3, 4].map((i) => ({
      x,
      y,
      vx: rnd(-220, 220),
      vy: rnd(-780, -560),
      g: 900,
      drag: 0.4,
      life: 0,
      max: 0.32 + i * 0.1,
      size: 4.5,
      color: "#fff7d6",
      shape: "streak" as const,
      rot: 0,
      vr: 0,
      burst: (bx: number, by: number) => radial(bx, by, 54, { speed: [180, 420], colors: [pick(["#f43f5e", "#60a5fa", "#fbbf24", "#34d399", "#c084fc"]), "#ffffff"], shape: "dot", size: [3, 5], g: 200, drag: 1.3, life: [1, 1.5] }),
    })),
    rings: [],
  }),
  // A violet shockwave and stardust.
  "fx-cosmic": (x, y) => ({ particles: [...radial(x, y, 46, { speed: [180, 520], colors: ["#e9d5ff", "#c4b5fd", "#818cf8", "#ffffff"], shape: "dot", size: [1.5, 3.5], drag: 2.2 }), ...radial(x, y, 8, { speed: [40, 90], colors: ["#a855f7"], shape: "glow", size: [26, 40], life: [0.6, 0.9] })], rings: [ring(x, y, "#a855f7", 420, 4, 0.7), ring(x, y, "#818cf8", 260, 2, 0.5)], flash: { color: "rgba(168,85,247,0.12)", max: 0.25 } }),
  // Ice shards and a frost ring.
  "fx-snowfall": (x, y) => ({ particles: [...Array.from({ length: 46 }, () => ({ x: x + rnd(-170, 170), y: y + rnd(-200, -40), vx: rnd(-20, 20), vy: rnd(40, 110), g: 30, drag: 0.4, life: 0, max: rnd(1.6, 2.4), size: rnd(3, 6.5), color: pick(["#ffffff", "#f0f9ff", "#e0f2fe"]), shape: "dot" as const, rot: 0, vr: 0, sway: 2.5, fade: "inout" as const })), ...radial(x, y, 10, { speed: [120, 260], colors: ["#ffffff", "#bae6fd"], shape: "star", size: [6, 10], drag: 2.4 })], rings: [ring(x, y, "#e0f2fe", 260, 2, 0.5)] }),
  "fx-giftburst": (x, y) => ({ particles: [...fountain(x, y, 22, { colors: ["#ef4444", "#22c55e", "#fbbf24", "#ffffff"], shape: "rect", size: [8, 12], speed: [380, 700], spread: 1, g: 1200 }), ...radial(x, y, 26, { speed: [220, 480], colors: ["#fde68a", "#f87171", "#4ade80"], shape: "streak", size: [3, 5], drag: 2.4 })], rings: [ring(x, y, "#ef4444", 300, 3, 0.6)], flash: { color: "rgba(239,68,68,0.10)", max: 0.18 } }),
  "fx-ice": (x, y) => ({ particles: radial(x, y, 26, { speed: [260, 520], colors: ["#e0f2fe", "#a5f3fc", "#67e8f9", "#ffffff"], shape: "shard", size: [8, 14], drag: 2.8 }), rings: [ring(x, y, "#67e8f9", 300, 3)] }),
  // Green code raining down.
  "fx-matrix": (x, y) => ({ particles: Array.from({ length: 40 }, () => ({ x: x + rnd(-140, 140), y: y + rnd(-160, -20), vx: 0, vy: rnd(160, 360), g: 0, drag: 0, life: 0, max: rnd(0.9, 1.5), size: rnd(12, 18), color: pick(["#4ade80", "#22c55e", "#bbf7d0"]), shape: "text" as const, rot: 0, vr: 0, text: pick("01アカサタナ#$%&+".split("")), fade: "inout" as const })), rings: [ring(x, y, "#22c55e", 240, 2)] }),
  // Embers that rise and glow.
  "fx-lava": (x, y) => ({ particles: [...fountain(x, y, 40, { colors: ["#fde047", "#fb923c", "#ef4444", "#fef3c7"], shape: "dot", size: [2, 4.5], speed: [220, 520], spread: 1.4, g: -180, life: [1, 1.6] }), ...radial(x, y, 5, { speed: [20, 60], colors: ["#f97316"], shape: "glow", size: [24, 36], life: [0.5, 0.8] })], rings: [ring(x, y, "#ef4444", 260, 3)] }),
  // Soft pastel bubbles drifting up.
  "fx-pastel": (x, y) => ({ particles: fountain(x, y, 24, { colors: ["#fbcfe8", "#bae6fd", "#bbf7d0", "#fde68a", "#ddd6fe"], shape: "bubble", size: [7, 15], speed: [120, 300], spread: 1.3, g: -90, life: [1.3, 1.9] }), rings: [] }),
  // Gold and white starburst with a halo.
  "fx-guide": (x, y) => ({ particles: [...radial(x, y, 30, { speed: [220, 480], colors: ["#fde68a", "#ffffff", "#fbbf24"], shape: "star", size: [6, 11], drag: 2.2 }), ...fountain(x, y, 16, { colors: GOLD, shape: "coin", size: [6, 9], speed: [300, 520] })], rings: [ring(x, y, "#fbbf24", 360, 4, 0.7)], flash: { color: "rgba(251,191,36,0.14)", max: 0.22 } }),
  // Sky sparks that lift off and rise.
  "fx-rising": (x, y) => ({ particles: [...fountain(x, y, 34, { colors: ["#e0f2fe", "#7dd3fc", "#38bdf8", "#ffffff"], shape: "star", size: [5, 9], speed: [260, 520], spread: 0.9, g: -120, life: [0.9, 1.4] })], rings: [ring(x, y, "#38bdf8", 300, 3, 0.6)], flash: { color: "rgba(56,189,248,0.12)", max: 0.18 } }),
  // A crown of gold and violet stars, then a slow halo.
  "fx-og": (x, y) => ({ particles: [...radial(x, y, 40, { speed: [240, 560], colors: ["#fde68a", "#fbbf24", "#c4b5fd", "#a855f7", "#ffffff"], shape: "star", size: [6, 12], drag: 2.2 }), ...radial(x, y, 4, { speed: [20, 50], colors: ["#a855f7"], shape: "glow", size: [36, 52], life: [0.6, 0.9] })], rings: [ring(x, y, "#fbbf24", 420, 4, 0.75), ring(x, y, "#a855f7", 260, 3, 0.6)], flash: { color: "rgba(168,85,247,0.16)", max: 0.24 } }),
  // A white flash, a huge ring and a storm of light.
  "fx-supernova": (x, y) => ({ particles: [...radial(x, y, 80, { speed: [260, 820], colors: ["#ffffff", "#f0abfc", "#c4b5fd", "#93c5fd"], shape: "streak", size: [2, 4], drag: 2 }), ...radial(x, y, 6, { speed: [30, 80], colors: ["#f0abfc"], shape: "glow", size: [40, 60], life: [0.6, 1] })], rings: [ring(x, y, "#ffffff", 700, 5, 0.8), ring(x, y, "#f0abfc", 420, 3, 0.7)], flash: { color: "rgba(255,255,255,0.35)", max: 0.3 } }),
  // Paper scraps fluttering out and drifting down.
  "fx-pages": (x, y) => ({ particles: radial(x, y, 26, { speed: [140, 320], colors: ["#fffbeb", "#fef3c7", "#f5e6c8", "#e7d3b0"], shape: "rect", size: [7, 11], g: 160, drag: 1.8, life: [1.3, 1.9], sway: 2.5 }), rings: [ring(x, y, "#d6a26b", 240, 2, 0.5)] }),
  // Electrons on three orbits, then a green pulse.
  "fx-atoms": (x, y) => ({ particles: [...radial(x, y, 36, { speed: [200, 420], colors: ["#22d3ee", "#a3e635", "#ffffff"], shape: "dot", size: [2.5, 4], drag: 2.4 }), ...radial(x, y, 3, { speed: [10, 30], colors: ["#a3e635"], shape: "glow", size: [30, 44], life: [0.5, 0.8] })], rings: [ring(x, y, "#22d3ee", 220, 2, 0.6), ring(x, y, "#a3e635", 340, 2, 0.7), ring(x, y, "#ffffff", 460, 1.5, 0.8)] }),
  // Stars thrown from a magenta spotlight.
  "fx-spotlight": (x, y) => ({ particles: [...fountain(x, y, 30, { colors: ["#f0abfc", "#ffffff", "#fde68a"], shape: "star", size: [6, 11], speed: [320, 620], spread: 0.8 }), ...radial(x, y, 4, { speed: [10, 40], colors: ["#c026d3"], shape: "glow", size: [40, 56], life: [0.5, 0.8] })], rings: [ring(x, y, "#c026d3", 380, 4, 0.7)], flash: { color: "rgba(192,38,211,0.12)", max: 0.2 } }),
  // Clear bubbles that float up, wobble and pop in a soft ring.
  "fx-glass": (x, y) => ({ particles: [...fountain(x, y, 22, { colors: ["rgba(255,255,255,0.9)", "rgba(186,230,253,0.9)", "rgba(221,214,254,0.9)"], shape: "bubble", size: [8, 18], speed: [160, 360], spread: 1.1, g: -90, life: [1.1, 1.7] }), ...radial(x, y, 14, { speed: [120, 260], colors: ["#ffffff", "#e0f2fe"], shape: "dot", size: [2, 3.5], drag: 2.4 })], rings: [ring(x, y, "rgba(255,255,255,0.95)", 240, 2.5, 0.55), ring(x, y, "#bae6fd", 340, 1.5, 0.7)] }),
  // Square pixels in four arcade colors.
  "fx-pixel": (x, y) => ({ particles: radial(x, y, 40, { speed: [220, 480], colors: ["#22d3ee", "#db2777", "#facc15", "#22c55e"], shape: "rect", size: [6, 9], drag: 2.6, g: 300 }), rings: [ring(x, y, "#facc15", 260, 3)] }),
  // Confetti plus party emoji.
  "fx-party": (x, y) => ({ particles: [...fountain(x, y, 60, { colors: CONFETTI, shape: "rect", size: [6, 10], speed: [450, 850], spread: 1.2 }), ...fountain(x, y, 10, { colors: ["#000"], shape: "text", size: [22, 30], texts: ["🎉", "🥳", "✨", "🎊"], speed: [380, 620], spread: 0.8 })], rings: [] }),
};

/** An effect's colours and main shape, for still previews in the shop
 * (read once from a sample burst, then cached). */
const LOOKS = new Map<string, { colors: string[]; shape: Shape; ring: string | null }>();
export function fxLook(id: string): { colors: string[]; shape: Shape; ring: string | null } {
  const hit = LOOKS.get(id);
  if (hit) return hit;
  const shot = EFFECTS[id]?.(0, 0);
  const count = new Map<string, number>();
  const shapes = new Map<Shape, number>();
  for (const p of shot?.particles ?? []) {
    if (p.shape === "text" || p.shape === "glow") continue;
    count.set(p.color, (count.get(p.color) ?? 0) + 1);
    shapes.set(p.shape, (shapes.get(p.shape) ?? 0) + 1);
  }
  const colors = [...count].sort((a, b) => b[1] - a[1]).map(([c]) => c).slice(0, 5);
  const shape = [...shapes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "dot";
  const look = { colors: colors.length ? colors : ["#34d399"], shape, ring: shot?.rings[0]?.color ?? null };
  LOOKS.set(id, look);
  return look;
}

const EVENT = "docket:fx";

/** Plays an effect from a point on screen (client coordinates). */
export function playFx(id: string | null | undefined, x: number, y: number) {
  if (!id || !EFFECTS[id] || typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { id, x, y } }));
}

/** Plays the student's equipped effect from the middle of an element. */
export function playEquippedFx(el: Element | null) {
  if (!el || typeof document === "undefined") return;
  const id = document.documentElement.getAttribute("data-fx");
  const r = el.getBoundingClientRect();
  playFx(id, r.left + r.width / 2, r.top + r.height / 2);
}

export const FX_EVENT = EVENT;
