/**
 * The assistant orb: a tinted glass bubble in the theme colors, drawn by one
 * small WebGL shader (after the reference video: color clouds inside,
 * rainbow streaks curving along the rim, a bright tinted edge).
 *
 * The look (Rishaan's reference): clear glass with a dark reflection across
 * the top, a wavy liquid "horizon" with a thin rainbow band where light
 * splits, and the page behind showing through the lower half (that part is
 * a real backdrop-filter blur under the canvas, see .orb-glass), a crisp rim
 * and a soft shadow under it. It's neutral, so it sits on every theme.
 *
 * There is a single hidden WebGL canvas for the whole app. Every orb on the
 * page registers here with its own 2D canvas; each frame the shader draws an
 * orb into the shared canvas and it's copied across with drawImage.
 *
 * States never snap: each orb eases its uniforms toward the state's targets
 * every frame, and speed is integrated into a phase. Resting: a gentle slosh.
 * Listening: the liquid leans toward the input. Thinking: it swirls, waves
 * grow, light shimmers through the band and caustics run through the liquid.
 * Responding / done: a splash ripple and a flash. Error: a shake, warm tint.
 *
 * Orbs off screen, in a hidden tab, or marked `still` don't animate. Resting
 * orbs draw at ~30fps (~20fps on a lighter machine, data-perf="lite").
 * Reduced motion draws one still frame per state.
 *
 * Where the browser allows it (OffscreenCanvas with WebGL), all of this runs
 * in a worker (orb-worker.ts) and the page only sends small messages. On
 * the main thread every orb frame was a page frame, and each page frame
 * makes the browser restyle every running CSS animation: a resting orb kept
 * a Chromebook's main thread busy doing nothing. Elsewhere the same engine
 * (orb-engine.ts) runs here on the page.
 */

import { ORB_SPREAD, OrbEngine, createGL, hsl, type OrbInit, type OrbState } from "@/components/agent/orb-engine";
import type { FromWorker, ToWorker } from "@/components/agent/orb-worker";

export { ORB_SPREAD, type OrbState };

function toHsl([r, g, b]: [number, number, number]) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { h: 228, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}
/** Reads the theme accent (any CSS color syntax) as 0-1 RGB. */
function readAccent(): [number, number, number] | null {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  if (!raw) return null;
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = "#000";
  ctx.fillStyle = raw;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}
/** The theme's colors in the video's arrangement: a deep accent, a
 * neighbour on each side (violet and cyan, for blue) and a warm one
 * further round (magenta, for blue). A grey accent falls back to blue. */
function themePalette(): number[][] {
  const acc = readAccent();
  const { h, s: sat } = acc ? toHsl(acc) : { h: 228, s: 1 };
  const hue = sat < 0.15 ? 228 : h;
  return [hsl(hue, 0.95, 0.52), hsl(hue + 34, 0.9, 0.6), hsl(hue - 33, 0.95, 0.6), hsl(hue + 72, 0.9, 0.62)];
}
/** Gap between resting frames. */
const restMs = () => (document.documentElement.dataset.perf === "lite" ? 50 : 33);

/** One of two backends with the same calls: the worker, or the engine here. */
type Backend = {
  add: (id: number, canvas: HTMLCanvasElement, init: OrbInit) => boolean;
  send: (m: Exclude<ToWorker, { t: "init" } | { t: "add" }>) => void;
};

const boxes = new Map<number, HTMLElement>();
const markDrawn = (id: number) => boxes.get(id)?.setAttribute("data-drawn", "");
const markLost = () => {
  for (const box of boxes.values()) box.setAttribute("data-fallback", "");
};

function workerBackend(): Backend | null {
  try {
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || !("transferControlToOffscreen" in HTMLCanvasElement.prototype)) return null;
    // WebGL in an OffscreenCanvas here means the worker can have it too.
    if (!new OffscreenCanvas(1, 1).getContext("webgl")) return null;
    const worker = new Worker(new URL("./orb-worker.ts", import.meta.url), { type: "module", name: "orb" });
    const transferred = new WeakSet<HTMLCanvasElement>();
    worker.onmessage = (ev: MessageEvent<FromWorker>) => {
      const m = ev.data;
      if (m.t === "drawn") markDrawn(m.id);
      else if (m.t === "lost" || m.t === "fail") markLost();
    };
    worker.onerror = markLost;
    const send = (m: ToWorker, transfer: Transferable[] = []) => worker.postMessage(m, transfer);
    send({ t: "init", palette: themePalette(), reduced: reducedMotion(), restMs: restMs() });
    return {
      add(id, canvas, init) {
        // A canvas can only be handed over once; the worker keeps it a
        // moment after unmount in case React mounts it again.
        if (transferred.has(canvas)) {
          send({ t: "add", id, init });
          return true;
        }
        let off: OffscreenCanvas;
        try {
          off = canvas.transferControlToOffscreen();
        } catch {
          return false;
        }
        transferred.add(canvas);
        send({ t: "add", id, canvas: off, init }, [off]);
        return true;
      },
      send,
    };
  } catch {
    return null;
  }
}

