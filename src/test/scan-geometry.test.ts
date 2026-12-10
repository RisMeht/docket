import { describe, expect, it } from "vitest";
import { applyFilter, applyH, flatSize, homography, orderCorners, rotate, scanFileName, steady, warp, type Quad } from "@/lib/scan/geometry";

describe("scanner geometry", () => {
  it("orders corners TL, TR, BR, BL", () => {
    const q = orderCorners([{ x: 90, y: 95 }, { x: 10, y: 5 }, { x: 5, y: 100 }, { x: 100, y: 0 }]);
    expect(q).toEqual([{ x: 10, y: 5 }, { x: 100, y: 0 }, { x: 90, y: 95 }, { x: 5, y: 100 }]);
  });
  it("homography maps the four corners exactly", () => {
    const src = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 140 }, { x: 0, y: 140 }];
    const dst = [{ x: 12, y: 8 }, { x: 95, y: 20 }, { x: 88, y: 150 }, { x: 5, y: 130 }];
    const H = homography(src, dst);
    src.forEach((p, i) => { const m = applyH(H, p); expect(m.x).toBeCloseTo(dst[i].x, 4); expect(m.y).toBeCloseTo(dst[i].y, 4); });
  });
  it("warps a tilted page flat and keeps size sane", () => {
    const w = 40, h = 40, data = new Uint8ClampedArray(w * h * 4).fill(200);
    const q: Quad = [{ x: 4, y: 2 }, { x: 36, y: 6 }, { x: 34, y: 38 }, { x: 2, y: 34 }];
    const size = flatSize(q, 2000);
    const out = warp({ data, width: w, height: h }, q, size.w, size.h);
    expect(out.width).toBe(size.w);
    expect(out.data[0]).toBe(200);
    expect(flatSize([{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }]).w).toBe(2000);
  });
  it("rotates a quarter turn", () => {
    const p = { data: new Uint8ClampedArray([1, 0, 0, 255, 2, 0, 0, 255]), width: 2, height: 1 };
    const r = rotate(p, 1);
    expect([r.width, r.height]).toEqual([1, 2]);
    expect(r.data[0]).toBe(1);
  });
  it("B&W turns dark ink black and paper white", () => {
    const w = 30, h = 30, d = new Uint8ClampedArray(w * h * 4).fill(230);
    for (let i = 0; i < 4; i++) d[(15 * w + 15) * 4 + i] = i === 3 ? 255 : 20;
    const out = applyFilter({ data: d, width: w, height: h }, "bw");
    expect(out.data[(15 * w + 15) * 4]).toBe(0);
    expect(out.data[0]).toBe(255);
  });
  it("knows a steady outline and names the file", () => {
    const q: Quad = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
    expect(steady(q, q.map((p) => ({ x: p.x + 2, y: p.y })) as Quad, 400)).toBe(true);
    expect(steady(q, q.map((p) => ({ x: p.x + 30, y: p.y })) as Quad, 400)).toBe(false);
    expect(scanFileName("Lab 3: Cells / Mitosis")).toBe("Lab 3 Cells Mitosis - scan.pdf");
  });
});
