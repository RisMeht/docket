"use client";

import { useSyncExternalStore } from "react";
import { mutate as globalMutate } from "swr";

/**
 * Offline saves (3.20.0). Checking something off, starring, a new task and
 * notes made with no signal are kept here (localStorage, in order) and sent
 * as soon as the connection is back. The screen already shows the change
 * (each caller updates its list optimistically); while anything is waiting,
 * background refreshes pause (swr-provider's isPaused), so a refresh can't
 * undo a change before it has been sent. Once everything is sent, the lists
 * are read again once.
 *
 * A task made offline has a temporary id ("tmp_…"); edits to it wait behind
 * it and get the real id when the server answers.
 */
export type OutboxEntry = { id: string; url: string; method: "POST" | "PATCH" | "PUT" | "DELETE"; body?: string; at: number; tempId?: string; user?: string | null };

const KEY = "docket-outbox";
const MAX = 200;
const TEMP = /tmp_[A-Za-z0-9_-]+/;

let entries: OutboxEntry[] = [];
// Whose changes these are: only sent while that same person is signed in
// (a session can end on the server, with no sign-out button pressed here).
let user: string | null = null;
export function setOutboxUser(id: string | null) {
  user = id;
}
let loaded = false;
let flushing = false;
let failed = 0;
let version = 0;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    entries = raw ? (JSON.parse(raw) as OutboxEntry[]) : [];
  } catch {
    entries = [];
  }
}
function save() {
  try {
    if (entries.length) localStorage.setItem(KEY, JSON.stringify(entries));
    else localStorage.removeItem(KEY);
  } catch { /* full or blocked: they stay in memory for this visit */ }
  version++;
  listeners.forEach((l) => l());
}

export const isTempId = (id: string) => id.startsWith("tmp_");
export const tempId = () => `tmp_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** No connection (as far as the browser knows). */
export function offline() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/** Anything waiting to be sent. */
export function outboxBusy() {
  load();
  return entries.length > 0;
}

export function enqueue(url: string, method: OutboxEntry["method"], body?: unknown, opts: { tempId?: string } = {}) {
  load();
  entries.push({ id: tempId(), url, method, body: body === undefined ? undefined : JSON.stringify(body), at: Date.now(), tempId: opts.tempId, user });
  if (entries.length > MAX) entries = entries.slice(-MAX);
  save();
}

/** Replace a temporary id in what's still waiting (pure, for tests). */
export function swapId(list: OutboxEntry[], from: string, to: string): OutboxEntry[] {
  return list.map((e) => (e.url.includes(from) || e.body?.includes(from) ? { ...e, url: e.url.split(from).join(to), body: e.body?.split(from).join(to) } : e));
}

/**
 * fetch, but a save made with no connection (or that fails to reach the
 * server at all) is kept and sent later. Returns a 202 with
 * { queued: true } then, so callers carry on with their optimistic change.
 * A write to something with a temporary id waits behind its creation.
 */
export async function sendOrQueue(url: string, method: OutboxEntry["method"], body?: unknown, opts: { tempId?: string; keepalive?: boolean } = {}): Promise<Response> {
  load();
  const queued = () => {
    enqueue(url, method, body, opts);
    // Online but waiting behind earlier changes (or a blip): send soon.
    if (!offline()) setTimeout(() => void flushOutbox(), 0);
    return new Response(JSON.stringify({ queued: true }), { status: 202, headers: { "Content-Type": "application/json" } });
  };
  if (offline() || TEMP.test(url) || entries.length) return queued();
  try {
    return await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      keepalive: opts.keepalive,
    });
  } catch (e) {
    // TypeError = the request never reached a server (no signal, captive wifi).
    if (e instanceof TypeError) return queued();
    throw e;
  }
}

/** Send what's waiting, in order. Stops at the first network failure and
 * tries again on the next "online", visibility or launch. */
export async function flushOutbox(): Promise<void> {
  load();
  if (flushing || offline() || !entries.length || !user) return;
  // Someone else's changes (signed out elsewhere, then a new sign-in): never sent.
  const mine = entries.filter((e) => !e.user || e.user === user);
  if (mine.length !== entries.length) {
    entries = mine;
    save();
    if (!entries.length) return;
  }
  flushing = true;
  version++;
  listeners.forEach((l) => l());
  try {
    while (entries.length) {
      const e = entries[0];
      let res: Response;
      try {
        res = await fetch(e.url, { method: e.method, headers: e.body ? { "Content-Type": "application/json" } : undefined, body: e.body });
      } catch {
        return; // still no real connection
      }
      if (res.status >= 500 || res.status === 408 || res.status === 429) return;
      entries.shift();
      if (res.ok && e.tempId) {
        const made = (await res.json().catch(() => null)) as { task?: { id?: string } } | null;
        const real = made?.task?.id;
        if (real) entries = swapId(entries, e.tempId, real);
      } else if (!res.ok) {
        failed++;
      }
      save();
    }
  } finally {
    flushing = false;
    version++;
    listeners.forEach((l) => l());
    if (!entries.length) {
      // Read the lists again now that the server has everything.
      void globalMutate((key) => typeof key === "string" && /^\/api\/(tasks|assignments|notes)/.test(key));
    }
  }
}

/** How many changes couldn't be saved (the server said no), then reset. */
/** Signing out: nothing kept is sent for the next person. */
export function clearOutbox() {
  entries = [];
  loaded = true;
  save();
}

export function takeFailed() {
  const n = failed;
  failed = 0;
  return n;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  const on = () => l();
  window.addEventListener("online", on);
  window.addEventListener("offline", on);
  return () => {
    listeners.delete(l);
    window.removeEventListener("online", on);
    window.removeEventListener("offline", on);
  };
};

export type OutboxState = { offline: boolean; waiting: number; syncing: boolean };
let snap: OutboxState = { offline: false, waiting: 0, syncing: false };
let snapAt = -1;
let snapOff = false;
function read(): OutboxState {
  load();
  const off = offline();
  if (snapAt !== version || snapOff !== off) {
    snap = { offline: off, waiting: entries.length, syncing: flushing };
    snapAt = version;
    snapOff = off;
  }
  return snap;
}
const SERVER: OutboxState = { offline: false, waiting: 0, syncing: false };

export function useOutbox(): OutboxState {
  return useSyncExternalStore(subscribe, read, () => SERVER);
}
