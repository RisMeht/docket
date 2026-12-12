import { describe, expect, it } from "vitest";
import { cornerShift, locked, newTracker, stillFor, track, type Tracker } from "@/lib/scan/tracker";
import type { Quad } from "@/lib/scan/geometry";

const DIAG = 1000;
const page = (dx = 0, dy = 0): Quad => [{ x: 100 + dx, y: 100 + dy }, { x: 500 + dx, y: 100 + dy }, { x: 500 + dx, y: 700 + dy }, { x: 100 + dx, y: 700 + dy }];
const run = (frames: (Quad | null)[], step = 60): { t: Tracker; at: number } => {
  let t = newTracker();
  let at = 0;
  for (const f of frames) { at += step; t = track(t, f, at, DIAG); }
  return { t, at };
};
// Hand shake: a few pixels each way, every frame.
const shaky = (n: number) => Array.from({ length: n }, (_, i) => page(((i * 7) % 9) - 4, ((i * 5) % 9) - 4));

describe("scan tracker", () => {
  it("needs two agreeing frames before showing a page", () => {
    expect(run([page()]).t.quad).toBeNull();
    expect(run([page(), page(2, 1)]).t.quad).not.toBeNull();
  });
  it("counts normal hand shake as holding still, so the hold finishes", () => {
    const { t, at } = run(shaky(20));
    expect(locked(t)).toBe(true);
    expect(stillFor(t, at)).toBeGreaterThan(900);
  });
  it("keeps the outline and the hold through a missed frame", () => {
    const { t, at } = run([...shaky(10), null, null, ...shaky(6)]);
    expect(t.quad).not.toBeNull();
    expect(stillFor(t, at)).toBeGreaterThan(900);
  });
  it("drops the page after it's really gone", () => {
    expect(run([...shaky(6), null, null, null, null, null, null, null, null, null]).t.quad).toBeNull();
  });
  it("ignores a one-frame jump to the desk edge, but follows a real move", () => {
    const blip = run([...shaky(8), page(300, 200), ...shaky(3)]).t;
    expect(cornerShift(blip.quad!, page())).toBeLessThan(10);
    const moved = run([...shaky(8), page(300, 200), page(300, 200), page(300, 200), page(300, 200)]).t;
    expect(cornerShift(moved.quad!, page(300, 200))).toBeLessThan(30);
  });
  it("restarts the hold when the page really moves", () => {
    const frames = [...shaky(12), ...Array.from({ length: 6 }, (_, i) => page(20 + i * 12, 0))];
    const { t, at } = run(frames);
    expect(stillFor(t, at)).toBeLessThan(400);
  });
});
