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
  if (!device.chromium || !extensionHost || schoolBlocks) return next;
  // An old extension can't do one-click: the next way works today.
  if (extension === "old") return next;
  if (extension === "found") return "extension";
  // A Chromebook without the extension is almost always a managed one that
  // can't add it: lead with the way that works there.
  if (extension === "missing" && device.chromebook) return next;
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
export function giveUpAfter(ms: number, onGiveUp: () => void, timers: { set: typeof setTimeout; clear: typeof clearTimeout } = { set: setTimeout, clear: clearTimeout }) {
  let t: ReturnType<typeof setTimeout> | null = null;
  return {
    start() { if (t === null) t = timers.set(() => { t = null; onGiveUp(); }, ms); },
    stop() { if (t !== null) { timers.clear(t); t = null; } },
    get running() { return t !== null; },
  };
}

export type BookmarkResult =
  | { kind: "token"; token: string; expires: string | null }
  | { kind: "error"; reason: string }
  | { kind: "connected" };

/**
 * A message from the bookmark running on Canvas, accepted only from the
 * school's own Canvas tab and only for the school chosen here, so a page
 * the Canvas tab later wanders to can't connect a lookalike.
 */
export function readBookmarkMessage(event: { origin: string; data: unknown }, host: string): BookmarkResult | null {
  if (!isCanvasTokenMessage(event.data)) return null;
  if (event.origin !== `https://${host}` || event.data.host !== host) return null;
  if (event.data.token && TOKEN_RE.test(event.data.token)) {
    const expires = typeof event.data.expires === "string" && /^\d{4}-\d{2}-\d{2}$/.test(event.data.expires) ? event.data.expires : null;
    return { kind: "token", token: event.data.token, expires };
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
