import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { connectErrorText, connectPathFor, connectWithExtension, isInstructureHost, pingExtension, tokenSettingsUrl, watchForExtension, type BridgeWindow, type ConnectEvent } from "@/lib/canvas/extension-connect";

/* A page window whose "extension" answers posted messages. */
function fakeWindow(answer?: (msg: Record<string, unknown>, reply: (data: Record<string, unknown>) => void) => void) {
  const listeners = new Set<(e: MessageEvent) => void>();
  const posted: Record<string, unknown>[] = [];
  const w = {
    location: { origin: "https://docketplanner.me" },
    addEventListener: (_: "message", fn: (e: MessageEvent) => void) => listeners.add(fn),
    removeEventListener: (_: "message", fn: (e: MessageEvent) => void) => listeners.delete(fn),
    postMessage: (msg: unknown) => {
      posted.push(msg as Record<string, unknown>);
      if ((msg as { source?: string }).source === "docket-app") answer?.(msg as Record<string, unknown>, (data) => emit({ source: "docket-extension", ...data }));
    },
  } satisfies BridgeWindow;
  function emit(data: unknown, source: unknown = w) {
    for (const fn of [...listeners]) fn({ source, data } as MessageEvent);
  }
  return { w, emit, posted, listeners };
}

afterEach(() => vi.useRealTimers());

