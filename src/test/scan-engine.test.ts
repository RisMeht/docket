import { describe, expect, it } from "vitest";
import { insetQuad, trimTable, type Pixels, type Quad } from "@/lib/scan/geometry";
import { enhance, extreme, fillHoles, med5, paperModel } from "@/lib/scan/enhance";
import { sharpEnough, sharpness } from "@/lib/scan/sharpness";
import { NEW_PAGE, pageThumb, thumbDistance } from "@/lib/scan/same-page";
import { pick, refine, refineStill, sane, share, support, toGray } from "@/lib/scan/fit";
import { autoTorch, openCamera } from "@/lib/scan/camera";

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
  it("measures the paper's colour under the ink", () => {
    const p = page(160, 160, 2);
    const { bg } = paperModel(p);
    expect(Math.min(...bg[0].d)).toBeGreaterThan(200);
  });
  it("Auto color turns a bluish hand shadow into white paper, not a blotch", () => {
    // Right half in a shadow lit by bluer light (R and G darker than B).
    const p = page(240, 240, 3);
    for (let y = 0; y < 240; y++) for (let x = 120; x < 240; x++) {
      const i = (y * 240 + x) * 4;
      p.data[i] *= 0.42; p.data[i + 1] *= 0.46; p.data[i + 2] *= 0.58;
    }
    const out = enhance(p, "color");
    for (const x of [12, 230]) {
      const i = (7 * 240 + x) * 4; // paper, outside the "text"
      expect(out.data[i]).toBeGreaterThan(240);
      expect(Math.abs(out.data[i] - out.data[i + 2])).toBeLessThan(10);
    }
  });
  it("keeps highlighter in Auto color and drops it in B&W", () => {
    const w = 300, h = 300, d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const hl = y > 120 && y < 170 && x > 40 && x < 260;
      const i = (y * w + x) * 4;
      d[i] = 240; d[i + 1] = 238; d[i + 2] = hl ? 90 : 232; d[i + 3] = 255;
    }
    const p = { data: d, width: w, height: h };
    const c = enhance(p, "color"), b = enhance(p, "bw");
    const i = (145 * w + 150) * 4;
    expect(c.data[i + 2]).toBeLessThan(150); // still yellow
    expect(b.data[i]).toBeGreaterThan(240); // white in B&W
  });
  it("removes less shadow when asked", () => {
    const p = page(200, 200, 1, (x) => (x > 100 ? 0.5 : 1));
    const full = enhance(p, "gray"), none = enhance(p, "gray", { shadows: 0 });
    const at2 = (q: Pixels) => q.data[(5 * 200 + 180) * 4];
    expect(at2(full)).toBeGreaterThan(240);
    expect(at2(none)).toBeLessThan(at2(full) - 40);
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

describe("finding the page", () => {
  // A bright page on a darker desk, with a ruled area inside it.
  const W = 240, H = 320;
  const page: Quad = [{ x: 40, y: 50 }, { x: 200, y: 40 }, { x: 210, y: 280 }, { x: 30, y: 270 }];
  function photo(): Pixels {
    const d = new Uint8ClampedArray(W * H * 4);
    const inside = (x: number, y: number, q: Quad) => {
      let s = 0;
      for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; const z = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x); if (z !== 0) { if (s && Math.sign(z) !== s) return false; s = Math.sign(z); } }
      return true;
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = inside(x, y, page) ? ((y % 14 === 0 && x > 60 && x < 180) ? 150 : 235) : 110;
      const i = (y * W + x) * 4; d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
    return { data: d, width: W, height: H };
  }
  const g = () => { const p = photo(); return toGray(p.data, W, H); };
  const off = (q: Quad, dx: number, dy: number): Quad => q.map((p, i) => ({ x: p.x + (i % 2 ? dx : -dx), y: p.y + (i < 2 ? -dy : dy) })) as Quad;
  const worst = (a: Quad, b: Quad) => Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y)));

  it("snaps a rough outline onto the page's edges", () => {
    const rough = off(page, 6, -5);
    expect(worst(rough, page)).toBeGreaterThan(7);
    expect(worst(refine(g(), rough), page)).toBeLessThan(2.5);
  });
  it("scores real edges high and a guess in the desk low", () => {
    expect(support(g(), page)).toBeGreaterThan(0.8);
    expect(support(g(), [{ x: 2, y: 2 }, { x: 25, y: 2 }, { x: 25, y: 30 }, { x: 2, y: 30 }])).toBeLessThan(0.3);
  });
  it("picks the page over a wrong guess, and the page over its ruled area", () => {
    const wrong: Quad = [{ x: 5, y: 5 }, { x: 60, y: 8 }, { x: 58, y: 70 }, { x: 4, y: 66 }];
    const ruled: Quad = [{ x: 62, y: 56 }, { x: 178, y: 56 }, { x: 178, y: 252 }, { x: 62, y: 252 }];
    expect(worst(pick(g(), [wrong, off(page, 4, 3)])!.quad, page)).toBeLessThan(2.5);
    expect(worst(pick(g(), [ruled, off(page, 4, 3)])!.quad, page)).toBeLessThan(2.5);
    expect(pick(g(), [null, undefined])).toBeNull();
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


describe("scanner building blocks", () => {
  it("median of five and the fast max/min match brute force", () => {
    for (let t = 0; t < 2000; t++) {
      const a = Array.from({ length: 5 }, () => Math.floor(Math.random() * 5));
      expect(med5(a[0], a[1], a[2], a[3], a[4])).toBe([...a].sort((x, y) => x - y)[2]);
    }
    const w = 29, h = 17, r = 3, d = Float32Array.from({ length: w * h }, () => Math.random());
    const o = extreme({ d, w, h }, r, true).d;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let m = 0;
      for (let yy = Math.max(0, y - r); yy <= Math.min(h - 1, y + r); yy++) for (let xx = Math.max(0, x - r); xx <= Math.min(w - 1, x + r); xx++) m = Math.max(m, d[yy * w + xx]);
      expect(o[y * w + x]).toBe(m);
    }
  });
  it("fills holes from the cells around them", () => {
    const w = 16, h = 16, d = new Float32Array(w * h).fill(200), hole = new Float32Array(w * h);
    for (let y = 5; y < 10; y++) for (let x = 5; x < 10; x++) { d[y * w + x] = 20; hole[y * w + x] = 1; }
    const f = fillHoles(d, hole, w, h);
    expect(f[7 * w + 7]).toBeCloseTo(200, 0);
  });
  it("trims a strip of desk but not a soft shadow", () => {
    const w = 200, h = 260;
    const mk = (f: (x: number) => number) => {
      const d = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f(x), i = (y * w + x) * 4; d[i] = v; d[i + 1] = v * 0.8; d[i + 2] = v * 0.6; d[i + 3] = 255; }
      return { data: d, width: w, height: h };
    };
    const desk = trimTable(mk((x) => (x < 5 ? 90 : 240)));
    expect(desk.width).toBeLessThanOrEqual(w - 5);
    expect(desk.width).toBeGreaterThan(w - 12);
    const soft = trimTable(mk((x) => 240 - Math.max(0, 40 - x) * 3));
    expect(soft.width).toBe(w);
  });
  it("sees blur as less sharp", () => {
    const w = 64, h = 64, sharp = new Uint8ClampedArray(w * h * 4), blur = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, a = (x >> 2) % 2 ? 230 : 30;
      const b = 130 + 100 * Math.sin(((x - 2) / 8) * Math.PI) ;
      sharp[i] = sharp[i + 1] = sharp[i + 2] = a; blur[i] = blur[i + 1] = blur[i + 2] = b;
      sharp[i + 3] = blur[i + 3] = 255;
    }
    expect(sharpness(sharp, w, h)).toBeGreaterThan(sharpness(blur, w, h) * 5);
    expect(sharpEnough(80, 100)).toBe(false);
    expect(sharpEnough(90, 100)).toBe(true);
  });
  it("makes rough corners exact on the full photo", () => {
    const W = 800, H = 1000, d = new Uint8ClampedArray(W * H * 4);
    const page: Quad = [{ x: 100, y: 120 }, { x: 700, y: 120 }, { x: 700, y: 900 }, { x: 100, y: 900 }];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = x >= 100 && x < 700 && y >= 120 && y < 900 ? 235 : 100, i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    const rough = page.map((p, k) => ({ x: p.x + (k % 2 ? 7 : -6), y: p.y + (k < 2 ? 6 : -7) })) as Quad;
    const r = refineStill(d, W, H, rough);
    for (let k = 0; k < 4; k++) expect(Math.hypot(r[k].x - page[k].x, r[k].y - page[k].y)).toBeLessThan(3);
  });
});

describe("camera stream size", () => {
  it("never asks the live camera for more than 1920x1440 (12 MP froze and crashed iPhones in 3.17.0)", async () => {
    const asked: MediaStreamConstraints[] = [];
    const track = { getCapabilities: () => ({}), applyConstraints: async () => {} };
    const stub = { getUserMedia: async (c: MediaStreamConstraints) => { asked.push(c); return { getVideoTracks: () => [track] } as unknown as MediaStream; } };
    const nav = globalThis.navigator as unknown as { mediaDevices?: unknown };
    const had = Object.getOwnPropertyDescriptor(globalThis.navigator, "mediaDevices");
    Object.defineProperty(globalThis.navigator, "mediaDevices", { value: stub, configurable: true });
    try {
      await openCamera();
    } finally {
      if (had) Object.defineProperty(globalThis.navigator, "mediaDevices", had); else delete nav.mediaDevices;
    }
    const v = asked[0].video as MediaTrackConstraints;
    const ideal = (x: unknown) => (typeof x === "object" && x ? (x as { ideal?: number }).ideal ?? 0 : Number(x ?? 0));
    expect(ideal(v.width)).toBeLessThanOrEqual(1920);
    expect(ideal(v.height)).toBeLessThanOrEqual(1440);
  });
});
