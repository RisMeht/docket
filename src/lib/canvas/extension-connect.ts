/*
 * One-click Canvas connect through the Docket extension (extension/
 * docket-bridge.js, background.js, content.js). The page never sees the
 * Canvas key: the extension makes it on Canvas and posts it to
 * /api/canvas/connect itself. This file only asks the extension to start
 * and listens for progress. Everything takes a window-like object so tests
 * can drive it without a browser.
 */

export interface BridgeWindow {
  addEventListener(type: "message", fn: (e: MessageEvent) => void): void;
  removeEventListener(type: "message", fn: (e: MessageEvent) => void): void;
  postMessage(message: unknown, targetOrigin: string): void;
  location: { origin: string };
}

export interface ExtensionInfo { version: string; canConnect: boolean }

export type ConnectEvent =
  | { stage: "opened" }
  | { stage: "signin" }
  | { stage: "ask" }
  | { stage: "allowed" }
  | { stage: "done"; via: "token" | "session"; data?: { coursesFound?: number; assignmentsFound?: number } }
  | { stage: "error"; reason: ConnectErrorReason; message?: string };

export type ConnectErrorReason = "declined" | "closed" | "docket-login" | "network" | "connect" | "session-sync" | "unsupported-host" | "origin" | "extension" | "timeout";

const fromExtension = (w: BridgeWindow, e: MessageEvent) =>
  e.source === (w as unknown) && !!e.data && typeof e.data === "object" && (e.data as { source?: unknown }).source === "docket-extension";

const newId = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Is the extension here, and new enough to connect? null if not installed. */
export function pingExtension(w: BridgeWindow, timeoutMs = 700): Promise<ExtensionInfo | null> {
  return new Promise((resolve) => {
    const id = newId();
    const done = (v: ExtensionInfo | null) => { w.removeEventListener("message", on); clearTimeout(timer); resolve(v); };
    const on = (e: MessageEvent) => {
      if (!fromExtension(w, e)) return;
      const d = e.data as { type?: string; id?: string; version?: string; caps?: string[] };
      // READY: the extension was just installed and announced itself.
      if ((d.type === "PONG" && d.id === id) || d.type === "READY") done(infoFrom(d));
    };
    const timer = setTimeout(() => done(null), timeoutMs);
    w.addEventListener("message", on);
    w.postMessage({ source: "docket-app", type: "PING", id }, w.location.origin);
  });
}

export function infoFrom(d: { version?: string; caps?: string[] }): ExtensionInfo {
  return { version: d.version ?? "1.0", canConnect: Array.isArray(d.caps) && d.caps.includes("connect") };
}

/** Calls back the moment the extension shows up (it announces READY when
 * its bridge is added to this tab after install), and also re-checks every
 * `everyMs` and when the tab comes back into view. Returns a stop function. */
export function watchForExtension(w: BridgeWindow & { document?: { addEventListener: Document["addEventListener"]; removeEventListener: Document["removeEventListener"]; visibilityState?: string } }, onFound: (info: ExtensionInfo) => void, everyMs = 1500): () => void {
  let stopped = false;
  const found = (info: ExtensionInfo) => { if (stopped) return; stop(); onFound(info); };
  const onMsg = (e: MessageEvent) => {
    if (fromExtension(w, e) && (e.data as { type?: string }).type === "READY") found(infoFrom(e.data));
  };
  const check = () => { if (!stopped) void pingExtension(w, 600).then((i) => { if (i) found(i); }); };
  const onVis = () => { if (w.document?.visibilityState !== "hidden") check(); };
  w.addEventListener("message", onMsg);
  w.document?.addEventListener("visibilitychange", onVis);
  const timer = setInterval(check, everyMs);
  function stop() {
    stopped = true;
    clearInterval(timer);
    w.removeEventListener("message", onMsg);
    w.document?.removeEventListener("visibilitychange", onVis);
  }
  return stop;
}

