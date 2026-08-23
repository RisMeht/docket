"use client";

import { useRef, useState } from "react";

/**
 * Filters a list, but keeps an item visible for `graceMs` after it stops
 * matching `predicate` — so e.g. checking something off doesn't yank it out
 * of a "to-do" list instantly; it lingers just long enough for the
 * completion animation to read as "this moved to Completed," not "this
 * vanished."
 */
export function useAnimatedFilter<T>(
  items: T[],
  predicate: (item: T) => boolean,
  getKey: (item: T) => string,
  graceMs = 700
): T[] {
  const prevMatched = useRef<Map<string, boolean>>(new Map());
  const graceUntil = useRef<Map<string, number>>(new Map());
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const [, setTick] = useState(0);

  const now = Date.now();
  const visible: T[] = [];
  const seenKeys = new Set<string>();

  for (const item of items) {
    const key = getKey(item);
    seenKeys.add(key);
    const matches = predicate(item);
    const wasMatching = prevMatched.current.get(key);

    if (matches) {
      visible.push(item);
      graceUntil.current.delete(key);
      const t = timers.current.get(key);
      if (t) {
        clearTimeout(t);
        timers.current.delete(key);
      }
    } else if (wasMatching === true && !graceUntil.current.has(key)) {
      // Just transitioned from matching -> not matching: start the grace window.
      graceUntil.current.set(key, now + graceMs);
      visible.push(item);
      const timer = setTimeout(() => {
        graceUntil.current.delete(key);
        timers.current.delete(key);
        setTick((n) => n + 1);
      }, graceMs);
      timers.current.set(key, timer);
    } else if (graceUntil.current.has(key)) {
      visible.push(item); // still inside an active grace window
    }
    prevMatched.current.set(key, matches);
  }

  // Drop bookkeeping for items no longer in the source list at all.
  for (const key of [...prevMatched.current.keys()]) {
    if (!seenKeys.has(key)) prevMatched.current.delete(key);
  }

  return visible;
}