function pageBackend(): Backend | null {
  const g = createGL(document.createElement("canvas"), markLost);
  if (!g) return null;
  const engine = new OrbEngine(g, { frame: (cb) => requestAnimationFrame(cb), cancelFrame: (id) => cancelAnimationFrame(id), now: () => performance.now() }, markDrawn);
  engine.palette = themePalette();
  engine.reduced = reducedMotion();
  engine.restMs = restMs();
  return {
    add(id, canvas, init) {
      const ctx = canvas.getContext("2d");
      if (!ctx) return false;
      engine.add(id, ctx, init);
      return true;
    },
    send(m) {
      if (m.t === "remove") engine.remove(m.id);
      else if (m.t === "state") engine.setState(m.id, m.state);
      else if (m.t === "still") engine.setStill(m.id, m.still);
      else if (m.t === "px") engine.setPx(m.id, m.px);
      else if (m.t === "visible") engine.setVisible(m.id, m.visible);
      else {
        if (m.t === "palette") engine.palette = m.palette;
        else if (m.t === "reduced") engine.reduced = m.reduced;
        else if (m.t === "hidden") engine.hidden = m.hidden;
        engine.refresh();
      }
    },
  };
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let backend: Backend | null | undefined;
let nextId = 1;
const canvasIds = new WeakMap<HTMLCanvasElement, number>();

function getBackend(): Backend | null {
  if (backend !== undefined) return backend;
  backend = workerBackend() ?? pageBackend();
  if (!backend) return null;
  const b = backend;
  let pendingPalette = 0;
  new MutationObserver(() => {
    cancelAnimationFrame(pendingPalette);
    pendingPalette = requestAnimationFrame(() => b.send({ t: "palette", palette: themePalette() }));
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-scene", "style", "class"] });
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", () => b.send({ t: "reduced", reduced: mq.matches }));
  document.addEventListener("visibilitychange", () => b.send({ t: "hidden", hidden: document.hidden }));
  return b;
}

export type OrbHandle = { setState: (s: OrbState) => void; setStill: (still: boolean) => void; dispose: () => void };

/** Registers an orb's canvas. Returns null when WebGL isn't available (the
 * caller shows the CSS fallback). */
export function registerOrb(canvas: HTMLCanvasElement, box: HTMLElement, state: OrbState, still: boolean): OrbHandle | null {
  if (typeof window === "undefined") return null;
  const b = getBackend();
  if (!b) return null;
  // The same canvas keeps its id (the worker may still hold it).
  const id = canvasIds.get(canvas) ?? nextId++;
  canvasIds.set(canvas, id);
  const pxOf = () => Math.max(8, Math.round(box.clientWidth * ORB_SPREAD * Math.min(2, window.devicePixelRatio || 1)));
  // Draw on the very next frame when it's already on screen, instead of
  // waiting a frame or two for the observer's first report.
  const r = box.getBoundingClientRect();
  const visible = r.width > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
  let px = pxOf();
  boxes.set(id, box);
  if (!b.add(id, canvas, { state, still, px, visible })) {
    boxes.delete(id);
    return null;
  }
  const io = new IntersectionObserver(([en]) => b.send({ t: "visible", id, visible: en.isIntersecting }));
  const ro = new ResizeObserver(() => {
    const next = pxOf();
    if (next !== px) b.send({ t: "px", id, px: (px = next) });
  });
  io.observe(box);
  ro.observe(box);
  let current = state;
  return {
    setState(s) {
      if (s === current) return;
      current = s;
      b.send({ t: "state", id, state: s });
    },
    setStill(v) {
      b.send({ t: "still", id, still: v });
    },
    dispose() {
      io.disconnect();
      ro.disconnect();
      boxes.delete(id);
      b.send({ t: "remove", id });
    },
  };
}