describe("finding the extension", () => {
  it("reads the version and whether it can connect", async () => {
    const { w } = fakeWindow((m, reply) => m.type === "PING" && reply({ type: "PONG", id: m.id, version: "1.1.0", caps: ["sync", "connect"] }));
    expect(await pingExtension(w)).toEqual({ version: "1.1.0", canConnect: true });
  });

  it("treats the old extension (no caps) as needing an update", async () => {
    const { w } = fakeWindow((m, reply) => m.type === "PING" && reply({ type: "PONG", id: m.id }));
    expect(await pingExtension(w)).toEqual({ version: "1.0", canConnect: false });
  });

  it("answers null when nothing is installed", async () => {
    const { w } = fakeWindow();
    expect(await pingExtension(w, 20)).toBeNull();
  });

  it("ignores messages from other windows and other senders", async () => {
    const { w, emit } = fakeWindow();
    const p = pingExtension(w, 40);
    emit({ source: "docket-extension", type: "READY", caps: ["connect"] }, {});
    emit({ source: "someone-else", type: "READY", caps: ["connect"] });
    expect(await p).toBeNull();
  });

  it("notices the extension right after install without a reload", async () => {
    vi.useFakeTimers();
    const { w, emit, listeners } = fakeWindow();
    const found = vi.fn();
    const stop = watchForExtension(w, found, 1000);
    emit({ source: "docket-extension", type: "READY", version: "1.1.0", caps: ["connect"] });
    expect(found).toHaveBeenCalledWith({ version: "1.1.0", canConnect: true });
    stop();
    expect(listeners.size).toBe(0);
  });

  it("also finds it by polling", async () => {
    vi.useFakeTimers();
    let installed = false;
    const { w } = fakeWindow((m, reply) => installed && m.type === "PING" && reply({ type: "PONG", id: m.id, version: "1.1.0", caps: ["connect"] }));
    const found = vi.fn();
    watchForExtension(w, found, 1000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(found).not.toHaveBeenCalled();
    installed = true;
    await vi.advanceTimersByTimeAsync(1000);
    expect(found).toHaveBeenCalledTimes(1);
  });
});

describe("connect through the extension", () => {
  it("passes progress through until done, and only for its own request", () => {
    let id = "";
    const { w, emit } = fakeWindow((m) => { if (m.type === "CONNECT_CANVAS") id = String(m.id); });
    const events: ConnectEvent[] = [];
    connectWithExtension(w, "westview.instructure.com", (e) => events.push(e));
    emit({ source: "docket-extension", type: "CONNECT_EVENT", id: "other", event: { stage: "allowed" } });
    emit({ source: "docket-extension", type: "CONNECT_EVENT", id, event: { stage: "opened" } });
    emit({ source: "docket-extension", type: "CONNECT_EVENT", id, event: { stage: "allowed" } });
    emit({ source: "docket-extension", type: "CONNECT_EVENT", id, event: { stage: "done", via: "token", data: { coursesFound: 6, assignmentsFound: 42 } } });
    emit({ source: "docket-extension", type: "CONNECT_EVENT", id, event: { stage: "error", reason: "closed" } });
    expect(events.map((e) => e.stage)).toEqual(["opened", "allowed", "done"]);
  });

  it("never puts the Canvas key in a page message: the page only sends the host", () => {
    const { w, posted } = fakeWindow();
    connectWithExtension(w, "westview.instructure.com", () => {});
    expect(posted).toHaveLength(1);
    expect(Object.keys(posted[0]).sort()).toEqual(["host", "id", "source", "type"]);
  });

  it("cancels and tells the extension", () => {
    const { w, posted } = fakeWindow();
    const cancel = connectWithExtension(w, "westview.instructure.com", () => {});
    cancel();
    expect(posted.at(-1)).toMatchObject({ type: "CONNECT_CANCEL" });
  });

  it("gives up after the timeout with a friendly error", async () => {
    vi.useFakeTimers();
    const { w } = fakeWindow();
    const events: ConnectEvent[] = [];
    connectWithExtension(w, "westview.instructure.com", (e) => events.push(e), { timeoutMs: 500 });
    await vi.advanceTimersByTimeAsync(600);
    expect(events).toEqual([{ stage: "error", reason: "timeout", message: "Canvas took too long to answer." }]);
  });
});

describe("picking the path", () => {
  const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  it("uses the extension on desktop Chromium, an access key elsewhere", () => {
    expect(connectPathFor(CHROME)).toBe("extension");
    expect(connectPathFor("Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")).toBe("extension");
    expect(connectPathFor("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15")).toBe("manual");
    expect(connectPathFor("Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0")).toBe("manual");
    expect(connectPathFor("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36")).toBe("manual");
    expect(connectPathFor("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1")).toBe("manual");
  });
  it("only offers the extension for instructure.com schools", () => {
    expect(isInstructureHost("westview.instructure.com")).toBe(true);
    expect(isInstructureHost("canvas.school.edu")).toBe(false);
    expect(isInstructureHost("evil.com/.instructure.com")).toBe(false);
    expect(tokenSettingsUrl("westview.instructure.com")).toBe("https://westview.instructure.com/profile/settings");
  });
  it("has kind words for every failure", () => {
    for (const reason of ["declined", "closed", "docket-login", "network", "timeout", "unsupported-host", "connect", "session-sync", "origin", "extension"] as const) {
      const t = connectErrorText({ reason, message: "x" });
      expect(t.title.length).toBeGreaterThan(3);
      expect(t.body.length).toBeGreaterThan(0);
    }
  });
});

/* The extension's own code, run against fakes of Canvas, Chrome and Docket. */

type Fn = (...a: unknown[]) => unknown;
interface ChromeFake { listeners: { message?: Fn; removed?: Fn; installed?: Fn }; sent: unknown[]; removedTabs: number[]; session: Record<string, unknown>; local: Record<string, unknown> }

describe("making the Canvas key (canvas-token.js)", () => {
  let T: { createDocketToken: (o: { fetch: Fn; csrf?: string; now?: number }) => Promise<Record<string, unknown>>; csrfFrom: (c: string) => string };
  beforeAll(async () => {
    // @ts-expect-error -- a plain extension script with no exports
    await import("../../extension/canvas-token.js");
    T = (globalThis as unknown as { DocketCanvasToken: typeof T }).DocketCanvasToken;
  });
  const TOKEN = "12345~" + "a".repeat(64);
  const res = (status: number, body: unknown = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

  it("reads the CSRF token from Canvas's cookie", () => {
    expect(T.csrfFrom("a=1; _csrf_token=abc%2Bdef%3D%3D; b=2")).toBe("abc+def==");
    expect(T.csrfFrom("a=1")).toBe("");
  });

  it("makes a key named Docket with the CSRF header", async () => {
    const f = vi.fn(async () => res(200, { token: TOKEN }));
    const out = await T.createDocketToken({ fetch: f, csrf: "c", now: Date.UTC(2026, 11, 8, 12) });
    expect(out).toMatchObject({ ok: true, token: TOKEN });
    const [url, init] = f.mock.calls[0] as unknown as [string, { headers: Record<string, string>; body: string }];
    expect(url).toBe("/api/v1/users/self/tokens");
    expect(init.headers["X-CSRF-Token"]).toBe("c");
    expect(JSON.parse(init.body).token.purpose).toBe("Docket");
  });

  it("tries a shorter expiry when the school caps it", async () => {
    const f = vi.fn().mockResolvedValueOnce(res(422)).mockResolvedValueOnce(res(200, { visible_token: TOKEN }));
    const out = await T.createDocketToken({ fetch: f, csrf: "c" });
    expect(out).toMatchObject({ ok: true, token: TOKEN });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("reports a school that blocks student keys, so the session sync can take over", async () => {
    const f = vi.fn(async () => res(403));
    expect(await T.createDocketToken({ fetch: f })).toEqual({ ok: false, blocked: true, reason: "403" });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("does not call a network failure 'blocked'", async () => {
    const f = vi.fn(async () => { throw new Error("offline"); });
    expect(await T.createDocketToken({ fetch: f })).toEqual({ ok: false, blocked: false, reason: "network" });
  });
});

describe("token hand-off (background.js)", () => {
  const chromeFake: ChromeFake = { listeners: {}, sent: [], removedTabs: [], session: {}, local: {} };
  const docketFetch = vi.fn();
  let nextTab = 100;

  beforeAll(async () => {
    const store = (bag: Record<string, unknown>) => ({
      get: async (keys: string | string[]) => Object.fromEntries((Array.isArray(keys) ? keys : [keys]).map((k) => [k, bag[k]])),
      set: async (o: Record<string, unknown>) => { Object.assign(bag, JSON.parse(JSON.stringify(o))); },
    });
    (globalThis as unknown as { chrome: unknown }).chrome = {
      storage: { local: store(chromeFake.local), session: store(chromeFake.session) },
      runtime: { getURL: (path: string) => `chrome-extension://docket/${path}`, onMessage: { addListener: (fn: Fn) => { chromeFake.listeners.message = fn; } }, onInstalled: { addListener: (fn: Fn) => { chromeFake.listeners.installed = fn; } } },
      tabs: {
        create: async () => ({ id: nextTab++ }),
        remove: async (id: number) => { chromeFake.removedTabs.push(id); },
        update: async () => ({}),
        query: async () => [],
        sendMessage: async (_id: number, msg: unknown) => { chromeFake.sent.push(msg); },
        onRemoved: { addListener: (fn: Fn) => { chromeFake.listeners.removed = fn; } },
      },
      alarms: { create: () => {}, onAlarm: { addListener: () => {} } },
      scripting: { executeScript: async () => {} },
    };
    globalThis.fetch = docketFetch as unknown as typeof fetch;
    // @ts-expect-error -- a plain extension script with no exports
    await import("../../extension/background.js");
  });

  const ask = (msg: Record<string, unknown>, sender: Record<string, unknown>) => new Promise<unknown>((resolve) => { chromeFake.listeners.message!(msg, sender, resolve); });
  const docket = { origin: "https://docketplanner.me", tab: { id: 7 }, url: "https://docketplanner.me/onboarding" };

  it("refuses to start from a page that isn't Docket", async () => {
    expect(await ask({ type: "CONNECT_START", id: "x", host: "westview.instructure.com" }, { origin: "https://evil.example", tab: { id: 9 } })).toMatchObject({ stage: "error", reason: "origin" });
  });

  it("refuses non-Canvas hosts", async () => {
    expect(await ask({ type: "CONNECT_START", id: "x", host: "evil.example" }, docket)).toMatchObject({ stage: "error", reason: "unsupported-host" });
  });

  it("opens Canvas, takes the key from that tab only, posts it to Docket and closes the tab", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    expect(await ask({ type: "CONNECT_START", id: "req1", host: "westview.instructure.com" }, docket)).toEqual({ stage: "opened" });
    const canvasTab = { tab: { id: nextTab - 1 }, url: "https://westview.instructure.com/" };
    const pending = (await ask({ type: "CONNECT_PENDING" }, canvasTab)) as { nonce: string };
    expect(pending.nonce).toBeTruthy();
    // Another tab can't claim it.
    expect(await ask({ type: "CONNECT_PENDING" }, { tab: { id: 55 }, url: "https://westview.instructure.com/" })).toBeNull();
    expect(await ask({ type: "CONNECT_TOKEN", nonce: pending.nonce, token: "t" }, { tab: { id: 55 } })).toMatchObject({ ok: false });

    docketFetch.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ canvasName: "Maya", sync: { assignmentsFound: 42 } }) });
    expect(await ask({ type: "CONNECT_TOKEN", nonce: pending.nonce, token: "12345~abc", expires: "2027-04-07" }, canvasTab)).toEqual({ ok: true });
    const [url, init] = docketFetch.mock.calls.find(([u]) => String(u).includes("/api/canvas/connect")) as [string, { body: string; credentials: string }];
    expect(url).toBe("https://docketplanner.me/api/canvas/connect");
    expect(init.credentials).toBe("include");
    expect(JSON.parse(init.body)).toEqual({ baseUrl: "westview.instructure.com", token: "12345~abc", background: true, expiresOn: "2027-04-07" });
    expect(chromeFake.sent.at(-1)).toMatchObject({ type: "CONNECT_EVENT", id: "req1", event: { stage: "done", via: "token" } });
    await vi.advanceTimersByTimeAsync(1000);
    expect(chromeFake.removedTabs).toContain(canvasTab.tab.id);
    // Used once: the same nonce doesn't work again.
    expect(await ask({ type: "CONNECT_PENDING" }, canvasTab)).toBeNull();
    vi.useRealTimers();
  });

  it("says to log into Docket when Docket's session is missing", async () => {
    await ask({ type: "CONNECT_START", id: "req2", host: "westview.instructure.com" }, docket);
    const canvasTab = { tab: { id: nextTab - 1 }, url: "https://westview.instructure.com/" };
    const { nonce } = (await ask({ type: "CONNECT_PENDING" }, canvasTab)) as { nonce: string };
    docketFetch.mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({}) });
    expect(await ask({ type: "CONNECT_TOKEN", nonce, token: "12345~abc" }, canvasTab)).toMatchObject({ ok: false });
    expect(chromeFake.sent.at(-1)).toMatchObject({ id: "req2", event: { stage: "error", reason: "docket-login" } });
  });

  it("falls back to the session sync when the school blocks keys", async () => {
    await ask({ type: "CONNECT_START", id: "req3", host: "westview.instructure.com" }, docket);
    const canvasTab = { tab: { id: nextTab - 1 }, url: "https://westview.instructure.com/" };
    const { nonce } = (await ask({ type: "CONNECT_PENDING" }, canvasTab)) as { nonce: string };
    docketFetch.mockReset();
    docketFetch.mockImplementation(async (url: string) => {
      if (url.includes("/api/extension/sync")) return { ok: true, status: 200, json: async () => ({ coursesFound: 5, assignmentsFound: 30 }) };
      // Canvas API pages: one course, nothing else.
      if (url.includes("/courses?") || url.includes("/courses/")) return { ok: true, status: 200, headers: new Headers(), json: async () => (url.includes("/courses?") ? [{ id: 1 }] : []) };
      return { ok: true, status: 200, headers: new Headers(), json: async () => [] };
    });
    expect(await ask({ type: "CONNECT_BLOCKED", nonce, reason: "403" }, canvasTab)).toEqual({ ok: true });
    expect(chromeFake.local.canvasBaseUrl).toBe("https://westview.instructure.com");
    expect(docketFetch.mock.calls.some(([u]) => String(u) === "https://docketplanner.me/api/extension/sync")).toBe(true);
    // Classes go first, on their own, and Docket hears "done" right then;
    // the full sync carries on after.
    const first = docketFetch.mock.calls.find(([u]) => String(u).endsWith("/api/extension/sync")) as [string, { headers: Record<string, string>; body: string }];
    expect(first[1].headers["X-Docket-Partial"]).toBe("1");
    expect(JSON.parse(first[1].body)).toMatchObject({ courses: [{ id: 1 }], assignmentsByCourse: {} });
    expect(chromeFake.sent.at(-1)).toMatchObject({ id: "req3", event: { stage: "done", via: "session" } });
  });

  it("starts on Docket's log-in page when the student is logged out of Canvas", async () => {
    const tabs = (globalThis as unknown as { chrome: { tabs: { create: (o: { url: string }) => Promise<{ id: number }> } } }).chrome.tabs;
    const real = tabs.create;
    const urls: string[] = [];
    tabs.create = async (o) => { urls.push(o.url); return real(o); };
    docketFetch.mockReset();
    docketFetch.mockImplementation(async (url: string) => (url.includes("/api/v1/users/self") ? { ok: false, status: 401 } : { ok: true, status: 200, json: async () => ({}) }));
    expect(await ask({ type: "CONNECT_START", id: "reqL", host: "nuevaschool.instructure.com" }, docket)).toEqual({ stage: "signin" });
    expect(urls.at(-1)).toBe("chrome-extension://docket/login.html?host=nuevaschool.instructure.com");
    // Signed in: straight to Canvas, where the Allow card asks.
    docketFetch.mockImplementation(async () => ({ ok: true, status: 200, json: async () => ({ id: 1 }) }));
    expect(await ask({ type: "CONNECT_START", id: "reqM", host: "nuevaschool.instructure.com" }, docket)).toEqual({ stage: "opened" });
    expect(urls.at(-1)).toBe("https://nuevaschool.instructure.com/");
    tabs.create = real;
    docketFetch.mockReset();
  });

  it("tells Docket when the student says Not now or closes the tab", async () => {
    await ask({ type: "CONNECT_START", id: "req4", host: "westview.instructure.com" }, docket);
    let canvasTab = { tab: { id: nextTab - 1 }, url: "https://westview.instructure.com/" };
    const { nonce } = (await ask({ type: "CONNECT_PENDING" }, canvasTab)) as { nonce: string };
    await ask({ type: "CONNECT_DECLINED", nonce }, canvasTab);
    expect(chromeFake.sent.at(-1)).toMatchObject({ id: "req4", event: { stage: "error", reason: "declined" } });

    await ask({ type: "CONNECT_START", id: "req5", host: "westview.instructure.com" }, docket);
    canvasTab = { tab: { id: nextTab - 1 }, url: "https://westview.instructure.com/" };
    await chromeFake.listeners.removed!(canvasTab.tab.id);
    expect(chromeFake.sent.at(-1)).toMatchObject({ id: "req5", event: { stage: "error", reason: "closed" } });
  });
});
