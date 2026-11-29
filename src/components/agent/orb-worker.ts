/*
 * Draws the assistant orbs off the main thread. The page hands over each
 * orb's canvas (transferControlToOffscreen) and then only sends small
 * messages: size, visibility, state, theme colors. Frames drawn here reach
 * the screen without waking the page, so a resting orb costs the page
 * nothing (on the main thread every orb frame also made the browser restyle
 * every running CSS animation).
 */
import { OrbEngine, createGL, type OrbInit, type OrbState } from "@/components/agent/orb-engine";

export type ToWorker =
  | { t: "init"; palette: number[][]; reduced: boolean; restMs: number }
  | { t: "add"; id: number; canvas?: OffscreenCanvas; init: OrbInit }
  | { t: "remove"; id: number }
  | { t: "state"; id: number; state: OrbState }
  | { t: "still"; id: number; still: boolean }
  | { t: "px"; id: number; px: number }
  | { t: "visible"; id: number; visible: boolean }
  | { t: "palette"; palette: number[][] }
  | { t: "reduced"; reduced: boolean }
  | { t: "hidden"; hidden: boolean };

export type FromWorker = { t: "ready" } | { t: "fail" } | { t: "drawn"; id: number } | { t: "lost" };

const post = (m: FromWorker) => (self as unknown as Worker).postMessage(m);
const frame = typeof self.requestAnimationFrame === "function" ? (cb: (now: number) => void) => self.requestAnimationFrame(cb) : (cb: (now: number) => void) => setTimeout(() => cb(performance.now()), 16) as unknown as number;
const cancelFrame = typeof self.cancelAnimationFrame === "function" ? (id: number) => self.cancelAnimationFrame(id) : (id: number) => clearTimeout(id);

let engine: OrbEngine | null = null;
/** Canvases stay here briefly after an orb goes away: React may mount the
 * same canvas again at once (a canvas can only be handed over once). */
const canvases = new Map<number, OffscreenCanvasRenderingContext2D>();
const forget = new Map<number, ReturnType<typeof setTimeout>>();

self.onmessage = (ev: MessageEvent<ToWorker>) => {
  const m = ev.data;
  if (m.t === "init") {
    const g = createGL(new OffscreenCanvas(1, 1), () => post({ t: "lost" }));
    if (!g) return post({ t: "fail" });
    engine = new OrbEngine(g, { frame, cancelFrame, now: () => performance.now() }, (id) => post({ t: "drawn", id }));
    engine.palette = m.palette;
    engine.reduced = m.reduced;
    engine.restMs = m.restMs;
    return post({ t: "ready" });
  }
  if (!engine) return;
  switch (m.t) {
    case "add": {
      clearTimeout(forget.get(m.id));
      forget.delete(m.id);
      let ctx = canvases.get(m.id);
      if (m.canvas) {
        ctx = m.canvas.getContext("2d") ?? undefined;
        if (ctx) canvases.set(m.id, ctx);
      }
      if (ctx) engine.add(m.id, ctx, m.init);
      break;
    }
    case "remove":
      engine.remove(m.id);
      forget.set(m.id, setTimeout(() => { canvases.delete(m.id); forget.delete(m.id); }, 5000));
      break;
    case "state":
      engine.setState(m.id, m.state);
      break;
    case "still":
      engine.setStill(m.id, m.still);
      break;
    case "px":
      engine.setPx(m.id, m.px);
      break;
    case "visible":
      engine.setVisible(m.id, m.visible);
      break;
    case "palette":
      engine.palette = m.palette;
      engine.refresh();
      break;
    case "reduced":
      engine.reduced = m.reduced;
      engine.refresh();
      break;
    case "hidden":
      engine.hidden = m.hidden;
      if (!m.hidden) engine.refresh();
      break;
  }
};
