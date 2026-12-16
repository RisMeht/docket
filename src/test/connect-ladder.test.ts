import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { BOOKMARK_ACK, BOOKMARK_WAIT_MS, EXTENSION_BRIDGE_MS, bookmarkStyle, deviceFrom, firstWay, giveUpAfter, nextWay, readBookmarkMessage, wayNumber } from "@/lib/canvas/connect-ladder";
import { bookmarkletHref, bookmarkletScript, BOOKMARK_MESSAGE } from "@/lib/canvas/bookmarklet";
import { openHandoff, readHandoffForm, sealHandoff } from "@/lib/canvas/bookmark-handoff";

const UA = {
  chromeMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  edgeWin: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  chromebook: "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  safariMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  firefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  // iPadOS asks for desktop sites and says it's a Mac.
  ipad: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  androidPhone: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
};
const TOKEN = "1234~" + "A".repeat(64);

describe("which way first", () => {
  it("knows the devices", () => {
    expect(deviceFrom(UA.chromeMac)).toMatchObject({ chromium: true, phone: false, tablet: false });
    expect(deviceFrom(UA.edgeWin).chromium).toBe(true);
    expect(deviceFrom(UA.chromebook)).toMatchObject({ chromium: true, chromebook: true });
    expect(deviceFrom(UA.safariMac)).toMatchObject({ chromium: false, safari: true });
    expect(deviceFrom(UA.firefox).chromium).toBe(false);
    expect(deviceFrom(UA.iphone)).toMatchObject({ phone: true, chromium: false });
    expect(deviceFrom(UA.androidPhone)).toMatchObject({ phone: true, chromium: false });
    expect(deviceFrom(UA.ipad, 5)).toMatchObject({ tablet: true, phone: false, chromium: false, safari: false });
  });

  it("drags on desktops, copies on an iPad, skips the bookmark on a phone", () => {
    expect(bookmarkStyle(deviceFrom(UA.safariMac))).toBe("drag");
    expect(bookmarkStyle(deviceFrom(UA.ipad, 5))).toBe("copy");
    expect(bookmarkStyle(deviceFrom(UA.iphone))).toBe("none");
  });

  it("leads with the extension only where it can work", () => {
    const chrome = deviceFrom(UA.chromeMac);
    expect(firstWay({ device: chrome, extensionHost: true, extension: "found" })).toBe("extension");
    expect(firstWay({ device: chrome, extensionHost: true, extension: "missing" })).toBe("extension");
    expect(firstWay({ device: chrome, extensionHost: false, extension: "unknown" })).toBe("bookmark");
    expect(firstWay({ device: chrome, extensionHost: true, extension: "missing", schoolBlocks: true })).toBe("bookmark");
    expect(firstWay({ device: chrome, extensionHost: true, extension: "old" })).toBe("bookmark");
    expect(firstWay({ device: deviceFrom(UA.safariMac), extensionHost: true, extension: "unknown" })).toBe("bookmark");
    expect(firstWay({ device: deviceFrom(UA.firefox), extensionHost: true, extension: "unknown" })).toBe("bookmark");
    expect(firstWay({ device: deviceFrom(UA.ipad, 5), extensionHost: true, extension: "unknown" })).toBe("bookmark");
    expect(firstWay({ device: deviceFrom(UA.iphone), extensionHost: true, extension: "unknown" })).toBe("manual");
  });

  it("sends school Chromebooks to the access key unless the extension is there", () => {
    const cb = deviceFrom(UA.chromebook);
    expect(firstWay({ device: cb, extensionHost: true, extension: "missing" })).toBe("manual");
    expect(firstWay({ device: cb, extensionHost: true, extension: "unknown", schoolBlocks: true })).toBe("manual");
    expect(firstWay({ device: cb, extensionHost: false, extension: "unknown" })).toBe("manual");
    expect(firstWay({ device: cb, extensionHost: true, extension: "found" })).toBe("extension");
  });

  it("calls the browser's own timers the way browsers allow", () => {
    // Chrome throws "Illegal invocation" when setTimeout runs with `this`
    // set to anything but the window.
    const real = globalThis.setTimeout;
    const strict = function (this: unknown, fn: () => void, ms?: number) {
      if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation");
      return real(fn, ms);
    };
    globalThis.setTimeout = strict as unknown as typeof setTimeout;
    try {
      const wait = giveUpAfter(10, () => {});
      expect(() => wait.start()).not.toThrow();
      wait.stop();
    } finally {
      globalThis.setTimeout = real;
    }
  });

  it("steps down the ladder and counts the ways", () => {
    const chrome = deviceFrom(UA.chromeMac);
    expect(nextWay("extension", chrome)).toBe("bookmark");
    expect(nextWay("bookmark", chrome)).toBe("manual");
    expect(nextWay("manual", chrome)).toBe(null);
    expect(nextWay("extension", deviceFrom(UA.iphone))).toBe("manual");
    expect(wayNumber("bookmark", chrome, true)).toEqual({ n: 2, of: 3 });
    expect(wayNumber("manual", chrome, true)).toEqual({ n: 3, of: 3 });
    expect(wayNumber("bookmark", deviceFrom(UA.safariMac), false)).toEqual({ n: 1, of: 2 });
  });
});

