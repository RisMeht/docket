"use client";

import { useSyncExternalStore } from "react";
import { mutate } from "swr";
import { funnel } from "@/lib/funnel-client";

/*
 * Drives the first Canvas import from the open Docket tab (the server side
 * is lib/canvas/import.ts): asks /api/canvas/import for the next few classes
 * until everything is in, and refreshes the planner's data after each step
 * so Today fills in while it works. One loop per tab, kept across page
 * changes (it lives outside React), and picked up again after a reload.
 *
 * Never an endless spinner: a step that fails is tried again a few times,
 * then the import stops with a message, Try again and a way to reach us.
 */

export type ImportView = {
  phase: "idle" | "importing" | "done" | "error";
  done: number;
  total: number;
  /** The class list is in, so `total` is real. */
  listed: boolean;
  assignments: number;
  error: string | null;
  /** The key itself stopped working: connecting again is the fix. */
  reconnect: boolean;
  /** Which import this is (a new connect or Try again counts up). */
  run: number;
};

type ServerStatus = { state: "none" | "importing" | "done" | "error"; done: number; total: number; listed: boolean; assignments: number; error: string | null; retry?: string };

const IDLE: ImportView = { phase: "idle", done: 0, total: 0, listed: false, assignments: 0, error: null, reconnect: false, run: 0 };
/** A step is given this long before the tab stops waiting on it. */
const STEP_TIMEOUT_MS = 45_000;
/** Failed steps in a row before the import pauses and says so. */
const MAX_FAILURES = 4;
/** However it's going, the tab stops driving after this long. */
const MAX_RUN_MS = 15 * 60_000;

let view: ImportView = IDLE;
let running = false;
const listeners = new Set<() => void>();
const set = (next: ImportView) => { view = next; listeners.forEach((l) => l()); };

export const importStore = {
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
  get: () => view,
  server: () => IDLE,
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Today, Calendar, Classes… read these; refresh them as classes land. */
function refreshPlanner() {
  void mutate((key) => typeof key === "string" && /^\/api\/(assignments|courses|today|canvas\/progress)/.test(key));
}

async function call(method: "GET" | "POST"): Promise<ServerStatus | null> {
  try {
    const res = await fetch("/api/canvas/import", { method, cache: "no-store", signal: AbortSignal.timeout(STEP_TIMEOUT_MS) });
    if (!res.ok) return null;
    return (await res.json()) as ServerStatus;
  } catch {
    return null;
  }
}

function fromServer(s: ServerStatus): ImportView {
  return {
    run: view.run,
    phase: s.state === "done" ? "done" : s.state === "error" ? "error" : s.state === "none" ? "idle" : "importing",
    done: s.done, total: s.total, listed: s.listed, assignments: s.assignments,
    error: s.state === "error" ? s.error ?? "Canvas stopped answering." : null,
    reconnect: s.state === "error" && /key|connect again/i.test(s.error ?? ""),
  };
}

async function loop() {
  if (running) return;
  running = true;
  const started = Date.now();
  let failures = 0;
  let lastDone = -1;
  let moved = false;
  try {
    for (;;) {
      const s = await call("POST");
      if (s) {
        const next = fromServer(s);
        if (next.phase === "idle" && view.phase === "importing") { set({ ...view, phase: "done" }); refreshPlanner(); break; }
        moved = next.done !== lastDone || next.listed !== view.listed;
        set(next);
        if (moved || next.phase !== "importing") { lastDone = next.done; refreshPlanner(); }
        if (next.phase === "done") { funnel("import_done"); break; }
        if (next.phase === "error") { funnel("import_failed"); funnel("connect_error", "import_failed"); break; }
        if (next.phase === "idle") break;
      }
      failures = !s || s.retry ? failures + 1 : 0;
      if (failures >= MAX_FAILURES || Date.now() - started > MAX_RUN_MS) {
        set({ ...view, phase: "error", error: s?.retry ?? "Canvas isn't answering right now.", reconnect: false });
        funnel("import_failed");
        funnel("connect_error", failures >= MAX_FAILURES ? "import_stalled" : "import_too_long");
        break;
      }
      // Right away while it's moving; a little longer while another tab or
      // the server holds the step, or after a failed one.
      await sleep(failures ? 1500 * failures : moved ? 300 : 1500);
    }
  } finally {
    running = false;
  }
}

/** A key was just saved: bring the classes in. */
export function startCanvasImport() {
  if (running) return;
  funnel("import_started");
  set({ ...IDLE, phase: "importing", run: view.run + 1 });
  void loop();
}

/** Try again after the import paused. */
export function retryCanvasImport() {
  set({ ...view, phase: "importing", error: null, run: view.run + 1 });
  void loop();
}

/** Opening Docket mid-import (a reload, a new tab): carry on. */
let checked = false;
export async function resumeCanvasImport() {
  if (checked || running) return;
  checked = true;
  const s = await call("GET");
  if (s?.state === "importing") { set({ ...fromServer(s), run: view.run + 1 }); void loop(); }
}

/** Hide a finished or paused import's note. */
export function dismissCanvasImport() {
  if (!running) set({ ...IDLE, run: view.run });
}

/** "Importing your classes: 4 of 7" */
export function importLine(v: Pick<ImportView, "done" | "total" | "listed">) {
  if (!v.listed) return "Finding your classes…";
  if (!v.total) return "Bringing in your work…";
  if (v.done >= v.total) return `All ${v.total} class${v.total === 1 ? " is" : "es are"} in. Past classes next.`;
  return `Importing your classes: ${v.done} of ${v.total}`;
}

/** The import as the open tab sees it (re-renders on every step). */
export function useCanvasImport(): ImportView {
  return useSyncExternalStore(importStore.subscribe, importStore.get, importStore.server);
}
