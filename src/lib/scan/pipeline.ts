/*
 * The page's side of the scan worker (lib/scan/scan.worker.ts): one worker
 * for the whole scan, reused for every page, closed with the scanner (which
 * frees the detectors' WebAssembly memory). If the worker dies (a phone
 * out of memory kills it), the jobs in flight fail, the next job starts a
 * fresh one and `crashes` goes up so pages are made smaller from then on.
 * Where workers can't draw, the same jobs run on the page.
 */
import { createJobs, type Hint, type Jobs, type Prepped } from "@/lib/scan/jobs";
import type { In, Job, Out } from "@/lib/scan/scan.worker";
import { clampQuad, sane, share } from "@/lib/scan/fit";
import type { Quad } from "@/lib/scan/geometry";
import type { Look, Rendered } from "@/lib/scan/render";

export { sane, share, clampQuad };
export type { Hint, Prepped };

export const PRIO = { see: 0, look: 1, prep: 2, now: 3, later: 4 } as const;

type Waiter = { res: (v: unknown) => void; rej: (e: unknown) => void; started: number; kind: Job["kind"] };
let worker: Worker | null | undefined;
let local: Jobs | null = null;
let seq = 0;
const waiting = new Map<number, Waiter>();
let dogTimer = 0;
export const stats = { crashes: 0 };

export class Cancelled extends Error { constructor() { super("cancelled"); } }

const origin = () => (typeof location !== "undefined" ? location.origin : "");
const onPage = () => (local ??= createJobs(origin()));

function canDraw() {
  try {
    return typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined" && !!new OffscreenCanvas(1, 1).getContext("2d");
  } catch {
    return false;
  }
}

function died(why: string) {
  stats.crashes++;
  worker?.terminate();
  // A worker that keeps dying: the page does the work from now on.
  worker = stats.crashes >= 3 ? null : undefined;
  const err = new Error(why);
  for (const w of waiting.values()) w.rej(err);
  waiting.clear();
}

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  if (!canDraw()) return (worker = null);
  try {
    const w = new Worker(new URL("./scan.worker.ts", import.meta.url), { type: "module", name: "scan" });
    w.onmessage = (ev: MessageEvent<Out>) => {
      const m = ev.data;
      const r = waiting.get(m.id);
      if (!r) return;
      waiting.delete(m.id);
      if (m.ok) r.res(m.result);
      else r.rej(m.cancelled ? new Cancelled() : new Error(m.error));
    };
    w.onerror = (e) => { e.preventDefault?.(); died("worker"); };
    w.onmessageerror = () => died("message");
    w.postMessage({ type: "init", base: origin() } satisfies In);
    worker = w;
  } catch {
    worker = null;
  }
  // Watchdog: a job that never answers (a stuck worker) mustn't leave the
  // scan spinning. Pages take ~1 s on a phone; 30 s is stuck.
  window.clearInterval(dogTimer);
  dogTimer = window.setInterval(() => {
    const now = performance.now();
    for (const w of waiting.values()) if (w.kind !== "see" && now - w.started > 30_000) { died("stuck"); break; }
  }, 5000);
  return worker;
}

/** Sends a job; `id` lets the caller cancel it while it's still queued. */
function send<T>(job: Job, prio: number, transfer: Transferable[] = []): { id: number; done: Promise<T> } {
  const id = ++seq;
  const w = getWorker();
  if (!w) {
    const j = onPage();
    const done = (async () => {
      switch (job.kind) {
        case "see": return j.see(job.frame);
        case "prep": return j.prep(job.page, job.src, job.hint, job.side);
        case "render": return j.render(job.page, job.src, job.look, job.maxSide, job.quality);
        case "refine": return j.refine(job.page, job.src, job.quad);
      }
    })() as Promise<T>;
    return { id, done };
  }
  const done = new Promise<T>((res, rej) => {
    waiting.set(id, { res: res as (v: unknown) => void, rej, started: performance.now(), kind: job.kind });
    w.postMessage({ type: "job", id, prio, job } satisfies In, transfer);
  });
  return { id, done };
}

export function cancel(ids: number[]) {
  if (!ids.length || !worker) return;
  worker.postMessage({ type: "cancel", ids } satisfies In);
}

/** Starts the detectors loading while the camera opens. */
export function warmEngine() {
  if (!getWorker()) onPage().warm();
}

/** The live camera's outline, from a small (≤480 px) copy of the frame. */
export async function detectLive(frame: HTMLCanvasElement): Promise<{ quad: Quad; score: number } | null> {
  const bmp = await createImageBitmap(frame);
  return send<{ quad: Quad; score: number } | null>({ kind: "see", frame: bmp }, PRIO.see, [bmp]).done;
}

/** A new page: kept as one JPEG inside `side`, corners found and made exact. */
export const prep = (page: number, src: Blob, hint: Hint | null, side: number) => send<Prepped>({ kind: "prep", page, src, hint, side }, PRIO.prep);

export const render = (page: number, src: Blob, look: Look, maxSide: number, quality: number, prio: number = PRIO.now) =>
  send<Rendered>({ kind: "render", page, src, look, maxSide, quality }, prio);

export const refine = (page: number, src: Blob, quad: Quad) => send<Quad>({ kind: "refine", page, src, quad }, PRIO.prep);

/** A deleted page's pixels can go. */
export function forget(page: number) {
  worker?.postMessage({ type: "forget", page } satisfies In);
  local?.forget(page);
}

/** The scanner closed: the worker and everything it held go. */
export function dispose() {
  window.clearInterval(dogTimer);
  for (const w of waiting.values()) w.rej(new Cancelled());
  waiting.clear();
  worker?.terminate();
  worker = worker === null ? null : undefined;
  local?.reset();
  local = null;
}
