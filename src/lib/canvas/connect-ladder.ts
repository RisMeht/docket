/**
 * The three ways to connect Canvas, tried in order so no student gets stuck:
 *
 *   1. Extension: the one-click Allow flow (desktop Chrome, Edge, Brave).
 *   2. Bookmark: the "Connect Docket" bookmarklet does the same on Canvas,
 *      for schools that block extensions.
 *   3. Access key: made by hand in Canvas settings and pasted here.
 *
 * (The Calendar Feed stays the hidden last resort: due dates only.)
 *
 * Everything here is plain logic so the rules are tested without a browser.
 */
import { BOOKMARK_MESSAGE, isCanvasTokenMessage } from "@/lib/canvas/bookmarklet";

export type Way = "extension" | "bookmark" | "manual";

/** How long the extension bridge gets to answer once the student is back
 * from the install step before Docket offers the next way. */
export const EXTENSION_BRIDGE_MS = 6000;
/** How long the bookmark screen waits for Canvas to answer, counted from the
 * moment the student heads to Canvas, before moving to the access key. */
export const BOOKMARK_WAIT_MS = 60_000;
/** The bookmark says "I'm running" the moment it starts on Canvas. With no
 * word this long after the student heads to Canvas, it isn't running at
 * all (school Chromebooks often block bookmarks), so the access key takes
 * over instead of a minute of waiting. */
export const BOOKMARK_RUN_MS = 20_000;

export interface Device {
  /** A phone: no extensions, no bookmarks bar. */
  phone: boolean;
  /** An iPad or other touch tablet: no extensions, bookmarks only by hand. */
  tablet: boolean;
  /** Desktop Chrome, Edge, Brave, Arc or a Chromebook. */
  chromium: boolean;
  /** A Chromebook: almost always school-managed, often with extensions off. */
  chromebook: boolean;
  /** Desktop Safari: no Docket extension, but bookmarks drag fine. */
  safari: boolean;
}

export function deviceFrom(userAgent: string, maxTouchPoints = 0): Device {
  const ua = userAgent;
  // iPadOS reports itself as a Mac; only its touch screen gives it away.
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
  const phone = !ipad && /iPhone|iPod|Android.*Mobile|Mobile.*Firefox|Windows Phone/i.test(ua);
  const tablet = ipad || (!phone && /Android|Tablet/i.test(ua));
  const mobile = phone || tablet;
  const chromebook = /CrOS/.test(ua);
  const chromium = !mobile && !/Firefox\/|FxiOS/.test(ua) && /Chrome\/|CrOS|Chromium\//.test(ua);
  const safari = !mobile && !chromium && /Safari\//.test(ua) && /Version\//.test(ua);
  return { phone, tablet, chromium, chromebook, safari };
}

/** How the bookmark can be added on this device: dragged to the bookmarks
 * bar, saved by hand from a copied link (iPad), or not at all (phone). */
export function bookmarkStyle(d: Device): "drag" | "copy" | "none" {
  if (d.phone) return "none";
  if (d.tablet) return "copy";
  return "drag";
}

export type ExtensionState = "unknown" | "missing" | "found" | "old";

/** The way to show first. */
export function firstWay({ device, extensionHost, extension, schoolBlocks }: {
  device: Device;
  /** The extension only connects Canvas addresses ending in instructure.com. */
  extensionHost: boolean;
  extension: ExtensionState;
  /** The student said "My school blocks extensions" (remembered). */
  schoolBlocks?: boolean;
}): Way {
  const style = bookmarkStyle(device);
  const next: Way = style === "none" ? "manual" : "bookmark";
  // A school Chromebook without the extension is managed: extensions and
  // bookmarks are usually both blocked there (Providence, Dec 2026), and
  // the access key always works. The bookmark stays one tap away.
  if (device.chromebook && extension !== "found") return "manual";
  if (!device.chromium || !extensionHost || schoolBlocks) return next;
  // An old extension can't do one-click: the next way works today.
  if (extension === "old") return next;
  if (extension === "found") return "extension";
  return "extension";
}

