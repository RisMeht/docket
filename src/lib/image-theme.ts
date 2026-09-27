import { type RGB, rgbToHsl, rgbToHex, adjustForContrast, contrastRatio } from "@/lib/color";

export interface ExtractedTheme {
  /** Resized, compressed JPEG data URL — small enough to store in
   * localStorage alongside the rest of the theme prefs. */
  image: string;
  accent: string;
  accentHover: string;
  isDark: boolean;
}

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
