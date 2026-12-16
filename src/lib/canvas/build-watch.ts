/*
 * The Building step: watch the first Canvas sync and decide when it's done.
 * Classes arrive first, then their assignments. Hard limit: after
 * `timeoutMs` (25s), finish with whatever has arrived (the sync keeps going
 * in the background), or fail with a friendly error if nothing has. No
 * React here, so tests drive it with fake timers.
 */

export interface BuildProgress {
  connected: boolean;
  /** The first import after a saved key (lib/canvas/import.ts). */
  import?: { state: "none" | "importing" | "done" | "error"; done: number; total: number; listed: boolean; assignments: number; error: string | null };
  state: "running" | "success" | "error" | "none" | string;
  error: string | null;
  syncedAt: string | null;
  classes: number;
  assignments: number;
}

export type BuildOutcome =
  | { kind: "wait" }
  | { kind: "ready"; partial: boolean }
  | { kind: "fail"; reason: "timeout" | "sync"; message: string };

export const BUILD_TIMEOUT_MS = 25_000;
/** While an import is still finding the class list (a slow Canvas, a retry),
 * Building waits this long before giving up. */
export const IMPORT_LIST_TIMEOUT_MS = 45_000;

export const NOTHING_ARRIVED = "Canvas didn't send your classes in time. Try again, or connect another way.";

/**
 * `connected`: the connect request itself finished (the key is saved, or the
 * extension pushed the classes). `baseline`: the sync time seen when
 * Building started, so a sync from before this connect doesn't count.
 */
export function decideBuild({ progress, connected, baseline, elapsedMs, timeoutMs = BUILD_TIMEOUT_MS }: {
  progress: BuildProgress | null;
  connected: boolean;
  baseline: string | null | undefined;
  elapsedMs: number;
  timeoutMs?: number;
}): BuildOutcome {
  const has = !!progress && (progress.classes > 0 || progress.assignments > 0);
  const imp = progress?.import;
  if (connected && imp && imp.state !== "none") {
    // Classes come in a few at a time: the planner is ready as soon as the
    // first ones are in, and the rest keeps arriving while the student looks.
    if (imp.state === "done") return { kind: "ready", partial: false };
    if (imp.state === "error") return has ? { kind: "ready", partial: true } : { kind: "fail", reason: "sync", message: imp.error || NOTHING_ARRIVED };
    if (imp.listed && (imp.done > 0 || imp.total === 0)) return { kind: "ready", partial: true };
    if (elapsedMs >= Math.max(timeoutMs, IMPORT_LIST_TIMEOUT_MS)) return has ? { kind: "ready", partial: true } : { kind: "fail", reason: "timeout", message: NOTHING_ARRIVED };
    return { kind: "wait" };
  }
  if (connected && progress) {
    const fresh = progress.state === "success" && !!progress.syncedAt && progress.syncedAt !== baseline;
    if (fresh) return { kind: "ready", partial: false };
    if (progress.state === "error") {
      return has ? { kind: "ready", partial: true } : { kind: "fail", reason: "sync", message: progress.error || NOTHING_ARRIVED };
    }
  }
  if (elapsedMs >= timeoutMs) return has ? { kind: "ready", partial: true } : { kind: "fail", reason: "timeout", message: NOTHING_ARRIVED };
  return { kind: "wait" };
}

/**
 * Polls `poll` every `everyMs` until an outcome, calling `onProgress` with
 * each answer. `isConnected` is read on every tick. Returns a stop function.
 */
export function watchBuild({ poll, isConnected, onProgress, onOutcome, everyMs = 1200, timeoutMs = BUILD_TIMEOUT_MS, now = Date.now }: {
  poll: () => Promise<BuildProgress | null>;
  isConnected: () => boolean;
  onProgress?: (p: BuildProgress) => void;
  onOutcome: (o: Exclude<BuildOutcome, { kind: "wait" }>) => void;
  everyMs?: number;
  timeoutMs?: number;
  now?: () => number;
}): () => void {
  const started = now();
  let stopped = false;
  let baseline: string | null | undefined;
  let last: BuildProgress | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const decide = () => {
    if (stopped) return;
    const o = decideBuild({ progress: last, connected: isConnected(), baseline, elapsedMs: now() - started, timeoutMs });
    if (o.kind !== "wait") { stop(); onOutcome(o); }
  };
  const tick = async () => {
    if (stopped) return;
    let p: BuildProgress | null = null;
    try { p = await poll(); } catch { p = null; }
    if (stopped) return;
    if (p) {
      // The first answer is the "before" picture; it's only a baseline
      // while the connect itself hasn't finished.
      if (baseline === undefined) baseline = isConnected() && p.state === "success" ? null : p.syncedAt;
      last = p;
      onProgress?.(p);
    }
    decide();
    if (!stopped) timer = setTimeout(tick, everyMs);
  };
  // The hard limit fires on time even if a poll hangs.
  const limit = setTimeout(decide, timeoutMs);
  void tick();

  function stop() {
    stopped = true;
    if (timer) clearTimeout(timer);
    clearTimeout(limit);
  }
  return stop;
}

export async function fetchBuildProgress(): Promise<BuildProgress | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch("/api/canvas/progress", { cache: "no-store", signal: ctrl.signal });
    return r.ok ? ((await r.json()) as BuildProgress) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}