describe("auto-switch timing", () => {
  afterEach(() => { vi.useRealTimers(); });

  it("uses a ~6 s bridge timeout and a ~60 s bookmark wait", () => {
    expect(EXTENSION_BRIDGE_MS).toBe(6000);
    expect(BOOKMARK_WAIT_MS).toBe(60_000);
  });

  it("gives up exactly once, at the deadline, and not before", () => {
    vi.useFakeTimers();
    const onGiveUp = vi.fn();
    const wait = giveUpAfter(BOOKMARK_WAIT_MS, onGiveUp);
    wait.start();
    vi.advanceTimersByTime(BOOKMARK_WAIT_MS - 1);
    expect(onGiveUp).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(BOOKMARK_WAIT_MS * 2);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
  });

  it("doesn't restart when armed again, and stops cleanly", () => {
    vi.useFakeTimers();
    const onGiveUp = vi.fn();
    const wait = giveUpAfter(EXTENSION_BRIDGE_MS, onGiveUp);
    wait.start();
    vi.advanceTimersByTime(4000);
    wait.start(); // leaving the tab again doesn't buy more time
    vi.advanceTimersByTime(2000);
    expect(onGiveUp).toHaveBeenCalledTimes(1);

    const other = vi.fn();
    const w2 = giveUpAfter(EXTENSION_BRIDGE_MS, other);
    w2.start();
    vi.advanceTimersByTime(3000);
    w2.stop(); // the extension showed up
    vi.advanceTimersByTime(10_000);
    expect(other).not.toHaveBeenCalled();
    expect(w2.running).toBe(false);
  });
});

describe("bookmark messages", () => {
  const host = "nueva.instructure.com";
  const msg = (data: object) => ({ source: BOOKMARK_MESSAGE, host, ...data });

  it("accepts a key only from the school's own Canvas origin", () => {
    expect(readBookmarkMessage({ origin: `https://${host}`, data: msg({ token: TOKEN, expires: "2027-04-08" }) }, host)).toEqual({ kind: "token", token: TOKEN, expires: "2027-04-08", host });
    expect(readBookmarkMessage({ origin: "https://evil.example", data: msg({ token: TOKEN }) }, host)).toBeNull();
    expect(readBookmarkMessage({ origin: `http://${host}`, data: msg({ token: TOKEN }) }, host)).toBeNull();
    expect(readBookmarkMessage({ origin: `https://${host}.evil.example`, data: msg({ token: TOKEN }) }, host)).toBeNull();
    expect(readBookmarkMessage({ origin: `https://${host}`, data: { ...msg({ token: TOKEN }), host: "other.instructure.com" } }, host)).toBeNull();
    expect(readBookmarkMessage({ origin: `https://${host}`, data: { source: "something-else", token: TOKEN } }, host)).toBeNull();
  });

  it("hears the bookmark start before it asks anything", () => {
    expect(readBookmarkMessage({ origin: `https://${host}`, data: msg({ stage: "ran" }) }, host)).toEqual({ kind: "ran" });
    expect(readBookmarkMessage({ origin: "https://evil.example", data: { ...msg({ stage: "ran" }), host: "evil.example" } }, host)).toBeNull();
  });

  it("follows a school's own Canvas address to its instructure.com Canvas", () => {
    const real = "providencepsd.instructure.com";
    const data = { ...msg({ token: TOKEN }), host: real };
    expect(readBookmarkMessage({ origin: `https://${real}`, data }, "canvas.ppsd.org")).toEqual({ kind: "token", token: TOKEN, expires: null, host: real });
    // An instructure.com school never takes a key from another school.
    expect(readBookmarkMessage({ origin: `https://${real}`, data }, "nueva.instructure.com")).toBeNull();
  });

  it("turns anything that isn't a real key into an error", () => {
    expect(readBookmarkMessage({ origin: `https://${host}`, data: msg({ token: "nope" }) }, host)).toMatchObject({ kind: "error" });
    expect(readBookmarkMessage({ origin: `https://${host}`, data: msg({ error: "blocked-401" }) }, host)).toEqual({ kind: "error", reason: "blocked-401" });
  });
});

