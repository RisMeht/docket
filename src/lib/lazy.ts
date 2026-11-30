"use client";

import { useEffect, useState } from "react";

/** True from the first time `open` is true, and from then on, so a lazily
 * loaded window mounts when it's first asked for and stays mounted to play
 * its closing animation (and keep its state) after that. */
export function useOpenedOnce(open: boolean): boolean {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return opened;
}

const queued = new Set<() => Promise<unknown>>();
let scheduled = false;

/**
 * Fetch the code for windows that are closed at launch once the phone has
 * nothing better to do, one at a time, so the first tap opens them at once
 * without them ever competing with the first screen. Skipped on Save-Data.
 */
export function preloadWhenIdle(...loaders: (() => Promise<unknown>)[]) {
  if (typeof window === "undefined") return;
  for (const l of loaders) queued.add(l);
  if (scheduled) return;
  scheduled = true;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;
  const idle = (cb: () => void) =>
    typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(cb, { timeout: 4000 }) : setTimeout(cb, 300);
  const next = () => {
    const [first] = queued;
    if (!first) return;
    queued.delete(first);
    first().catch(() => {}).finally(() => idle(next));
  };
  // Well after the first screen is up and interactive.
  window.setTimeout(() => idle(next), 3500);
}

/** preloadWhenIdle, from a component (runs once). */
export function useIdlePreload(...loaders: (() => Promise<unknown>)[]) {
  useEffect(() => {
    preloadWhenIdle(...loaders);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