/** Starts "Connect Canvas" for `host` (e.g. westview.instructure.com). Events
 * arrive until "done" or "error". Returns a cancel function.
 *
 * `renew`: the student already connected this school and only needs a fresh
 * key. Extension 1.2+ then makes it in a background Canvas tab with no card
 * to click (only for a school they allowed before); older ones show the
 * usual Allow card, so passing it is always safe. */
export function connectWithExtension(w: BridgeWindow, host: string, onEvent: (e: ConnectEvent) => void, { timeoutMs = 10 * 60_000, ackMs = 6000, renew = false } = {}): () => void {
  const id = newId();
  let over = false;
  const end = () => { over = true; w.removeEventListener("message", on); clearTimeout(timer); clearTimeout(ack); };
  const on = (e: MessageEvent) => {
    if (over || !fromExtension(w, e)) return;
    const d = e.data as { type?: string; id?: string; event?: ConnectEvent };
    if (d.type !== "CONNECT_EVENT" || d.id !== id || !d.event) return;
    clearTimeout(ack);
    if (d.event.stage === "done" || d.event.stage === "error") end();
    onEvent(d.event);
  };
  const timer = setTimeout(() => { if (over) return; end(); onEvent({ stage: "error", reason: "timeout", message: "Canvas took too long to answer." }); }, timeoutMs);
  // The extension answers "opened" right away. Silence means a bridge left
  // over from before an extension update: say so instead of waiting.
  const ack = setTimeout(() => { if (over) return; end(); onEvent({ stage: "error", reason: "extension", message: "The Docket extension didn't answer. Reload this page and try again." }); }, ackMs);
  w.addEventListener("message", on);
  w.postMessage({ source: "docket-app", type: "CONNECT_CANVAS", id, host, ...(renew ? { renew: true } : {}) }, w.location.origin);
  return () => {
    if (over) return;
    end();
    w.postMessage({ source: "docket-app", type: "CONNECT_CANCEL", id }, w.location.origin);
  };
}

/** Which connect path fits this browser. Extensions only exist on desktop
 * Chromium (Chrome, Edge, Brave, Arc, Chromebooks). */
export function connectPathFor(userAgent: string): "extension" | "manual" {
  const ua = userAgent;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return "manual";
  if (/Firefox\/|FxiOS/.test(ua)) return "manual";
  if (/Chrome\/|CrOS|Chromium\//.test(ua)) return "extension";
  return "manual";
}

export const isInstructureHost = (host: string) => /^[a-z0-9-]+(\.[a-z0-9-]+)*\.instructure\.com$/i.test(host);

/** Canvas's own page for making an access key by hand. */
export const tokenSettingsUrl = (host: string) => `https://${host}/profile/settings`;

/** Friendly words for each way connecting can fail. */
export function connectErrorText(e: { reason: ConnectErrorReason; message?: string }): { title: string; body: string } {
  switch (e.reason) {
    case "declined": return { title: "No problem", body: "You chose Not now in Canvas. Connect whenever you're ready." };
    case "closed": return { title: "The Canvas tab closed", body: "Docket didn't get to connect. Try again, and choose Allow on the Docket card in Canvas." };
    case "docket-login": return { title: "Log into Docket in this browser", body: "The extension uses your Docket sign-in here. Log in, then try again." };
    case "extension": return { title: "The extension didn't answer", body: e.message || "Reload this page and try again." };
    case "network": return { title: "Couldn't reach Docket", body: "Check your connection and try again." };
    case "timeout": return { title: "Still waiting on Canvas", body: "Docket didn't hear back. Open Canvas again, or use an access key instead." };
    case "unsupported-host": return { title: "Use an access key for this school", body: "The extension works with Canvas addresses ending in instructure.com. An access key works everywhere." };
    default: return { title: "Canvas didn't connect", body: e.message || "Something went wrong. Try again." };
  }
}
