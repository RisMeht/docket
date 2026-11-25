"use client";

import { useEffect, useSyncExternalStore } from "react";

/*
 * One pop-up at a time. Every window Docket opens on its own (the holiday
 * welcome, tips, announcements, review requests, the Canvas fix) asks for
 * the turn first. Only one holds it; the next waits until it closes.
 * "nice" prompts (welcomes, tips) also get at most one a day, so a student
 * never meets a stack of windows. "urgent" ones (Canvas broke, a message
 * from the person who runs Docket) skip the daily limit but still wait.
 * The first-visit tour counts as holding the turn while it runs.
 */
export type PromptKind = "urgent" | "nice";

const DAY_KEY = "docket-prompt-day";
let holder: string | null = null;
const waiting = new Map<string, PromptKind>();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

const today = () => new Date().toDateString();
function niceUsedToday(id: string): boolean {
  try {
    const v = localStorage.getItem(DAY_KEY);
    return !!v && v.startsWith(`${today()}|`) && v !== `${today()}|${id}`;
  } catch {
    return false;
  }
}
function markNice(id: string) {
  try {
    localStorage.setItem(DAY_KEY, `${today()}|${id}`);
  } catch {}
}

function grantNext() {
  if (holder) return;
  // Urgent first, then nice ones that still have today's slot.
  const order = [...waiting.entries()].sort((a, b) => (a[1] === b[1] ? 0 : a[1] === "urgent" ? -1 : 1));
  for (const [id, kind] of order) {
    if (kind === "nice" && niceUsedToday(id)) continue;
    if (kind === "nice") markNice(id);
    holder = id;
    waiting.delete(id);
    break;
  }
  emit();
}

/** Ask for the turn. */
export function requestPrompt(id: string, kind: PromptKind) {
  if (holder === id) return;
  waiting.set(id, kind);
  grantNext();
}
/** Give the turn back (the window closed, or no longer wants to show). */
export function releasePrompt(id: string) {
  waiting.delete(id);
  if (holder === id) {
    holder = null;
    // A short breath between one window closing and the next opening.
    setTimeout(grantNext, 700);
  }
  emit();
}
/** Hold the turn without a window (the first-visit tour). */
export const holdPrompt = (id: string) => requestPrompt(id, "urgent");

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

/**
 * `want`: this window would like to be open. Returns whether it may be.
 * When `want` goes false (closed), the turn passes on.
 */
export function usePromptTurn(id: string, want: boolean, kind: PromptKind = "nice"): boolean {
  const mine = useSyncExternalStore(subscribe, () => holder === id, () => false);
  useEffect(() => {
    if (want) requestPrompt(id, kind);
    else releasePrompt(id);
  }, [id, want, kind]);
  useEffect(() => () => releasePrompt(id), [id]);
  return want && mine;
}

/** Who has the turn (for tests). */
export const currentPrompt = () => holder;
