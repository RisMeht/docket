"use client";
/*
 * Lightweight crash and error reporting for the admin log (Admin > Reports).
 * What goes: the kind, the error's name and message (emails blanked, 300
 * characters), a short stack, the page path (no query), the build, and the
 * device (browser, screen, memory, installed or not). Never pictures, page
 * text, notes or anything typed, except in "Report a glitch", where the
 * student writes the note and chooses to send a screenshot.
 */
import { pageBuild } from "@/lib/stale-build";
import { VERSION } from "@/lib/version";

export type DeviceInfo = {
  ua: string;
  platform: string;
  screen: string;
  viewport: string;
  dpr: number;
  standalone: boolean;
  memory: number | null;
  cores: number | null;
  net: string | null;
  theme: string;
  version: string;
};

export function deviceInfo(): DeviceInfo {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string }; standalone?: boolean };
  return {
    ua: n.userAgent.slice(0, 300),
    platform: (n.platform || "").slice(0, 40),
    screen: `${screen.width}x${screen.height}`,
    viewport: `${innerWidth}x${innerHeight}`,
    dpr: Math.round(devicePixelRatio * 100) / 100,
    standalone: !!n.standalone || matchMedia("(display-mode: standalone)").matches,
    memory: n.deviceMemory ?? null,
    cores: n.hardwareConcurrency ?? null,
    net: n.connection?.effectiveType ?? null,
    theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
    version: VERSION,
  };
}

const clean = (s: string, max: number) => s.replace(/[^\s@]+@[^\s@]+/g, "<email>").slice(0, max);

/** The last few errors on this page, for "Report a glitch". */
const recent: { at: number; kind: string; message: string }[] = [];
export const recentErrors = () => recent.slice(-10);

export type Report = {
  kind: string;
  name?: string;
  message: string;
  detail?: string;
  note?: string;
  screenshot?: string | null;
};

export function sendReport(r: Report): Promise<boolean> {
  try {
    const body = JSON.stringify({
      kind: r.kind.slice(0, 40),
      name: (r.name ?? "Error").slice(0, 60),
      message: clean(r.message, 300),
      detail: r.detail ? clean(r.detail, 2000) : undefined,
      note: r.note ? r.note.slice(0, 1000) : undefined,
      screenshot: r.screenshot ?? undefined,
      path: location.pathname.slice(0, 120),
      build: pageBuild()?.slice(0, 40) ?? null,
      online: navigator.onLine,
      device: deviceInfo(),
    });
    // keepalive bodies are capped at 64 KB; a screenshot goes as a normal request.
    return fetch("/api/client-error", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: body.length < 60_000 })
      .then((res) => res.ok)
      .catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}

// Noise that isn't Docket's: extensions, cross-origin scripts, benign browser warnings.
const NOISE = /ResizeObserver loop|Script error\.?$|chrome-extension:|moz-extension:|safari-(web-)?extension:|Non-Error promise rejection captured|AbortError|The operation was aborted|Load failed$|Failed to fetch$|NetworkError/i;

let installed = false;
let sent = 0;
const seen = new Set<string>();

/** Reports uncaught errors and unhandled promise rejections (once each, at
 * most 8 per page load). Called once by AppRuntime. */
export function installReporter() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const take = (kind: string, e: unknown, fallback: string) => {
    const err = e as { name?: string; message?: string; stack?: string } | null;
    const message = String(err?.message ?? (typeof e === "string" ? e : "") ?? fallback) || fallback;
    recent.push({ at: Date.now(), kind, message: clean(message, 200) });
    if (recent.length > 20) recent.shift();
    if (NOISE.test(message) || NOISE.test(String(err?.stack ?? ""))) return;
    const key = `${kind}|${message}`;
    if (seen.has(key) || sent >= 8) return;
    seen.add(key);
    sent++;
    const stack = String(err?.stack ?? "").split("\n").slice(0, 8).join("\n");
    void sendReport({ kind, name: err?.name ?? "Error", message, detail: stack || undefined });
  };
  window.addEventListener("error", (ev) => {
    // A failed <img>/<script> load fires here too, without an error object.
    if (!ev.error && !ev.message) return;
    take("uncaught", ev.error ?? ev.message, "Uncaught error");
  });
  window.addEventListener("unhandledrejection", (ev) => take("rejection", ev.reason, "Unhandled rejection"));
}
