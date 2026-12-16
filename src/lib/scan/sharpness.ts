/*
 * How sharp a picture is: the variance of its Laplacian (Pech-Pacheco et
 * al. 2000), the usual focus measure in scanner apps. Blur from focus or a
 * moving hand softens edges and the number drops. It depends on the
 * scene, so it's only compared between frames of the same page.
 * Pure (RGBA in), tested.
 */
export type Rect = { x: number; y: number; w: number; h: number };

export function sharpness(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number, rect?: Rect): number {
  const x0 = Math.max(1, Math.floor(rect?.x ?? 0)), y0 = Math.max(1, Math.floor(rect?.y ?? 0));
  const x1 = Math.min(width - 1, Math.ceil((rect ? rect.x + rect.w : width))), y1 = Math.min(height - 1, Math.ceil((rect ? rect.y + rect.h : height)));
  const g = (x: number, y: number) => { const i = (y * width + x) * 4; return 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]; };
  let sum = 0, sum2 = 0, n = 0;
  for (let y = y0; y < y1 - 1; y++) for (let x = x0; x < x1 - 1; x++) {
    const v = g(x - 1, y) + g(x + 1, y) + g(x, y - 1) + g(x, y + 1) - 4 * g(x, y);
    sum += v; sum2 += v * v; n++;
  }
  if (!n) return 0;
  const m = sum / n;
  return sum2 / n - m * m;
}

/** Auto capture's focus gate: sharp enough when this frame is at least
 * `share` of the sharpest seen while holding this page (focus has settled
 * and the hand isn't moving). `peak` decays slowly so one lucky frame
 * can't block capture for long. */
export function sharpEnough(now: number, peak: number, share = 0.85): boolean {
  return peak <= 0 || now >= peak * share;
}
export const decayPeak = (peak: number, now: number) => Math.max(now, peak * 0.97);
