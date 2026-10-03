import type React from "react";
import { type RGB, rgbToHsl, rgbToHex, adjustForContrast, contrastRatio } from "@/lib/color";

export interface ExtractedTheme {
  /** Resized, compressed JPEG data URL — small enough to store in
   * localStorage alongside the rest of the theme prefs. */
  image: string;
  accent: string;
  accentHover: string;
  isDark: boolean;
  /** A CSS background (colour blend) used instead of the photo. */
  css?: string;
  /** Photo softness in px (default 3) and brightness (default 0.75 dark / 0.95 light). */
  blur?: number;
  dim?: number;
}

/** The full-screen style for a custom theme: its photo or colour blend,
 * softened and dimmed so glass panels stay readable over it. */
export function customBackgroundStyle(t: ExtractedTheme): React.CSSProperties {
  const blur = t.blur ?? 3;
  const dim = t.dim ?? (t.isDark ? 0.75 : 0.95);
  return t.css
    ? { background: t.css }
    : {
        backgroundImage: `url(${t.image})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        filter: `blur(${blur}px) brightness(${dim})`,
        transform: blur > 0 ? "scale(1.04)" : undefined,
      };
}

/** One-tap colour blends for "Make your own". */
export const BLENDS: { name: string; css: string; accent: string; accentHover: string; isDark: boolean }[] = [
  { name: "Peach", isDark: false, accent: "#e8590c", accentHover: "#c2410c", css: "radial-gradient(at 15% 20%, #ffd6a5 0, transparent 55%), radial-gradient(at 85% 25%, #ffadad 0, transparent 50%), radial-gradient(at 50% 95%, #fdffb6 0, transparent 55%), #fff1e6" },
  { name: "Lavender", isDark: false, accent: "#7048e8", accentHover: "#5f3dc4", css: "radial-gradient(at 20% 15%, #e0c3fc 0, transparent 55%), radial-gradient(at 85% 35%, #8ec5fc 0, transparent 50%), radial-gradient(at 40% 100%, #fbc2eb 0, transparent 55%), #f3eefe" },
  { name: "Mint", isDark: false, accent: "#2b8a3e", accentHover: "#237032", css: "radial-gradient(at 15% 25%, #d4fc79 0, transparent 55%), radial-gradient(at 85% 20%, #96e6a1 0, transparent 50%), radial-gradient(at 60% 100%, #a1e3f9 0, transparent 55%), #effbf1" },
  { name: "Cotton Candy", isDark: false, accent: "#d6336c", accentHover: "#a61e4d", css: "radial-gradient(at 20% 20%, #fbc2eb 0, transparent 55%), radial-gradient(at 80% 30%, #a6c1ee 0, transparent 50%), radial-gradient(at 50% 100%, #ffe1f0 0, transparent 55%), #fdf0f7" },
  { name: "Deep Sea", isDark: true, accent: "#3bc9db", accentHover: "#66d9e8", css: "radial-gradient(at 20% 15%, #12456b 0, transparent 55%), radial-gradient(at 85% 40%, #0b6b6b 0, transparent 50%), radial-gradient(at 40% 100%, #1b2a6b 0, transparent 55%), #060d1a" },
  { name: "Midnight", isDark: true, accent: "#74c0fc", accentHover: "#a5d8ff", css: "radial-gradient(at 15% 20%, #243b55 0, transparent 55%), radial-gradient(at 85% 30%, #3a2a6b 0, transparent 50%), radial-gradient(at 50% 100%, #141e30 0, transparent 55%), #0a0e18" },
  { name: "Ember", isDark: true, accent: "#ff8787", accentHover: "#ffa8a8", css: "radial-gradient(at 20% 20%, #6f0000 0, transparent 55%), radial-gradient(at 85% 35%, #8a2c0d 0, transparent 50%), radial-gradient(at 40% 100%, #3a0230 0, transparent 55%), #120206" },
  { name: "Nebula", isDark: true, accent: "#da77f2", accentHover: "#e599f7", css: "radial-gradient(at 15% 20%, #4b1a7a 0, transparent 55%), radial-gradient(at 85% 30%, #1b5e5a 0, transparent 50%), radial-gradient(at 50% 100%, #7a1a4b 0, transparent 55%), #0b0614" },
];

const MAX_DIMENSION = 1600; // stored/displayed background image
const SAMPLE_SIZE = 80; // analysis canvas — small on purpose, only need the palette

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Couldn't read that image"));
    img.src = URL.createObjectURL(file);
  });
}

function drawToCanvas(img: HTMLImageElement, maxDim: number): HTMLCanvasElement {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas isn't supported here");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Buckets sampled pixels by hue (skipping near-neutral ones) and picks
 * the bucket that's both common AND vivid — frequency alone tends to pick
 * whatever large flat area dominates the photo (a wall, the sky), which
 * usually isn't the color anyone would call "the accent". */
function pickAccent(pixels: Uint8ClampedArray): RGB {
  const buckets = new Map<number, { count: number; r: number; g: number; b: number; s: number }>();
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const [h, s, l] = rgbToHsl([r, g, b]);
    if (s < 0.25 || l < 0.12 || l > 0.9) continue; // skip near-gray/black/white
    const hueBucket = Math.round(h / 15) * 15;
    const existing = buckets.get(hueBucket);
    if (existing) {
      existing.count++;
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.s += s;
    } else {
      buckets.set(hueBucket, { count: 1, r, g, b, s });
    }
  }

  if (buckets.size === 0) return [90, 140, 220]; // flat/monochrome photo — a reasonable neutral blue

  let bestKey = -1;
  let bestScore = -1;
  for (const [key, v] of buckets) {
    const avgSat = v.s / v.count;
    const score = v.count * avgSat; // common AND vivid, not just common
    if (score > bestScore) {
      bestScore = score;
      bestKey = key;
    }
  }
  const winner = buckets.get(bestKey)!;
  return [winner.r / winner.count, winner.g / winner.count, winner.b / winner.count];
}

function averageBrightness(pixels: Uint8ClampedArray): number {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    sum += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
    n++;
  }
  return sum / n / 255;
}

/** Reads an uploaded photo, derives a small usable theme from it (an
 * accent color pulled to a guaranteed-contrast lightness, and whether the
 * photo reads light or dark overall so the rest of the UI's text/glass
 * can match it), and returns a resized copy small enough to keep in
 * localStorage. Runs entirely client-side — the original file never
 * leaves the browser. */
export async function extractThemeFromImage(file: File): Promise<ExtractedTheme> {
  const img = await loadImage(file);
  try {
    const sampleCanvas = drawToCanvas(img, SAMPLE_SIZE);
    const ctx = sampleCanvas.getContext("2d")!;
    const { data } = ctx.getImageData(0, 0, sampleCanvas.width, sampleCanvas.height);

    const isDark = averageBrightness(data) < 0.5;
    const background: RGB = isDark ? [25, 25, 25] : [255, 255, 255];

    const rawAccent = pickAccent(data);
    const accentRgb = adjustForContrast(rawAccent, background, 4.5);
    const hoverBg: RGB = isDark ? [0, 0, 0] : [255, 255, 255];
    // Hover state: push a bit further past the base target so it's
    // visibly distinct from the resting accent, same idea as every
    // hand-picked scene's accent/accent-hover pair.
    const hoverRgb = adjustForContrast(accentRgb, hoverBg, contrastRatio(accentRgb, background) + 1.2);

    const displayCanvas = drawToCanvas(img, MAX_DIMENSION);
    const image = displayCanvas.toDataURL("image/jpeg", 0.82);

    return { image, accent: rgbToHex(accentRgb), accentHover: rgbToHex(hoverRgb), isDark };
  } finally {
    URL.revokeObjectURL(img.src);
  }
}