describe("the bookmark's hand-off form", () => {
  beforeAll(() => { process.env.CANVAS_TOKEN_ENCRYPTION_KEY ??= randomBytes(32).toString("base64"); });
  const form = (o: Record<string, string>) => new Map(Object.entries(o));

  it("is accepted only from that school's Canvas origin", () => {
    const f = form({ token: TOKEN, host: "nueva.instructure.com", expires: "2027-01-01" });
    expect(readHandoffForm(f, "https://nueva.instructure.com")).toEqual({ token: TOKEN, host: "nueva.instructure.com", expires: "2027-01-01" });
    expect(readHandoffForm(f, "https://evil.example")).toBeNull();
    expect(readHandoffForm(f, null)).toBeNull();
    expect(readHandoffForm(form({ token: "short", host: "nueva.instructure.com" }), "https://nueva.instructure.com")).toBeNull();
  });

  it("seals the key and lets it be claimed for five minutes only", () => {
    const now = Date.now();
    const sealed = sealHandoff({ token: TOKEN, host: "nueva.instructure.com", expires: null }, now);
    expect(sealed).not.toContain(TOKEN);
    expect(openHandoff(sealed, now + 60_000)?.token).toBe(TOKEN);
    expect(openHandoff(sealed, now + 6 * 60_000)).toBeNull();
    expect(openHandoff(sealed.slice(0, -4) + "AAAA", now)).toBeNull();
    expect(openHandoff(undefined)).toBeNull();
  });
});

/**
 * Runs the real bookmark script against a tiny fake Canvas page and records
 * everywhere the key goes: it must only ever travel by postMessage to
 * Docket's exact origin or in a POSTed form body, never in a URL.
 */
