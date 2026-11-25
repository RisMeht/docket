import { beforeEach, describe, expect, it, vi } from "vitest";

describe("prompt queue", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  });

  it("shows one window at a time and passes the turn on", async () => {
    const q = await import("@/lib/prompt-queue");
    q.requestPrompt("tip", "nice");
    q.requestPrompt("canvas", "urgent");
    expect(q.currentPrompt()).toBe("tip");
    q.releasePrompt("tip");
    expect(q.currentPrompt()).toBe(null);
    vi.advanceTimersByTime(800);
    expect(q.currentPrompt()).toBe("canvas");
  });

  it("puts urgent ahead of nice when both are waiting", async () => {
    const q = await import("@/lib/prompt-queue");
    q.holdPrompt("tour");
    q.requestPrompt("welcome", "nice");
    q.requestPrompt("canvas", "urgent");
    q.releasePrompt("tour");
    vi.advanceTimersByTime(800);
    expect(q.currentPrompt()).toBe("canvas");
  });

  it("allows one nice window a day, but urgent ones always get a turn", async () => {
    const q = await import("@/lib/prompt-queue");
    q.requestPrompt("welcome", "nice");
    q.releasePrompt("welcome");
    vi.advanceTimersByTime(800);
    q.requestPrompt("tip", "nice");
    expect(q.currentPrompt()).toBe(null);
    q.requestPrompt("canvas", "urgent");
    expect(q.currentPrompt()).toBe("canvas");
  });
});
