import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUILD_TIMEOUT_MS, NOTHING_ARRIVED, decideBuild, watchBuild, type BuildProgress } from "@/lib/canvas/build-watch";

const p = (over: Partial<BuildProgress> = {}): BuildProgress => ({ connected: true, state: "running", error: null, syncedAt: null, classes: 0, assignments: 0, ...over });

describe("decideBuild", () => {
  it("waits while the sync runs", () => {
    expect(decideBuild({ progress: p({ classes: 3 }), connected: true, baseline: null, elapsedMs: 5000 })).toEqual({ kind: "wait" });
  });
  it("is ready once a sync newer than the baseline succeeds", () => {
    expect(decideBuild({ progress: p({ state: "success", syncedAt: "2026-12-08T10:00:00Z", classes: 4, assignments: 30 }), connected: true, baseline: null, elapsedMs: 4000 })).toEqual({ kind: "ready", partial: false });
  });
  it("ignores a success from before this connect", () => {
    expect(decideBuild({ progress: p({ state: "success", syncedAt: "old" }), connected: true, baseline: "old", elapsedMs: 4000 })).toEqual({ kind: "wait" });
  });
  it("ignores success and errors until the connect itself finished", () => {
    expect(decideBuild({ progress: p({ state: "error", error: "x" }), connected: false, baseline: null, elapsedMs: 1000 })).toEqual({ kind: "wait" });
  });
  it("fails a sync error with nothing in", () => {
    expect(decideBuild({ progress: p({ state: "error", error: "Canvas said no" }), connected: true, baseline: null, elapsedMs: 3000 })).toEqual({ kind: "fail", reason: "sync", message: "Canvas said no" });
  });
});

describe("watchBuild timeout", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("fails with a friendly error after 25s when nothing arrived", async () => {
    const onOutcome = vi.fn();
    watchBuild({ poll: async () => p(), isConnected: () => false, onOutcome, now: () => Date.now() });
    await vi.advanceTimersByTimeAsync(BUILD_TIMEOUT_MS - 1500);
    expect(onOutcome).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2000);
    expect(onOutcome).toHaveBeenCalledTimes(1);
    expect(onOutcome).toHaveBeenCalledWith({ kind: "fail", reason: "timeout", message: NOTHING_ARRIVED });
  });

  it("finishes with partial data at 25s and keeps the sync's classes", async () => {
    const onOutcome = vi.fn();
    const onProgress = vi.fn();
    let n = 0;
    // Classes show up after a few polls; assignments never finish in time.
    watchBuild({ poll: async () => p({ classes: ++n > 3 ? 5 : 0, assignments: n > 6 ? 12 : 0 }), isConnected: () => true, onProgress, onOutcome, now: () => Date.now() });
    await vi.advanceTimersByTimeAsync(6000);
    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ classes: 5 }));
    expect(onOutcome).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(BUILD_TIMEOUT_MS);
    expect(onOutcome).toHaveBeenCalledTimes(1);
    expect(onOutcome).toHaveBeenCalledWith({ kind: "ready", partial: true });
  });

  it("still times out when the progress request hangs", async () => {
    const onOutcome = vi.fn();
    watchBuild({ poll: () => new Promise(() => {}), isConnected: () => true, onOutcome, now: () => Date.now() });
    await vi.advanceTimersByTimeAsync(BUILD_TIMEOUT_MS + 10);
    expect(onOutcome).toHaveBeenCalledWith({ kind: "fail", reason: "timeout", message: NOTHING_ARRIVED });
  });

  it("stops polling once ready", async () => {
    const poll = vi.fn(async () => p({ state: "success", syncedAt: "new", classes: 2, assignments: 9 }));
    const onOutcome = vi.fn();
    watchBuild({ poll, isConnected: () => true, onOutcome, now: () => Date.now() });
    await vi.advanceTimersByTimeAsync(5000);
    expect(onOutcome).toHaveBeenCalledWith({ kind: "ready", partial: false });
    expect(poll).toHaveBeenCalledTimes(1);
  });
});