async function runBookmark({ opener, ack = true, selfStatus = 200, tokenStatus = 200 }: { opener: boolean; ack?: boolean; selfStatus?: number; tokenStatus?: number }) {
  const D = "https://test.docketplanner.me";
  const urls: string[] = [];
  const posted: { data: Record<string, string>; origin: string }[] = [];
  const forms: { method: string; action: string; fields: Record<string, string>; submitted: boolean }[] = [];
  const listeners: ((e: { origin: string; data: unknown }) => void)[] = [];

  const make = (tag = "div"): Record<string, unknown> => {
    const e: Record<string, unknown> & { children: Record<string, unknown>[] } = {
      tag, style: {}, children: [], className: "", textContent: "", id: "",
      appendChild(c: Record<string, unknown>) { e.children.push(c); return c; },
      remove() {}, focus() {},
      get firstChild() { return e.children[0]; },
      // Buttons click themselves: Allow, then OK.
      set onclick(fn: () => void) { setTimeout(fn, 0); },
    };
    if (tag === "form") {
      const f = { method: "", action: "", fields: {} as Record<string, string>, submitted: false };
      forms.push(f);
      Object.defineProperty(e, "method", { set: (v: string) => { f.method = v; } });
      Object.defineProperty(e, "action", { set: (v: string) => { f.action = v; urls.push(v); } });
      e.appendChild = (c: Record<string, unknown>) => { f.fields[c.name as string] = c.value as string; return c; };
      e.submit = () => { f.submitted = true; };
    }
    return e;
  };
  const byId = new Map<string, Record<string, unknown>>();
  const root = { set innerHTML(_v: string) {}, querySelector: (s: string) => { if (!byId.has(s)) byId.set(s, make()); return byId.get(s); } };
  const wrap = { ...make(), attachShadow: () => root };
  const document = {
    cookie: "_csrf_token=abc%3D",
    body: make(), documentElement: make(),
    createElement: (t: string) => (t === "div" && !byId.has("wrap") ? (byId.set("wrap", wrap), wrap) : make(t)),
  };
  const location = { host: "nueva.instructure.com" };
  Object.defineProperty(location, "href", { set: (v: string) => { urls.push(v); } });
  const window: Record<string, unknown> = {
    opener: opener ? { postMessage: (data: Record<string, string>, origin: string) => {
      posted.push({ data: { ...data }, origin });
      if (ack && data.token) setTimeout(() => listeners.forEach((l) => l({ origin: D, data: { source: BOOKMARK_ACK } })), 5);
    } } : null,
    addEventListener: (_t: string, l: (e: { origin: string; data: unknown }) => void) => { listeners.push(l); },
    removeEventListener: () => {},
    close: () => {},
  };
  const fetch = async (url: string) => {
    urls.push(url);
    if (url === "/api/v1/users/self") return { ok: selfStatus === 200, status: selfStatus };
    return { ok: tokenStatus === 200, status: tokenStatus, json: async () => ({ visible_token: TOKEN }) };
  };
  const code = bookmarkletScript(D);
  const run = new Function("window", "document", "location", "fetch", `return ${code.replace(/;$/, "")}`);
  await run(window, document, location, fetch);
  return { urls, posted, forms, D };
}

describe("Connect Docket bookmark hands the key over safely", () => {
  it("posts it to the exact Docket origin when Docket opened Canvas", async () => {
    const r = await runBookmark({ opener: true });
    expect(r.posted).toHaveLength(2);
    // First it says it's running (Docket stops waiting for "nothing").
    expect(r.posted[0]).toMatchObject({ origin: r.D, data: { stage: "ran" } });
    expect(r.posted[1].origin).toBe(r.D);
    expect(r.posted[1].data.token).toBe(TOKEN);
    expect(r.forms).toHaveLength(0);
    for (const u of r.urls) expect(u).not.toContain(TOKEN);
  });

  it("falls back to a POSTed form, not a URL, when nothing answers", async () => {
    const r = await runBookmark({ opener: false });
    expect(r.posted).toHaveLength(0);
    expect(r.forms).toHaveLength(1);
    expect(r.forms[0]).toMatchObject({ method: "POST", action: `${r.D}/api/canvas/bookmark`, submitted: true });
    expect(r.forms[0].fields.token).toBe(TOKEN);
    for (const u of r.urls) expect(u).not.toContain(TOKEN);
  });

  it("falls back to the form when the opener never acks", async () => {
    const r = await runBookmark({ opener: true, ack: false });
    expect(r.posted[1].origin).toBe(r.D);
    expect(r.forms[0]?.submitted).toBe(true);
  }, 5000);

  it("asks a logged-out student to log in, and makes no key", async () => {
    const r = await runBookmark({ opener: true, selfStatus: 401 });
    expect(r.urls).not.toContain("/api/v1/users/self/tokens");
    expect(r.posted[1].data).toMatchObject({ error: "signin" });
  });

  it("reports a blocked school as an error with no key", async () => {
    const r = await runBookmark({ opener: true, tokenStatus: 401 });
    expect(r.posted[1].data).toMatchObject({ error: "blocked-401" });
    expect(r.forms).toHaveLength(0);
  });

  it("never builds a link or script URL that could carry a key", () => {
    const code = decodeURIComponent(bookmarkletHref("https://test.docketplanner.me").slice("javascript:".length));
    expect(code).not.toMatch(/location\.href\s*=/);
    expect(code).not.toMatch(/canvas-connect#/);
    expect(code).not.toMatch(/[?&]token=/);
    expect(() => new Function(code)).not.toThrow();
  });
});
