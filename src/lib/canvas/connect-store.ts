"use client";

import { useSyncExternalStore } from "react";

/*
 * The one way into connecting Canvas. Every "Connect Canvas", "Reconnect",
 * "Fix now" and "Renew" button in Docket calls openCanvasConnect(), which
 * opens the same window (CanvasConnectHost, mounted once in the app
 * layout): the extension first, the Connect Docket bookmark where
 * extensions are blocked, then making a key by hand. Nothing links off to
 * a different flow.
 *
 * Any app page with ?connect=canvas in its address opens it too (emails,
 * the assistant, broadcasts).
 */

export type ConnectWhy =
  /** Not connected yet. */
  | "connect"
  /** Connected, but the key stopped working or is about to. */
  | "reconnect"
  /** Connected through the extension's session sync, without a key, so some
   * things (comments, submissions) can't load. */
  | "upgrade";

export interface ConnectRequest {
  why?: ConnectWhy;
  /** Start the extension at once, with no extra click (the button the
   * student pressed already said "Reconnect"). */
  autoStart?: boolean;
}

let current: (ConnectRequest & { n: number }) | null = null;
let opened = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export function openCanvasConnect(req: ConnectRequest = {}) {
  // n: each opening starts fresh (new extension check, new school pick).
  current = { autoStart: true, ...req, n: ++opened };
  emit();
}

export function closeCanvasConnect() {
  if (!current) return;
  current = null;
  emit();
}

export function useCanvasConnectRequest(): (ConnectRequest & { n: number }) | null {
  return useSyncExternalStore(subscribe, () => current, () => null);
}

/** The address param that opens the window (see CanvasConnectHost). */
export const CONNECT_PARAM = "connect";
export const connectHref = (path = "/today") => `${path}${path.includes("?") ? "&" : "?"}${CONNECT_PARAM}=canvas`;
