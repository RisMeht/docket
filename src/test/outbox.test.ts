import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("swr", () => ({ mutate: vi.fn() }));

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
let online = true;

beforeEach(() => {
  vi.resetModules();
  online = true;
  vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("localStorage", memoryStorage());
  vi.stubGlobal("navigator", { get onLine() { return online; } });
});
afterEach(() => vi.unstubAllGlobals());

describe("offline saves (outbox)", () => {
  it("queues a save made with no signal and answers 202 { queued }", async () => {
    const ob = await import("@/lib/outbox");
    online = false;
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const res = await ob.sendOrQueue("/api/tasks/a", "PATCH", { completed: true });
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ queued: true });
    expect(f).not.toHaveBeenCalled();
    expect(ob.outboxBusy()).toBe(true);
  });

  it("queues when the request never reaches a server", async () => {
    const ob = await import("@/lib/outbox");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Load failed"); }));
    const res = await ob.sendOrQueue("/api/assignments/x", "PATCH", { starred: true });
    expect(res.status).toBe(202);
  });

  it("sends in order once back, giving a new task's edits its real id", async () => {
    const ob = await import("@/lib/outbox");
    ob.setOutboxUser("u1");
    online = false;
    const tmp = ob.tempId();
    ob.enqueue("/api/tasks", "POST", { title: "Essay" }, { tempId: tmp });
    await ob.sendOrQueue(`/api/tasks/${tmp}`, "PATCH", { completed: true });
    online = true;
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      calls.push(`${init.method} ${url}`);
      return new Response(JSON.stringify(url === "/api/tasks" ? { task: { id: "real1" } } : {}), { status: 200 });
    }));
    await ob.flushOutbox();
    expect(calls).toEqual(["POST /api/tasks", "PATCH /api/tasks/real1"]);
    expect(ob.outboxBusy()).toBe(false);
  });

  it("keeps changes when the server is down and drops ones it refuses", async () => {
    const ob = await import("@/lib/outbox");
    ob.setOutboxUser("u1");
    online = false;
    await ob.sendOrQueue("/api/tasks/a", "PATCH", { starred: true });
    await ob.sendOrQueue("/api/tasks/b", "PATCH", { starred: true });
    online = true;
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
    await ob.flushOutbox();
    expect(ob.outboxBusy()).toBe(true);
    vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response("{}", { status: url.endsWith("/a") ? 404 : 200 })));
    await ob.flushOutbox();
    expect(ob.outboxBusy()).toBe(false);
    expect(ob.takeFailed()).toBe(1);
  });

  it("never sends someone else's changes", async () => {
    const ob = await import("@/lib/outbox");
    ob.setOutboxUser("u1");
    online = false;
    await ob.sendOrQueue("/api/tasks/a", "PATCH", { starred: true });
    ob.setOutboxUser("u2");
    online = true;
    const f = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", f);
    await ob.flushOutbox();
    expect(f).not.toHaveBeenCalled();
    expect(ob.outboxBusy()).toBe(false);
  });

  it("swaps a temporary id in urls and bodies", async () => {
    const { swapId } = await import("@/lib/outbox");
    const out = swapId([{ id: "1", url: "/api/tasks/tmp_x", method: "PATCH", body: '{"parent":"tmp_x"}', at: 0 }], "tmp_x", "r");
    expect(out[0]).toMatchObject({ url: "/api/tasks/r", body: '{"parent":"r"}' });
  });
});
