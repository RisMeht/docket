import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Reads asked for together share one /api/batch request; each caller gets
// its own answer, and a failed batch falls back to separate requests.
describe("batched reads", () => {
  const calls: { url: string; body?: string }[] = [];
  beforeEach(() => {
    calls.length = 0;
    vi.stubGlobal("window", {});
    vi.stubGlobal("navigator", {});
    vi.resetModules();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sends reads made together as one request", async () => {
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body as string | undefined });
      if (url === "/api/batch") {
        const { urls } = JSON.parse(init!.body as string) as { urls: string[] };
        return new Response(JSON.stringify({ results: urls.map((u) => (u === "/api/tasks" ? { status: 401, body: { error: "Unauthorized" } } : { status: 200, body: { from: u } })) }));
      }
      return new Response("{}");
    });
    const { batchFetch, batchable } = await import("@/lib/batch-fetch");
    expect(batchable("/api/assignments")).toBe(true);
    expect(batchable("/api/submissions")).toBe(false);
    const [a, c, t] = await Promise.allSettled([batchFetch("/api/assignments"), batchFetch("/api/courses"), batchFetch("/api/tasks")]);
    expect(calls.map((x) => x.url)).toEqual(["/api/batch"]);
    expect(a).toEqual({ status: "fulfilled", value: { from: "/api/assignments" } });
    expect(c).toEqual({ status: "fulfilled", value: { from: "/api/courses" } });
    expect(t.status).toBe("rejected");
  });

  it("falls back to separate requests when the batch fails", async () => {
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push({ url });
      if (url === "/api/batch") throw new TypeError("offline");
      return new Response(JSON.stringify({ alone: url }));
    });
    const { batchFetch } = await import("@/lib/batch-fetch");
    const out = await Promise.all([batchFetch("/api/assignments"), batchFetch("/api/courses")]);
    expect(out).toEqual([{ alone: "/api/assignments" }, { alone: "/api/courses" }]);
    expect(calls.map((x) => x.url)).toEqual(["/api/batch", "/api/assignments", "/api/courses"]);
  });

  it("sends a lone read as a normal request", async () => {
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push({ url });
      return new Response(JSON.stringify({ ok: url }));
    });
    const { batchFetch } = await import("@/lib/batch-fetch");
    expect(await batchFetch("/api/notes")).toEqual({ ok: "/api/notes" });
    expect(calls.map((x) => x.url)).toEqual(["/api/notes"]);
  });
});
