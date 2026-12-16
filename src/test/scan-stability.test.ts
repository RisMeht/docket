import { describe, expect, it } from "vitest";
import { fitScale, MIN_SIDE, PAGE_SIDE, pageSide, STREAM } from "@/lib/scan/budget";
import { resumable, type SessionMeta } from "@/lib/scan/session";
import { openCamera, setTorch } from "@/lib/scan/camera";

/* The iPhone scanner crashed before saving (10 of 10 scans, Dec 2026):
   pages held as full-size bitmaps, a camera re-asked between pages, and a
   torch change that dropped Safari's camera to 640x480. */

describe("scanner memory budget", () => {
  it("keeps pages at ~2500 px and steps down with many pages, little memory or a crash", () => {
    expect(pageSide({})).toBe(PAGE_SIDE);
    expect(pageSide({ pages: 15 })).toBe(2000);
    expect(pageSide({ pages: 25 })).toBe(1600);
    expect(pageSide({ deviceMemory: 2 })).toBe(2000);
    expect(pageSide({ crashes: 1 })).toBe(2000);
    expect(pageSide({ pages: 25, crashes: 5 })).toBe(MIN_SIDE);
  });
  it("never scales a picture up", () => {
    expect(fitScale(1920, 1440, 2500)).toBe(1);
    expect(fitScale(4032, 3024, 2500)).toBeCloseTo(2500 / 4032);
  });
});

describe("resume your scan", () => {
  const meta = (updatedAt: number): SessionMeta => ({ title: "Scan", startedAt: updatedAt, updatedAt, filter: "color", shadows: 1, open: true, path: "/scans" });
  const page = { id: 1, order: 1, src: new Blob(["x"]), w: 10, h: 10, quad: null, found: false, turns: 0 };
  it("offers a scan with pages from the last few days", () => {
    const now = Date.now();
    expect(resumable({ meta: meta(now - 3600_000), pages: [page] }, now)).toBe(true);
    expect(resumable({ meta: meta(now), pages: [] }, now)).toBe(false);
    expect(resumable({ meta: meta(now - 4 * 24 * 3600_000), pages: [page] }, now)).toBe(false);
    expect(resumable(null, now)).toBe(false);
  });
});

describe("camera constraints", () => {
  function stubCamera(settings: Record<string, unknown> = {}) {
    const applied: MediaTrackConstraints[] = [];
    const track = {
      getCapabilities: () => ({ torch: true, zoom: { min: 1, max: 5 }, focusMode: ["continuous"] }),
      getSettings: () => settings,
      applyConstraints: async (c: MediaTrackConstraints) => { applied.push(c); },
    };
    const stream = { getVideoTracks: () => [track], getTracks: () => [track] } as unknown as MediaStream;
    const had = Object.getOwnPropertyDescriptor(globalThis.navigator, "mediaDevices");
    Object.defineProperty(globalThis.navigator, "mediaDevices", { value: { getUserMedia: async () => stream }, configurable: true });
    const restore = () => { if (had) Object.defineProperty(globalThis.navigator, "mediaDevices", had); else delete (globalThis.navigator as unknown as { mediaDevices?: unknown }).mediaDevices; };
    return { applied, restore };
  }

  it("repeats the stream size with the flashlight (Safari dropped to 640x480 without it)", async () => {
    const cam = stubCamera({ zoom: 1, focusMode: "continuous", torch: false });
    try {
      const s = await openCamera();
      expect(cam.applied).toHaveLength(0); // nothing to change at open: no reconfigure
      await setTorch(s, true);
      const c = cam.applied[0];
      expect(c.advanced).toEqual([{ torch: true }]);
      expect((c.width as { ideal: number }).ideal).toBe(STREAM.width);
      expect((c.height as { ideal: number }).ideal).toBe(STREAM.height);
    } finally {
      cam.restore();
    }
  });

  it("only sets zoom and focus when they aren't already right", async () => {
    const cam = stubCamera({ zoom: 2, focusMode: "manual" });
    try {
      await openCamera();
      expect(cam.applied).toHaveLength(1);
      expect(cam.applied[0].advanced).toEqual([{ focusMode: "continuous", zoom: 1 }]);
      expect((cam.applied[0].width as { ideal: number }).ideal).toBe(STREAM.width);
    } finally {
      cam.restore();
    }
  });
});
