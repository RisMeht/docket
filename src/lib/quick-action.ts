"use client";

/**
 * Quick actions (star, check off, priority, snooze, time estimate, plan,
 * quest claim) feel instant: the control flips on the frame you tap, the
 * shared data updates after that frame is painted, the save runs in the
 * background, and a failure puts things back with one quiet toast. Nothing
 * re-reads the whole list afterwards.
 *
 * Why after paint: updating the SWR cache re-renders every list that reads
 * it (hundreds of rows on Today). Done inside the click, that render ran
 * before the browser could paint the star, so the star waited on it.
 */
import { useEffect, useState } from "react";
import { toast } from "sonner";

/** Runs `fn` once the browser has painted the current frame. */
export function afterPaint(fn: () => void): void {
  if (typeof requestAnimationFrame !== "function") {
    setTimeout(fn, 0);
    return;
  }
  requestAnimationFrame(() => setTimeout(fn, 0));
}

let lastFailToast = 0;
/** One calm toast for a background save that didn't go through. */
export function quietSaveFailed(): void {
  const now = Date.now();
  if (now - lastFailToast < 2500) return;
  lastFailToast = now;
  toast("Couldn't save that, so it's back how it was.", { id: "quick-save-failed", duration: 3500 });
}

/** A JSON request that throws when the server says no (so callers roll back). */
export async function saveJson<T = unknown>(url: string, method: "PATCH" | "POST" | "PUT" | "DELETE", body?: unknown): Promise<T | null> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    // A tap right before closing the tab still saves.
    keepalive: true,
  });
  if (!res.ok) throw new Error(`Save failed (${res.status})`);
  return (await res.json().catch(() => null)) as T | null;
}

/**
 * A value that shows the new state right away and holds it until the real
 * data agrees (no flicker back), with `reset` for a failed save and a
 * fail-safe in case the data never arrives.
 */
export function useOptimisticValue<T>(real: T, failSafeMs = 5000): [T, (next: T) => void, () => void] {
  const [pending, setPending] = useState<{ v: T } | null>(null);
  if (pending && Object.is(pending.v, real)) setPending(null);
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => setPending(null), failSafeMs);
    return () => clearTimeout(t);
  }, [pending, failSafeMs]);
  return [pending ? pending.v : real, (next: T) => setPending({ v: next }), () => setPending(null)];
}
