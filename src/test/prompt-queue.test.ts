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

  it("the Terms go first: an open window steps aside and comes back after", async () => {
    const q = await import("@/lib/prompt-queue");
    q.requestPrompt("welcome", "nice");
    q.requestPrompt("canvas", "urgent");
    expect(q.currentPrompt()).toBe("welcome");
    q.requestPrompt("terms", "first");
    expect(q.currentPrompt()).toBe("terms");
    q.requestPrompt("broadcast", "urgent");
    expect(q.currentPrompt()).toBe("terms");
    q.releasePrompt("terms");
    vi.advanceTimersByTime(800);
    // The window that was open gets its turn back, even though it is "nice".
    expect(q.currentPrompt()).toBe("welcome");
  });

  it("nothing opens while the Terms wait to be agreed to", async () => {
    const q = await import("@/lib/prompt-queue");
    q.requestPrompt("terms", "first");
    q.requestPrompt("canvas", "urgent");
    q.holdPrompt("tour");
    vi.advanceTimersByTime(5000);
    expect(q.currentPrompt()).toBe("terms");
  });
});
