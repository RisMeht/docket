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

// The service worker answers from a saved copy when the network is down and
// marks it. That copy may be days old ("Canvas not connected" from before a
// reconnect), so it may fill an empty screen but never replace live data.
describe("saved copies never replace live data", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("navigator", {});
    vi.resetModules();
  });
  afterEach(() => vi.unstubAllGlobals());
  const saved = (body: unknown) => new Response(JSON.stringify(body), { headers: { "X-Docket-Saved-Copy": "1" } });

  it("uses a saved copy when nothing live was shown yet (opening offline)", async () => {
    const { readJson } = await import("@/lib/batch-fetch");
    expect(await readJson("/api/auth/me", saved({ canvasConnection: null }))).toEqual({ canvasConnection: null });
  });

  it("refuses a saved copy once live data was shown, from the server's first paint or a fetch", async () => {
    const { readJson, markLive } = await import("@/lib/batch-fetch");
    markLive(["/api/auth/me"]);
    await expect(readJson("/api/auth/me", saved({ canvasConnection: null }))).rejects.toThrow(/Offline/);
    expect(await readJson("/api/tasks", new Response(JSON.stringify({ tasks: [] })))).toEqual({ tasks: [] });
    await expect(readJson("/api/tasks", saved({ tasks: ["old"] }))).rejects.toThrow(/Offline/);
  });

  it("still fails plainly on server errors", async () => {
    const { readJson } = await import("@/lib/batch-fetch");
    await expect(readJson("/api/auth/me", new Response("{}", { status: 500 }))).rejects.toThrow(/500/);
  });
});
