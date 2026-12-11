import { describe, expect, it } from "vitest";
import { insetQuad, type Pixels, type Quad } from "@/lib/scan/geometry";
import { enhance, luminance, paperLight } from "@/lib/scan/enhance";
import { NEW_PAGE, pageThumb, thumbDistance } from "@/lib/scan/same-page";
import { sane, share } from "@/lib/scan/engine";
import { autoTorch } from "@/lib/scan/camera";

/** A white page with dark "text" stripes; `seed` moves the stripes. */
function page(w: number, h: number, seed: number, shade: (x: number, y: number) => number = () => 1): Pixels {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ink = ((y + seed * 7) % 12 < 3 && x > w * 0.1 && x < w * (0.5 + ((y * seed) % 5) / 10)) ? 40 : 235;
    const v = ink * shade(x, y);
    const i = (y * w + x) * 4;
    d[i] = v; d[i + 1] = v; d[i + 2] = v * 0.95; d[i + 3] = 255;
  }
  return { data: d, width: w, height: h };
}
const at = (p: Pixels, x: number, y: number) => p.data[(y * p.width + x) * 4];

describe("scanner filters", () => {
  it("strong B&W turns shadowed paper white and keeps ink black", () => {
    const shadow = (x: number) => 1 - 0.55 * (x / 200); // dark on the right
    const p = page(200, 240, 1, shadow);
    const out = enhance(p, "bw");
    // Paper on the dark side comes out white.
    expect(at(out, 190, 10)).toBeGreaterThan(245);
    expect(at(out, 5, 10)).toBeGreaterThan(245);
    // Ink stays black on both sides.
    let darkest = 255;
    for (let y = 0; y < 24; y++) darkest = Math.min(darkest, at(out, 60, y));
    expect(darkest).toBeLessThan(20);
  });
  it("measures the paper's light under the ink", () => {
    const p = page(160, 160, 2);
    const bg = paperLight(luminance(p), 160, 160);
    expect(Math.min(...bg)).toBeGreaterThan(200);
  });
  it("leaves the original alone", () => {
    const p = page(20, 20, 1);
    expect(enhance(p, "original")).toBe(p);
  });
});

describe("batch scanning", () => {
  const q = insetQuad(120, 160, 0.05);
  it("sees the same sheet as the same, a new sheet as new", () => {
    const a = pageThumb(page(120, 160, 1), q);
    const shaken: Quad = q.map((p) => ({ x: p.x + 2, y: p.y + 1 })) as Quad;
    expect(thumbDistance(a, pageThumb(page(120, 160, 1, () => 0.8), shaken))).toBeLessThan(NEW_PAGE);
    expect(thumbDistance(a, pageThumb(page(120, 160, 4), q))).toBeGreaterThan(NEW_PAGE);
  });
});

describe("outline sanity", () => {
  it("accepts a page and rejects slivers and twisted shapes", () => {
    expect(sane(insetQuad(100, 100, 0.1), 100, 100)).toBe(true);
    expect(sane([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 3 }, { x: 0, y: 3 }], 100, 100)).toBe(false);
    expect(sane([{ x: 10, y: 10 }, { x: 90, y: 90 }, { x: 90, y: 10 }, { x: 10, y: 90 }], 100, 100)).toBe(false);
    expect(share(insetQuad(100, 100, 0), 100, 100)).toBeCloseTo(1);
  });
});

describe("auto flash", () => {
  it("turns on after a dark second and off only when clearly bright", () => {
    expect(autoTorch(false, 50, 500)).toBe(false);
    expect(autoTorch(false, 50, 1000)).toBe(true);
    expect(autoTorch(true, 150, 0)).toBe(true);
    expect(autoTorch(true, 200, 0)).toBe(false);
  });
});