/** The way after this one, for "this didn't work". */
export function nextWay(way: Way, device: Device): Way | null {
  if (way === "extension") return bookmarkStyle(device) === "none" ? "manual" : "bookmark";
  if (way === "bookmark") return "manual";
  return null;
}

/** "Way 2 of 3" (the count drops ways this device can't use). */
export function wayNumber(way: Way, device: Device, extensionAvailable: boolean): { n: number; of: number } {
  const ways: Way[] = [];
  if (extensionAvailable) ways.push("extension");
  if (bookmarkStyle(device) !== "none") ways.push("bookmark");
  ways.push("manual");
  return { n: Math.max(1, ways.indexOf(way) + 1), of: ways.length };
}

/**
 * Waits for something to answer and gives up after `ms`. `start()` arms it
 * (calling again doesn't restart a running wait), `stop()` disarms it.
 */
// Wrapped, never passed bare: `{ set: setTimeout }.set(...)` calls the
// browser's setTimeout on a plain object, and Chrome throws "Illegal
// invocation". That crashed the bookmark step the moment a student opened
// Canvas, and Add to Chrome too (3.8.2 to 3.23.2).
const realTimers = { set: (fn: () => void, ms: number) => setTimeout(fn, ms), clear: (t: ReturnType<typeof setTimeout>) => clearTimeout(t) };

export function giveUpAfter(ms: number, onGiveUp: () => void, timers: { set: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>; clear: (t: ReturnType<typeof setTimeout>) => void } = realTimers) {
  let t: ReturnType<typeof setTimeout> | null = null;
  return {
    start() { if (t === null) t = timers.set(() => { t = null; onGiveUp(); }, ms); },
    stop() { if (t !== null) { timers.clear(t); t = null; } },
    get running() { return t !== null; },
  };
}

export type BookmarkResult =
  | { kind: "token"; token: string; expires: string | null; host: string }
  | { kind: "ran" }
  | { kind: "error"; reason: string }
  | { kind: "connected" };

/** A Canvas the bookmark may answer from: the school chosen here, or, when
 * that was a school's own address (canvas.school.edu), the instructure.com
 * Canvas it forwards to. */
function sameCanvas(from: string, chosen: string) {
  return from === chosen || (!chosen.endsWith(".instructure.com") && from.endsWith(".instructure.com"));
}

/**
 * A message from the bookmark running on Canvas, accepted only from the
 * school's own Canvas tab and only for the school chosen here, so a page
 * the Canvas tab later wanders to can't connect a lookalike.
 */
export function readBookmarkMessage(event: { origin: string; data: unknown }, host: string): BookmarkResult | null {
  if (!isCanvasTokenMessage(event.data)) return null;
  const from = typeof event.data.host === "string" ? event.data.host.toLowerCase() : "";
  if (!from || event.origin !== `https://${from}` || !sameCanvas(from, host.toLowerCase())) return null;
  if (event.data.stage === "ran") return { kind: "ran" };
  if (event.data.token && TOKEN_RE.test(event.data.token)) {
    const expires = typeof event.data.expires === "string" && /^\d{4}-\d{2}-\d{2}$/.test(event.data.expires) ? event.data.expires : null;
    return { kind: "token", token: event.data.token, expires, host: from };
  }
  return { kind: "error", reason: typeof event.data.error === "string" ? event.data.error.slice(0, 40) : "unknown" };
}

/** What Canvas personal access keys look like. */
export const TOKEN_RE = /^\d+~[A-Za-z0-9]{40,}$/;

/** The reply that tells the bookmark Docket got the key (else it falls back
 * to posting it to Docket in a form). */
export const BOOKMARK_ACK = `${BOOKMARK_MESSAGE}-ack`;

/** Tabs of this Docket tell each other a bookmark connect finished (the
 * Canvas tab lands on /canvas-connect when it had no Docket opener). */
export const CONNECT_CHANNEL = "docket-canvas-connect";
