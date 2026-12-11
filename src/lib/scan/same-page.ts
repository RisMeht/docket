import { warp, type Pixels, type Quad } from "@/lib/scan/geometry";

/* "Is this still the page I just took?" for batch scanning: a tiny,
 * flattened, lighting-normalised copy of what's inside the outline, compared
 * with the one taken at the last capture. Shaking hands and light changes
 * keep it the same; a new sheet changes it. Pure, so it's tested. */
const TW = 24, TH = 32;

export function pageThumb(frame: Pixels, q: Quad): Float32Array {
  const small = warp(frame, q, TW, TH);
  const v = new Float32Array(TW * TH);
  let sum = 0;
  for (let i = 0, o = 0; o < v.length; i += 4, o++) { v[o] = 0.299 * small.data[i] + 0.587 * small.data[i + 1] + 0.114 * small.data[i + 2]; sum += v[o]; }
  const mean = sum / v.length;
  let sq = 0;
  for (const x of v) sq += (x - mean) ** 2;
  const sd = Math.sqrt(sq / v.length) || 1;
  for (let o = 0; o < v.length; o++) v[o] = (v[o] - mean) / sd;
  return v;
}

/** 0 = identical, about 1.1 = unrelated. */
export function thumbDistance(a: Float32Array, b: Float32Array): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]);
  return d / a.length;
}

/** Above this a different sheet is under the camera (the same sheet in
 * shaking hands measured up to ~0.55 in tests, a new one ~1). */
export const NEW_PAGE = 0.8;
