import { describe, expect, it } from "vitest";
import { detectPage } from "@/lib/scan/auto-crop";
import type { Pixels } from "@/lib/scan/geometry";

/** A dark desk with a white quadrilateral page on it. */
function photo(w: number, h: number, corners: [number, number][]): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  const inside = (x: number, y: number) => {
    let s = 0;
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = corners[i], [bx, by] = corners[(i + 1) % 4];
      const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      if (c !== 0) { if (s && Math.sign(c) !== s) return false; s = Math.sign(c); }
    }
    return true;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = inside(x, y) ? 235 : 60 + ((x * 7 + y * 13) % 20);
    const i = (y * w + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
  }
  return { data, width: w, height: h };
}

describe("auto crop finds the page", () => {
  it("finds a tilted page's four corners", () => {
    const c: [number, number][] = [[120, 80], [520, 110], [500, 700], [90, 660]];
    const q = detectPage(photo(640, 800, c))!;
    expect(q).not.toBeNull();
    q.forEach((p, i) => {
      expect(Math.abs(p.x - c[i][0])).toBeLessThan(14);
      expect(Math.abs(p.y - c[i][1])).toBeLessThan(14);
    });
  });
  it("gives up when the page fills the photo or isn't there", () => {
    expect(detectPage(photo(400, 500, [[0, 0], [399, 0], [399, 499], [0, 499]]))).toBeNull();
    expect(detectPage(photo(400, 500, [[10, 10], [40, 10], [40, 40], [10, 40]]))).toBeNull();
  });
});
