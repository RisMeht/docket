/// <reference lib="webworker" />
import { createJobs, type Jobs } from "@/lib/scan/jobs";
import type { Look } from "@/lib/scan/render";
import type { Quad } from "@/lib/scan/geometry";
import type { Hint } from "@/lib/scan/jobs";

/*
 * The scanner's one worker: the live outline, new pages, looks and corners,
 * off the main thread so the camera never stutters. Jobs run one at a time
 * (two pages decoded at once is what ran phones out of memory), the most
 * urgent first: the live outline, then the look buttons, then pages.
 * Queued jobs the page no longer wants are cancelled, never run.
 */
export type Job =
  | { kind: "see"; frame: ImageBitmap }
  | { kind: "prep"; page: number; src: Blob; hint: Hint | null; side: number }
  | { kind: "render"; page: number; src: Blob; look: Look; maxSide: number; quality: number }
  | { kind: "refine"; page: number; src: Blob; quad: Quad };
export type In =
  | { type: "init"; base: string }
  | { type: "job"; id: number; prio: number; job: Job }
  | { type: "cancel"; ids: number[] }
  | { type: "forget"; page: number }
  | { type: "reset" };
export type Out = { id: number; ok: boolean; result?: unknown; error?: string; cancelled?: boolean };

let jobs: Jobs | null = null;
const q: { id: number; prio: number; job: Job }[] = [];
let running = false;
const post = (m: Out) => (self as unknown as Worker).postMessage(m);

async function run(job: Job, j: Jobs): Promise<unknown> {
  switch (job.kind) {
    case "see": return j.see(job.frame);
    case "prep": return j.prep(job.page, job.src, job.hint, job.side);
    case "render": return j.render(job.page, job.src, job.look, job.maxSide, job.quality);
    case "refine": return j.refine(job.page, job.src, job.quad);
  }
}

async function pump() {
  if (running) return;
  running = true;
  while (q.length) {
    let best = 0;
    for (let i = 1; i < q.length; i++) if (q[i].prio < q[best].prio) best = i;
    const [next] = q.splice(best, 1);
    jobs ??= createJobs(self.location.origin);
    try {
      post({ id: next.id, ok: true, result: await run(next.job, jobs) });
    } catch (e) {
      post({ id: next.id, ok: false, error: String(e) });
    }
  }
  running = false;
}

self.onmessage = (ev: MessageEvent<In>) => {
  const m = ev.data;
  if (m.type === "init") { jobs ??= createJobs(m.base); jobs.warm(); return; }
  if (m.type === "job") { q.push(m); void pump(); return; }
  if (m.type === "cancel") {
    for (let i = q.length - 1; i >= 0; i--) {
      if (!m.ids.includes(q[i].id)) continue;
      const [gone] = q.splice(i, 1);
      if (gone.job.kind === "see") gone.job.frame.close();
      post({ id: gone.id, ok: false, cancelled: true });
    }
    return;
  }
  if (m.type === "forget") { jobs?.forget(m.page); return; }
  if (m.type === "reset") jobs?.reset();
};
