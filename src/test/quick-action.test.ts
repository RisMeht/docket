import { afterEach, describe, expect, it, vi } from "vitest";

const toast = vi.fn();
vi.mock("sonner", () => ({ toast: (...a: unknown[]) => toast(...a) }));

import { afterPaint, quietSaveFailed, saveJson } from "@/lib/quick-action";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  toast.mockReset();
});

describe("quick actions", () => {
  it("runs work after the next frame, not inside the tap", () => {
    vi.useFakeTimers();
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { frames.push(cb); return frames.length; });
    const fn = vi.fn();
    afterPaint(fn);
    expect(fn).not.toHaveBeenCalled();
    frames.shift()!(0);
    expect(fn).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(fn).toHaveBeenCalledOnce();
  });

  it("falls back to a timer without requestAnimationFrame", () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestAnimationFrame", undefined);
    const fn = vi.fn();
    afterPaint(fn);
    vi.runAllTimers();
    expect(fn).toHaveBeenCalledOnce();
  });

  it("throws when the server refuses, so the caller rolls back", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    await expect(saveJson("/api/tasks/x", "PATCH", { starred: true })).rejects.toThrow();
  });

  it("returns the saved body and sends keepalive", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ next: null }), { status: 200 }));
    vi.stubGlobal("fetch", f);
    await expect(saveJson("/api/tasks/x", "PATCH", { completed: true })).resolves.toEqual({ next: null });
    expect((f.mock.calls[0] as unknown as [string, RequestInit])[1].keepalive).toBe(true);
  });

  it("shows one quiet toast for a burst of failures", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-08T12:00:00Z"));
    quietSaveFailed();
    quietSaveFailed();
    quietSaveFailed();
    expect(toast).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date("2026-12-08T12:00:05Z"));
    quietSaveFailed();
    expect(toast).toHaveBeenCalledTimes(2);
  });
});
