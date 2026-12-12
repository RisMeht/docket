"use client";
/* eslint-disable @next/next/no-img-element -- page previews are blob: URLs made on the phone */
/*
 * Docket's scanner, built like a scanner app: a full-screen camera that
 * outlines the page live and takes it by itself once you hold still, turns
 * the flashlight on when it's dark, keeps going for more pages, then a
 * review with filters (strong black and white first), crop, turn and
 * delete. Pages are flattened and cleaned in a worker (lib/scan/darkroom)
 * and saved as one PDF. Everything stays on the phone.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, ImagePlus, Loader2, Plus, RotateCcw, Trash2, X, Zap } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { autoTorch, brightness, grabStill, openCamera, setTorch, stopCamera, torchSupported, type Flash } from "@/lib/scan/camera";
import { detectBest, detectLive, share, warmEngine } from "@/lib/scan/engine";
import { refineCorners, render } from "@/lib/scan/darkroom";
import { DEFAULT_FILTER, FILTERS, type ScanFilter } from "@/lib/scan/enhance";
import { insetQuad, type Pt, type Quad } from "@/lib/scan/geometry";
import { locked as isLocked, newTracker, stillFor, track } from "@/lib/scan/tracker";
import { NEW_PAGE, pageThumb, thumbDistance } from "@/lib/scan/same-page";
import { decayPeak, sharpEnough, sharpness } from "@/lib/scan/sharpness";
import { jpegsToPdf } from "@/lib/images-to-pdf";
import { MAX_SCAN_PDF, shrinkStep } from "@/lib/scan/files";

export { warmEngine } from "@/lib/scan/engine";
export type ScanDone = { pdf: File; pages: number; firstPage: Blob };

type Page = {
  id: number;
  photo: ImageBitmap;
  quad: Quad;
  found: boolean;
  turns: number;
  preview: string | null;
  /** What `preview` shows ("v|filter|shadows"), to tell when it's catching up. */
  shown?: string;
  /** Bumped on every change, so stale renders are dropped. */
  v: number;
};

const HOLD_MS = 800;
const LIVE_SIDE = 480;
const PREVIEW_SIDE = 1400;
/** Saved pages: 2600 px on the long side, ~250 DPI for a letter page. */
const SAVE_SIDE = 2600;
const SAVE_QUALITY = 0.82;
const MAX_PAGES = 30;

let nextId = 1;
const scaleQuad = (q: Quad, k: number): Quad => q.map((p) => ({ x: p.x * k, y: p.y * k })) as Quad;
const lerpQuad = (a: Quad, b: Quad, t: number): Quad => a.map((p, i) => ({ x: p.x + (b[i].x - p.x) * t, y: p.y + (b[i].y - p.y) * t })) as Quad;
/** How far an outline moved: the average distance its corners went. */
const movedBy = (a: Quad, b: Quad) => a.reduce((s, p, i) => s + Math.hypot(p.x - b[i].x, p.y - b[i].y), 0) / 4;
const bounds = (q: Quad) => {
  const xs = q.map((p) => p.x), ys = q.map((p) => p.y);
  const x = Math.max(0, Math.min(...xs)), y = Math.max(0, Math.min(...ys));
  return { x, y, w: Math.max(1, Math.max(...xs) - x), h: Math.max(1, Math.max(...ys) - y) };
};
const pts = (q: Quad) => q.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

/** The photo of a page as a canvas (for the detectors). */
function toCanvas(b: ImageBitmap | HTMLVideoElement, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d")!.drawImage(b, 0, 0, w, h);
  return c;
}

export function DocketScanner({ title, initialFiles, onDone, onCancel, onBlocked }: {
  title: string;
  /** Photos to clean up instead of using the camera. */
  initialFiles?: File[];
  onDone: (r: ScanDone) => void;
  onCancel: () => void;
  /** The camera can't be used (refused or missing). */
  onBlocked?: (why: string) => void;
}) {
  const [screen, setScreen] = useState<"camera" | "review" | "crop">(initialFiles?.length ? "review" : "camera");
  const [pages, setPages] = useState<Page[]>([]);
  const [filter, setFilter] = useState<ScanFilter>(DEFAULT_FILTER);
  /** "Remove shadows": 1 = all of the local lighting, 0 = none. */
  const [shadows, setShadows] = useState(1);
  const [at, setAt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [askDiscard, setAskDiscard] = useState(false);
  const pagesRef = useRef(pages);
  const filterRef = useRef(filter);
  useLayoutEffect(() => { pagesRef.current = pages; filterRef.current = filter; });
  const importer = useRef<HTMLInputElement>(null);

  // Windows underneath stay open while scanning (components/ui/dialog.tsx),
  // Escape steps back here instead of closing them.
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute("data-scanning", "");
    warmEngine();
    return () => {
      window.setTimeout(() => { if (!document.querySelector("[data-scan-ui]")) html.removeAttribute("data-scanning"); }, 600);
      for (const p of pagesRef.current) { p.photo.close(); if (p.preview) URL.revokeObjectURL(p.preview); }
    };
  }, []);

  // Previews follow the pages and the filter: each page is rendered again
  // when it changes (crop, turn) or the filter does; the newest wins.
  const asked = useRef(new Map<number, string>());
  useEffect(() => {
    for (const p of pages) {
      const key = `${p.v}|${filter}|${shadows}`;
      if (asked.current.get(p.id) === key) continue;
      asked.current.set(p.id, key);
      void render({ source: p.photo, quad: p.quad, turns: p.turns, filter, shadows, maxSide: PREVIEW_SIDE, quality: 0.82 }).then((r) => {
        if (asked.current.get(p.id) !== key) return;
        const url = URL.createObjectURL(r.blob);
        setPages((ps) => ps.map((x) => {
          if (x.id !== p.id) return x;
          if (x.preview) URL.revokeObjectURL(x.preview);
          return { ...x, preview: url, shown: key };
        }));
      }).catch(() => {});
    }
  }, [pages, filter, shadows]);

  // The look buttons show the current page in each look: tiny renders
  // (~120 px, a few ms each), redone when the page or the shadow setting
  // changes, not when the look does.
  const [looks, setLooks] = useState<Partial<Record<ScanFilter, string>>>({});
  const lookFor = pages[at];
  const lookKey = lookFor ? `${lookFor.id}|${lookFor.v}|${shadows}` : "";
  useEffect(() => {
    if (!lookFor) return;
    let dead = false;
    const made: string[] = [];
    void (async () => {
      for (const f of FILTERS) {
        const r = await render({ source: lookFor.photo, quad: lookFor.quad, turns: lookFor.turns, filter: f.id, shadows, maxSide: 120, quality: 0.8 }).catch(() => null);
        if (dead || !r) continue;
        const url = URL.createObjectURL(r.blob);
        made.push(url);
        setLooks((l) => ({ ...l, [f.id]: url }));
      }
    })();
    return () => { dead = true; setTimeout(() => made.forEach((u) => URL.revokeObjectURL(u)), 1500); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookKey]);

  const update = useCallback((id: number, patch: Partial<Page>) => {
    setPages((ps) => ps.map((x) => (x.id === id ? { ...x, ...patch, v: x.v + 1 } : x)));
  }, []);

  /** A new page from a photo: corners found by the neural detector. */
  const addPhoto = useCallback(async (photo: ImageBitmap, hint: Quad | null) => {
    const id = nextId++;
    const page: Page = { id, photo, quad: hint ?? insetQuad(photo.width, photo.height, 0.02), found: !!hint, turns: 0, preview: null, v: 0 };
    setPages((ps) => [...ps, page].slice(0, MAX_PAGES));
    const best = await detectBest(photo, hint).catch(() => null);
    const found = best && (!hint || best.found) ? best : hint ? { quad: hint, found: true } : null;
    if (!found?.found) { if (found) update(id, found); return; }
    // Exact on the full photo, so no sliver of desk shows.
    const exact = await refineCorners(photo, found.quad).catch(() => found.quad);
    update(id, { quad: exact, found: true });
  }, [update]);

  const addFiles = useCallback(async (files: File[]) => {
    for (const f of files.filter((x) => x.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp)$/i.test(x.name))) {
      try {
        const raw = await createImageBitmap(f, { imageOrientation: "from-image" } as ImageBitmapOptions);
        const k = Math.min(1, 3000 / Math.max(raw.width, raw.height));
        const photo = k < 1 ? await createImageBitmap(raw, { resizeWidth: Math.round(raw.width * k), resizeHeight: Math.round(raw.height * k), resizeQuality: "high" }) : raw;
        if (photo !== raw) raw.close();
        await addPhoto(photo, null);
      } catch {
        // an image this browser can't read (HEIC outside Safari): skip it
      }
    }
  }, [addPhoto]);

  useEffect(() => {
    if (initialFiles?.length) queueMicrotask(() => void addFiles(initialFiles));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save() {
    if (!pages.length || saving) return;
    setSaving(true);
    try {
      let side = SAVE_SIDE, quality = SAVE_QUALITY;
      for (let tries = 0; tries < 4; tries++) {
        const out = await Promise.all(pages.map((p) => render({ source: p.photo, quad: p.quad, turns: p.turns, filter, shadows, maxSide: side, quality })));
        const jpegs = await Promise.all(out.map(async (r) => ({ jpeg: new Uint8Array(await r.blob.arrayBuffer()), w: r.width, h: r.height })));
        const pdf = jpegsToPdf(jpegs, `${title}.pdf`, { margin: 0 });
        if (pdf.size <= MAX_SCAN_PDF || tries === 3) {
          onDone({ pdf, pages: pages.length, firstPage: out[0].blob });
          return;
        }
        ({ side, quality } = shrinkStep({ side, quality }));
      }
    } finally {
      setSaving(false);
    }
  }

  const close = () => (pages.length ? setAskDiscard(true) : onCancel());

  // Escape: crop → review → camera → close.
  const back = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    back.current = () => {
      if (askDiscard) setAskDiscard(false);
      else if (screen === "crop") setScreen("review");
      else close();
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      e.preventDefault();
      back.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const page = pages[Math.min(at, pages.length - 1)];

  return createPortal(
    <div
      data-scan-ui=""
      data-docket=""
      role="dialog"
      aria-modal="true"
      aria-label="Scan homework"
      className="fixed inset-0 z-[2147483000] flex flex-col overflow-hidden bg-black [font-family:var(--font-inter),ui-sans-serif,system-ui,sans-serif]"
      style={{ pointerEvents: "auto" }}
    >
      {screen === "camera" && (
        <CameraScreen
          pages={pages}
          onCapture={(photo, hint) => void addPhoto(photo, hint)}
          onReview={() => { setAt(Math.max(0, pages.length - 1)); setScreen("review"); }}
          onClose={close}
          onImport={() => importer.current?.click()}
          onBlocked={(why) => (onBlocked ? onBlocked(why) : onCancel())}
        />
      )}
      {screen === "review" && (
        <ReviewScreen
          pages={pages}
          at={at}
          setAt={setAt}
          filter={filter}
          setFilter={setFilter}
          shadows={shadows}
          setShadows={setShadows}
          looks={looks}
          saving={saving}
          loading={!!initialFiles?.length && !pages.length}
          onAddMore={() => setScreen("camera")}
          onImport={() => importer.current?.click()}
          onCrop={() => setScreen("crop")}
          onTurn={() => page && update(page.id, { turns: (page.turns + 1) % 4 })}
          onDelete={() => {
            if (!page) return;
            page.photo.close();
            if (page.preview) URL.revokeObjectURL(page.preview);
            const rest = pages.filter((p) => p.id !== page.id);
            setPages(rest);
            setAt((i) => Math.max(0, Math.min(i, rest.length - 1)));
            if (!rest.length && !initialFiles?.length) setScreen("camera");
          }}
          onSave={() => void save()}
          onClose={close}
        />
      )}
      {screen === "crop" && page && (
        <CropScreen
          key={page.id}
          page={page}
          onCancel={() => setScreen("review")}
          onDone={(quad) => { update(page.id, { quad, found: true }); setScreen("review"); }}
        />
      )}

      <input ref={importer} type="file" accept="image/*" multiple hidden onChange={(e) => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = "";
        if (!files.length) return;
        void addFiles(files).then(() => { setAt(pagesRef.current.length - 1); setScreen("review"); });
      }} />

      <AnimatePresence>
        {askDiscard && (
          <motion.div key="discard" className="absolute inset-0 z-20 flex items-end justify-center bg-black/55 p-4 pb-[calc(var(--sab,0px)+16px)] sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setAskDiscard(false)}>
            <motion.div role="alertdialog" aria-label="Discard the scan?" className="glass w-full max-w-sm rounded-[var(--r-2xl)] p-5 text-center text-foreground shadow-[var(--lg-shadow-4)]" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={SPRING.sheet} onClick={(e) => e.stopPropagation()}>
              <p className="t-title3">Discard {pages.length === 1 ? "this page" : `these ${pages.length} pages`}?</p>
              <p className="t-callout mt-1 text-foreground-muted">Your scan won&apos;t be saved.</p>
              <div className="mt-5 flex gap-2">
                <Button variant="secondary" size="lg" className="flex-1" onClick={() => setAskDiscard(false)}>Keep scanning</Button>
                <Button variant="danger" size="lg" className="flex-1" onClick={onCancel}>Discard</Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------- camera */

function CameraScreen({ pages, onCapture, onReview, onClose, onImport, onBlocked }: {
  pages: Page[];
  onCapture: (photo: ImageBitmap, hint: Quad | null) => void;
  onReview: () => void;
  onClose: () => void;
  onImport: () => void;
  onBlocked: (why: string) => void;
}) {
  const reduce = useReducedMotion();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const poly = useRef<SVGPolygonElement>(null);
  const lockedRef = useRef(false);
  const dots = useRef<(SVGCircleElement | null)[]>([]);
  const [hold, setHold] = useState(0);
  const [status, setStatus] = useState<"start" | "look" | "finding" | "closer" | "hold" | "dark" | "taken" | "move">("start");
  const [auto, setAuto] = useState(true);
  const [flash, setFlash] = useState<Flash>("auto");
  const [torchOn, setTorchOn] = useState(false);
  const [canTorch, setCanTorch] = useState(false);
  const [blink, setBlink] = useState(0);
  const autoRef = useRef(auto);
  const flashRef = useRef(flash);
  useLayoutEffect(() => { autoRef.current = auto; flashRef.current = flash; });
  const torchRef = useRef(false);
  const target = useRef<Quad | null>(null);
  const capture = useRef<(hint: Quad | null) => void>(() => {});
  const busy = useRef(false);

  useLayoutEffect(() => {
    capture.current = (hint) => {
      const v = video.current;
      if (!v || !v.videoWidth || busy.current) return;
      busy.current = true;
      setBlink((b) => b + 1);
      navigator.vibrate?.(12);
      // Sharpness is judged on the page's middle, where the writing is.
      const score = (c: HTMLCanvasElement) => {
        const box = hint ? bounds(hint) : { x: 0, y: 0, w: c.width, h: c.height };
        const k = Math.min(1, 900 / Math.max(box.w, box.h));
        const sw = Math.max(8, Math.round(box.w * 0.6 * k)), sh = Math.max(8, Math.round(box.h * 0.6 * k));
        const t = document.createElement("canvas");
        t.width = sw; t.height = sh;
        const g = t.getContext("2d", { willReadFrequently: true })!;
        g.drawImage(c, box.x + box.w * 0.2, box.y + box.h * 0.2, box.w * 0.6, box.h * 0.6, 0, 0, sw, sh);
        return sharpness(g.getImageData(0, 0, sw, sh).data, sw, sh);
      };
      void grabStill(v, stream.current, score, torchRef.current)
        .then(({ photo, scale }) => onCapture(photo, hint ? scaleQuad(hint, scale) : null))
        .catch(() => createImageBitmap(toCanvas(v, v.videoWidth, v.videoHeight)).then((bmp) => onCapture(bmp, hint)))
        .finally(() => { busy.current = false; });
    };
  });

  // Open the camera.
  useEffect(() => {
    let dead = false;
    void openCamera().then(async (s) => {
      if (dead) return stopCamera(s);
      stream.current = s;
      const v = video.current!;
      v.srcObject = s;
      await v.play().catch(() => {});
      // The picture is live: say so now, not once the page finder has loaded.
      const ready = () => { if (!dead && v.videoWidth) { setSize({ w: v.videoWidth, h: v.videoHeight }); setStatus((st) => (st === "start" ? "look" : st)); } };
      if (v.videoWidth) ready(); else v.addEventListener("loadedmetadata", ready, { once: true });
      setCanTorch(torchSupported(s));
    }).catch((e: unknown) => {
      if (dead) return;
      const name = e instanceof DOMException ? e.name : "";
      onBlocked(name === "NotAllowedError" || name === "SecurityError"
        ? "Docket can't use your camera. Allow it in your browser's site settings, or add photos of your work."
        : "No camera was found. You can add photos of your work instead.");
    });
    return () => { dead = true; void setTorch(stream.current, false); stopCamera(stream.current); stream.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The flash button: on and off now, auto in the loop below.
  useEffect(() => {
    if (flash === "auto") return;
    const want = flash === "on";
    void setTorch(stream.current, want).then((ok) => { if (ok) { torchRef.current = want; setTorchOn(want); } });
  }, [flash, canTorch]);

  // The detection loop: outline, steadiness, light.
  useEffect(() => {
    if (!size) return;
    let dead = false;
    const k = Math.min(1, LIVE_SIDE / Math.max(size.w, size.h));
    const small = document.createElement("canvas");
    small.width = Math.round(size.w * k);
    small.height = Math.round(size.h * k);
    const g = small.getContext("2d", { willReadFrequently: true })!;
    let tracker = newTracker();
    const diag = Math.hypot(size.w, size.h);
    let darkSince = 0;
    let shotThumb: Float32Array | null = null;
    let shotQuad: Quad | null = null;
    let armed = true;
    let differs = 0;
    let lostSince = 0;
    let peak = 0;
    const tick = async () => {
      if (dead) return;
      const v = video.current;
      if (v && v.readyState >= 2) {
        g.drawImage(v, 0, 0, small.width, small.height);
        const light = brightness(g, small.width, small.height);
        const frame = (): ImageData => g.getImageData(0, 0, small.width, small.height);
        const now = performance.now();
        darkSince = light < 70 ? darkSince || now : 0;
        if (flashRef.current === "auto" && torchSupported(stream.current)) {
          const want = autoTorch(torchRef.current, light, darkSince ? now - darkSince : 0);
          if (want !== torchRef.current) { torchRef.current = want; setTorchOn(want); void setTorch(stream.current, want); }
        }
        let q: Quad | null = null;
        try { q = (await detectLive(small))?.quad ?? null; } catch { q = null; }
        if (dead) return;
        const raw = q ? scaleQuad(q, 1 / k) : null;
        // Steadied: smoothed corners, short misses and one-off jumps ridden out.
        tracker = track(tracker, raw, now, diag);
        const full = tracker.quad;
        const sure = isLocked(tracker);
        target.current = full;
        lockedRef.current = sure;
        if (!full) {
          lostSince = lostSince || now;
          if (now - lostSince > 300) armed = true;
          setHold(0);
          setStatus(light < 55 && !torchRef.current ? "dark" : "look");
        } else {
          lostSince = 0;
          const big = share(full, size.w, size.h) >= 0.15;
          // After a capture, wait for a different sheet: different writing, or
          // a sheet that sits clearly elsewhere (lined pages can look alike).
          if (!armed && shotThumb && q) {
            const moved = shotQuad ? movedBy(shotQuad, full) / Math.hypot(size.w, size.h) : 0;
            differs = moved > 0.05 || thumbDistance(shotThumb, pageThumb(frame(), q)) > NEW_PAGE ? differs + 1 : 0;
            if (differs >= 3) armed = true;
          }
          const held = big && sure ? Math.min(1, stillFor(tracker, now) / HOLD_MS) : 0;
          // Focus gate: only take it once this frame is about as sharp as
          // the best seen while holding (focus settled, hand not moving).
          let sharp = true;
          if (held > 0 && q) {
            const b = bounds(q), f = g.getImageData(Math.round(b.x + b.w * 0.2), Math.round(b.y + b.h * 0.2), Math.max(8, Math.round(b.w * 0.6)), Math.max(8, Math.round(b.h * 0.6)));
            const now2 = sharpness(f.data, f.width, f.height);
            peak = decayPeak(peak, now2);
            sharp = sharpEnough(now2, peak);
          } else peak = 0;
          if (!armed) { setHold(0); setStatus("move"); }
          else if (!big) { setHold(0); setStatus("closer"); }
          else if (!sure) { setHold(0); setStatus("finding"); }
          else if (autoRef.current) {
            setHold(held);
            setStatus("hold");
            // Take it on a frame where the page was really seen.
            if (held >= 1 && raw && sharp) {
              capture.current(full);
              shotThumb = q ? pageThumb(frame(), q) : null;
              shotQuad = full;
              differs = 0;
              armed = false;
              tracker = { ...tracker, anchor: null };
              setHold(0);
              setStatus("taken");
            }
          } else { setHold(0); setStatus("hold"); }
        }
      }
      if (!dead) window.setTimeout(() => void tick(), 60);
    };
    void tick();
    return () => { dead = true; };
  }, [size]);

  // The outline glides toward what was detected, drawn straight into the
  // SVG each frame (no re-render), and hides when the page is lost.
  useEffect(() => {
    let raf = 0;
    let cur: Quad | null = null;
    const step = () => {
      const t = target.current;
      cur = t ? (cur ? lerpQuad(cur, t, reduce ? 1 : 0.35) : t) : null;
      const pg = poly.current;
      if (pg) {
        pg.style.opacity = cur ? "1" : "0";
        if (cur) pg.setAttribute("points", pts(cur));
        // Dashed while it's still making sure, solid once it has the page.
        pg.style.strokeDasharray = lockedRef.current ? "none" : `${size ? size.w / 40 : 12} ${size ? size.w / 60 : 8}`;
      }
      dots.current.forEach((d, i) => {
        if (!d) return;
        d.style.opacity = cur ? "1" : "0";
        if (cur) { d.setAttribute("cx", cur[i].x.toFixed(1)); d.setAttribute("cy", cur[i].y.toFixed(1)); }
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [reduce, size]);

  const words: Record<typeof status, string> = {
    start: "Opening the camera…",
    look: "Point at your page",
    finding: "Finding the edges…",
    closer: "Move a little closer",
    hold: auto ? "Hold still" : "Tap the button to scan",
    dark: canTorch ? "Too dark. Turn on the flash" : "Too dark. Find more light",
    taken: "Got it",
    move: pages.length ? "Ready for the next page" : "Point at your page",
  };
  const last = pages.at(-1);
  const ring = 2 * Math.PI * 35;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-[#07080b] text-white">
      {/* Top: close, Auto or Manual, flash. */}
      <div className="relative z-10 flex items-center gap-3 px-4 pb-3 pt-[calc(var(--sat,0px)+10px)]">
        <GlassButton label="Close" onClick={onClose}><X className="size-[18px]" /></GlassButton>
        <div className="flex flex-1 justify-center">
          <div role="radiogroup" aria-label="Taking pages" className="scan-glass flex rounded-full p-1">
            {([true, false] as const).map((a) => (
              <button key={String(a)} type="button" role="radio" aria-checked={auto === a} onClick={() => setAuto(a)} className={cn("relative h-8 rounded-full px-3.5 text-[13px] font-semibold transition-colors", auto === a ? "text-white" : "text-white/65 hover:text-white")}>
                {auto === a && <motion.span layoutId="scan-mode" className="absolute inset-0 rounded-full bg-[var(--accent)] shadow-[var(--lg-shadow-accent)]" transition={reduce ? { duration: 0 } : SPRING.snappy} />}
                <span className="relative">{a ? "Auto" : "Manual"}</span>
              </button>
            ))}
          </div>
        </div>
        {canTorch ? (
          <GlassButton label={`Flash ${flash}`} on={torchOn} onClick={() => setFlash((f) => (f === "auto" ? "on" : f === "on" ? "off" : "auto"))}>
            <span className="relative">
              <Zap className="size-[18px]" />
              {flash === "off" && <span className="absolute left-1/2 top-1/2 h-[2px] w-[22px] -translate-x-1/2 -translate-y-1/2 rotate-45 rounded bg-current" />}
              {flash === "auto" && <span className="absolute -bottom-1.5 -right-2 text-[9px] font-bold">A</span>}
            </span>
          </GlassButton>
        ) : <span className="size-11" aria-hidden />}
      </div>

      {/* The camera's whole picture, rounded, never cropped, with the page
          outline drawn over it in the same box. */}
      <div className="relative grid min-h-0 flex-1 place-items-center px-2 [container-type:size]">
        <div className="relative overflow-hidden rounded-[22px] bg-black" style={{ aspectRatio: size ? `${size.w} / ${size.h}` : "3 / 4", width: size ? `min(100cqw, calc(100cqh * ${size.w} / ${size.h}))` : "min(100cqw, calc(100cqh * 3 / 4))" }}>
          <video ref={video} playsInline muted autoPlay className="absolute inset-0 size-full object-cover" />
          {size && (
            <svg className="pointer-events-none absolute inset-0 size-full" viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="xMidYMid meet" aria-hidden>
              <polygon
                ref={poly}
                points="0,0 0,0 0,0 0,0"
                strokeWidth={Math.max(3, size.w / 240)}
                strokeLinejoin="round"
                style={{ opacity: 0, stroke: "var(--accent)", fill: `color-mix(in srgb, var(--accent) ${status === "hold" && hold > 0 ? 30 : 16}%, transparent)`, transition: "fill 200ms, opacity 180ms" }}
              />
              {[0, 1, 2, 3].map((i) => <circle key={i} ref={(el) => { dots.current[i] = el; }} cx={0} cy={0} r={Math.max(7, size.w / 105)} fill="#fff" strokeWidth={Math.max(2.5, size.w / 300)} style={{ opacity: 0, stroke: "var(--accent)", transition: "opacity 180ms" }} />)}
            </svg>
          )}
          {!size && <div className="absolute inset-0 grid place-items-center"><Loader2 className="size-7 animate-spin text-white/50" /></div>}
          <AnimatePresence>
            {blink > 0 && <motion.div key={blink} className="pointer-events-none absolute inset-0 bg-white" initial={{ opacity: 0.8 }} animate={{ opacity: 0 }} transition={{ duration: 0.35, ease: "easeOut" }} />}
          </AnimatePresence>
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={status} role="status" aria-live="polite" className="scan-glass flex items-center gap-2 truncate rounded-full px-3.5 py-1.5 text-[14px] font-semibold" initial={{ opacity: 0, y: 6, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.98 }} transition={SPRING.snappy}>
                {(status === "hold" || status === "taken") && <span className={cn("size-2 shrink-0 rounded-full bg-[var(--accent)]", status === "hold" && !reduce && "animate-pulse")} />}
                {words[status]}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Bottom: pages so far, the shutter, done. */}
      <div className="relative z-10 grid grid-cols-3 items-center px-6 pb-[calc(var(--sab,0px)+18px)] pt-5">
        <div className="flex items-center justify-start">
          {last ? (
            <button type="button" onClick={onReview} aria-label={`Review ${pages.length} ${pages.length === 1 ? "page" : "pages"}`} className="relative size-14 transition-[scale] active:scale-95">
              {pages.length > 1 && <span className="absolute inset-0 rotate-[7deg] rounded-[12px] bg-white/70 shadow-md" />}
              <AnimatePresence mode="popLayout">
                <motion.span key={last.id} className="absolute inset-0 overflow-hidden rounded-[12px] bg-white shadow-lg ring-2 ring-white" initial={reduce ? { opacity: 0 } : { scale: 1.8, opacity: 0, y: -90 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={SPRING.momentum}>
                  {last.preview ? <img src={last.preview} alt="" className="size-full object-cover object-top" /> : <Loader2 className="m-auto mt-4 size-5 animate-spin text-black/40" />}
                </motion.span>
              </AnimatePresence>
              <span className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--accent)] px-1.5 text-[12px] font-bold text-white shadow-[var(--lg-shadow-accent)] t-num">{pages.length}</span>
            </button>
          ) : (
            <GlassButton label="Add photos" onClick={onImport} big><ImagePlus className="size-6" /></GlassButton>
          )}
        </div>
        <div className="flex justify-center">
          <button type="button" aria-label="Scan this page" onClick={() => capture.current(target.current)} className="relative grid size-[78px] place-items-center rounded-full transition-[scale] active:scale-[0.94]">
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 78 78" aria-hidden>
              <circle cx="39" cy="39" r="35" fill="none" stroke="rgba(255,255,255,0.92)" strokeWidth="4" />
              <circle cx="39" cy="39" r="35" fill="none" strokeWidth="4.5" strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring * (1 - hold)} style={{ stroke: "var(--accent)", transition: hold === 0 ? "none" : "stroke-dashoffset 80ms linear" }} />
            </svg>
            <span className={cn("size-[62px] rounded-full bg-white shadow-[inset_0_-2px_6px_rgba(0,0,0,0.12)] transition-[scale] duration-200", hold > 0 && "scale-[0.88]")} />
          </button>
        </div>
        <div className="flex justify-end">
          <AnimatePresence>
            {pages.length > 0 && (
              <motion.button type="button" onClick={onReview} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={SPRING.snappy} className="glass-tint flex h-11 items-center gap-1 rounded-full pl-4 pr-3 text-[15px] font-semibold text-accent-foreground">
                Done <ChevronRight className="size-4" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

/** A round glass button over the camera. */
function GlassButton({ label, onClick, children, on, big }: { label: string; onClick: () => void; children: React.ReactNode; on?: boolean; big?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} data-on={on ? "" : undefined} className={cn("scan-glass grid shrink-0 place-items-center rounded-full", big ? "size-14" : "size-11")}>
      {children}
    </button>
  );
}

/* ------------------------------------------------------------- review */

function ReviewScreen({ pages, at, setAt, filter, setFilter, shadows, setShadows, looks, saving, loading, onAddMore, onImport, onCrop, onTurn, onDelete, onSave, onClose }: {
  pages: Page[];
  at: number;
  setAt: (i: number) => void;
  filter: ScanFilter;
  setFilter: (f: ScanFilter) => void;
  shadows: number;
  setShadows: (v: number) => void;
  looks: Partial<Record<ScanFilter, string>>;
  saving: boolean;
  loading: boolean;
  onAddMore: () => void;
  onImport: () => void;
  onCrop: () => void;
  onTurn: () => void;
  onDelete: () => void;
  onSave: () => void;
  onClose: () => void;
}) {
  const n = pages.length;
  // Which page is showing; n is the "add a page" card after the last one.
  const [view, setView] = useState(() => Math.min(at, Math.max(0, n - 1)));
  const v = Math.min(view, n);
  const go = useCallback((k: number) => {
    const next = Math.max(0, Math.min(n, k));
    setView(next);
    if (next < n) setAt(next);
  }, [n, setAt]);

  // Arrow keys move between pages (Escape is handled by the scanner).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(v + 1);
      else if (e.key === "ArrowLeft") go(v - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, v]);

  const onPage = v < n;
  return (
    <div className="scan-scene flex min-h-0 flex-1 flex-col text-foreground">
      <header className="flex items-center gap-3 px-4 pb-1 pt-[calc(var(--sat,0px)+10px)]">
        <button type="button" aria-label="Close" onClick={onClose} className="glass-control grid size-10 shrink-0 place-items-center rounded-full"><X className="size-[18px]" /></button>
        <div className="min-w-0 flex-1 text-center">
          <p className="t-headline t-num truncate">{n ? (onPage ? `Page ${v + 1} of ${n}` : "Add a page") : loading ? "Getting your photos ready…" : "No pages yet"}</p>
          {n > 1 && <p className="t-footnote truncate">Swipe, or tap a page below</p>}
        </div>
        <Button size="lg" onClick={onSave} disabled={!n || saving} className="h-10 shrink-0 px-4">
          {saving ? <Loader2 className="animate-spin" /> : <Check strokeWidth={3} />} {saving ? "Saving" : "Save"}
        </Button>
      </header>

      <Pager pages={pages} v={v} go={go} loading={loading} onAddMore={onAddMore} onImport={onImport} want={`${filter}|${shadows}`} />

      {n > 0 && <ThumbStrip pages={pages} v={v} go={go} onAdd={onAddMore} />}

      <Looks value={filter} onChange={setFilter} looks={looks} />
      {/* Always there, greyed for Original, so the tools never jump. */}
      <ShadowSlider value={shadows} onChange={setShadows} disabled={filter === "original"} />

      <nav aria-label="Page tools" className="glass material-chrome mx-3 mb-[calc(var(--sab,0px)+10px)] mt-3 grid grid-cols-4 gap-1 rounded-[var(--r-xl)] p-1.5 sm:mx-auto sm:w-[28rem]">
        <Tool label="Crop" onClick={onCrop} disabled={!onPage}><CropIcon /></Tool>
        <Tool label="Turn" onClick={onTurn} disabled={!onPage}><RotateCcw className="size-5 -scale-x-100" /></Tool>
        <Tool label="Add photos" onClick={onImport}><ImagePlus className="size-5" /></Tool>
        <Tool label="Delete" onClick={() => { onDelete(); go(Math.min(v, n - 2)); }} disabled={!onPage} danger><Trash2 className="size-5" /></Tool>
      </nav>
    </div>
  );
}

/* The four looks as buttons, each showing the current page in that look
   (like Adobe Scan's filter row), so picking one needs no guessing. */
function Looks({ value, onChange, looks }: { value: ScanFilter; onChange: (f: ScanFilter) => void; looks: Partial<Record<ScanFilter, string>> }) {
  return (
    <div role="radiogroup" aria-label="Look of your pages" className="mx-auto grid w-full max-w-md grid-cols-4 gap-2 px-4 pt-3">
      {FILTERS.map((f) => {
        const on = f.id === value;
        return (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => { if (!on) { navigator.vibrate?.(8); onChange(f.id); } }}
            className="group flex flex-col items-center gap-1.5 outline-none"
          >
            <span className={cn("relative block h-[60px] w-full overflow-hidden rounded-[10px] bg-white transition-[box-shadow,transform] duration-200 group-active:scale-95", on ? "shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--accent)]" : "shadow-[0_0_0_.5px_var(--lg-hairline-strong)]")}>
              {looks[f.id] ? <img src={looks[f.id]} alt="" draggable={false} className="scan-page-in pointer-events-none size-full object-cover object-top" /> : <span className="lg-skeleton block size-full !rounded-none" />}
            </span>
            <span className={cn("text-[12px] font-semibold leading-tight transition-colors", on ? "text-accent" : "text-foreground-muted")}>{f.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* "Remove shadows": how much of the uneven light to take out. Moves freely
   and only re-renders the pages once it rests (they take a moment each). */
function ShadowSlider({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled?: boolean }) {
  const [v, setV] = useState(value);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const set = (next: number) => {
    setV(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => onChange(next), 220);
  };
  return (
    <label className={cn("mx-auto mt-1 flex w-full max-w-md items-center gap-3 px-5 transition-opacity duration-200", disabled && "pointer-events-none opacity-35")} aria-disabled={disabled || undefined}>
      <span className="t-footnote shrink-0 font-semibold text-foreground-muted">Remove shadows</span>
      <input
        type="range" min={0} max={100} step={5} value={Math.round(v * 100)} disabled={disabled}
        onChange={(e) => set(Number(e.target.value) / 100)}
        aria-valuetext={`${Math.round(v * 100)}%`}
        className="h-10 min-w-0 flex-1 cursor-pointer accent-[var(--accent)]"
      />
      <span className="t-footnote t-num w-9 shrink-0 text-right text-foreground-muted">{Math.round(v * 100)}%</span>
    </label>
  );
}

/* One page at a time: drag or swipe sideways (works inside windows that lock
   scrolling, unlike a scrolling strip), arrows on a computer. */
function Pager({ pages, v, go, loading, onAddMore, onImport, want }: { pages: Page[]; v: number; go: (k: number) => void; loading: boolean; onAddMore: () => void; onImport: () => void; want: string }) {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const x = useMotionValue(0);
  const n = pages.length;
  const count = n + 1;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!w) return;
    const c = animate(x, -v * w, reduce ? { duration: 0 } : SPRING.default);
    return () => c.stop();
  }, [v, w, x, reduce]);

  if (!n) {
    return (
      <div className="grid min-h-0 flex-1 place-items-center">
        {loading ? <Loader2 className="size-7 animate-spin text-foreground-subtle" /> : <AddCard onAddMore={onAddMore} onImport={onImport} />}
      </div>
    );
  }
  return (
    <div ref={box} className="relative min-h-0 flex-1 overflow-hidden" data-no-sheet-drag="">
      {w > 0 && (
        <motion.div
          className="flex h-full cursor-grab active:cursor-grabbing"
          style={{ x, width: w * count }}
          drag="x"
          dragConstraints={{ left: -(count - 1) * w, right: 0 }}
          dragElastic={0.14}
          dragMomentum={false}
          onDragEnd={(_, info) => {
            const swipe = info.offset.x < -w * 0.18 || info.velocity.x < -350 ? 1 : info.offset.x > w * 0.18 || info.velocity.x > 350 ? -1 : 0;
            const next = Math.max(0, Math.min(count - 1, v + swipe));
            if (next === v) void animate(x, -v * w, SPRING.momentum);
            else go(next);
          }}
        >
          {pages.map((p, k) => (
            // Flex with a fixed height (not a grid cell, whose row grows with
            // the picture): the whole sheet always fits, never cut off.
            <div key={p.id} className="relative flex h-full shrink-0 items-center justify-center px-5 py-3" style={{ width: w }} aria-hidden={k !== v}>
              {p.preview ? (
                <img key={p.preview} src={p.preview} alt={`Page ${k + 1}`} draggable={false} className="scan-page-in pointer-events-none h-auto max-h-full w-auto max-w-full select-none rounded-[6px] bg-white object-contain shadow-[var(--lg-shadow-4)] ring-1 ring-black/5" />
              ) : (
                <div className="lg-skeleton aspect-[8.5/11] max-h-full max-w-full h-[78%] !rounded-[6px]" />
              )}
              {p.preview && p.shown !== `${p.v}|${want}` && (
                <span className="glass-control t-footnote pointer-events-none absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold text-foreground">
                  <Loader2 className="size-3.5 animate-spin" /> Applying
                </span>
              )}
            </div>
          ))}
          <div className="grid h-full shrink-0 place-items-center px-6 py-4" style={{ width: w }}>
            <AddCard onAddMore={onAddMore} onImport={onImport} />
          </div>
        </motion.div>
      )}
      <div className="pointer-events-none absolute inset-y-0 left-3 right-3 hidden items-center justify-between [@media(hover:hover)_and_(pointer:fine)]:flex">
        <button type="button" aria-label="Previous page" onClick={() => go(v - 1)} disabled={v === 0} className="glass-control pointer-events-auto grid size-11 place-items-center rounded-full disabled:opacity-0"><ChevronLeft className="size-5" /></button>
        <button type="button" aria-label="Next page" onClick={() => go(v + 1)} disabled={v >= n} className="glass-control pointer-events-auto grid size-11 place-items-center rounded-full disabled:opacity-0"><ChevronRight className="size-5" /></button>
      </div>
    </div>
  );
}

function AddCard({ onAddMore, onImport }: { onAddMore: () => void; onImport: () => void }) {
  return (
    <div className="glass flex aspect-[8.5/11] h-[68%] max-h-[420px] flex-col items-center justify-center gap-4 rounded-[var(--r-xl)] p-5 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-[var(--accent-soft)] text-accent"><Plus className="size-7" /></span>
      <div>
        <p className="t-headline">Add a page</p>
        <p className="t-footnote mt-0.5">Scan another, or add photos</p>
      </div>
      <div className="flex flex-col gap-2 self-stretch">
        <Button onClick={onAddMore}>Scan a page</Button>
        <Button variant="secondary" onClick={onImport}>Add photos</Button>
      </div>
    </div>
  );
}

/** Every page as a thumbnail: tap one to see it. Slides when there are many. */
function ThumbStrip({ pages, v, go, onAdd }: { pages: Page[]; v: number; go: (k: number) => void; onAdd: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const dragged = useRef(false);
  const STEP = 50; // 42 px thumb + 8 px gap

  // Keep the current page in view.
  useEffect(() => {
    const b = box.current, r = row.current;
    if (!b || !r) return;
    const min = Math.min(0, b.clientWidth - r.scrollWidth);
    const want = b.clientWidth / 2 - (v * STEP + 21) - 16;
    const c = animate(x, Math.max(min, Math.min(0, want)), SPRING.snappy);
    return () => c.stop();
  }, [v, pages.length, x]);

  return (
    <div ref={box} className="relative overflow-hidden pt-2" data-no-sheet-drag="">
      <motion.div
        ref={row}
        className="flex w-max gap-2 px-4 py-1.5"
        style={{ x, marginInline: "auto" }}
        drag="x"
        dragConstraints={box}
        dragElastic={0.1}
        onDragStart={() => { dragged.current = true; }}
        onDragEnd={() => { setTimeout(() => { dragged.current = false; }, 0); }}
      >
        {pages.map((p, k) => (
          <button
            key={p.id}
            type="button"
            aria-label={`Page ${k + 1}`}
            aria-current={k === v ? "true" : undefined}
            onClick={() => { if (!dragged.current) go(k); }}
            className={cn("relative h-[56px] w-[42px] shrink-0 overflow-hidden rounded-[8px] bg-white transition-[scale,opacity,box-shadow] duration-200", k === v ? "opacity-100 shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--accent)]" : "opacity-70 shadow-[0_0_0_.5px_var(--lg-hairline-strong)] hover:opacity-100")}
          >
            {p.preview ? <img src={p.preview} alt="" draggable={false} className="pointer-events-none size-full object-cover object-top" /> : <span className="lg-skeleton block size-full !rounded-none" />}
            <span className="t-num absolute bottom-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-black/60 px-1 text-[10px] font-semibold leading-none text-white">{k + 1}</span>
          </button>
        ))}
        <button type="button" aria-label="Add a page" onClick={() => { if (!dragged.current) onAdd(); }} className="glass-control grid h-[56px] w-[42px] shrink-0 place-items-center rounded-[8px] text-accent">
          <Plus className="size-5" />
        </button>
      </motion.div>
    </div>
  );
}

function Tool({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cn("flex flex-col items-center gap-1 rounded-[var(--r-md)] py-2 text-[11px] font-semibold transition-colors hover:bg-[var(--lg-fill-platter)] active:bg-[var(--lg-fill-platter)] disabled:opacity-35", danger ? "text-[var(--danger)]" : "text-foreground")}>
      {children}
      {label}
    </button>
  );
}

function CropIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 2v14a2 2 0 0 0 2 2h14" /><path d="M18 22V8a2 2 0 0 0-2-2H2" />
    </svg>
  );
}

/* --------------------------------------------------------------- crop */

function CropScreen({ page, onCancel, onDone }: { page: Page; onCancel: () => void; onDone: (q: Quad) => void }) {
  const [quad, setQuad] = useState<Quad>(page.quad);
  const [drag, setDrag] = useState<number | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const { width: W, height: H } = page.photo;

  useEffect(() => {
    const c = toCanvas(page.photo, W, H);
    let u: string | null = null;
    c.toBlob((b) => { if (b) { u = URL.createObjectURL(b); setUrl(u); } }, "image/jpeg", 0.85);
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [page.photo, W, H]);

  /** Screen point → photo point (the photo is contained in the box). */
  const toPhoto = (cx: number, cy: number): Pt => {
    const r = box.current!.getBoundingClientRect();
    const k = Math.min(r.width / W, r.height / H);
    const ox = r.left + (r.width - W * k) / 2, oy = r.top + (r.height - H * k) / 2;
    return { x: Math.max(0, Math.min(W, (cx - ox) / k)), y: Math.max(0, Math.min(H, (cy - oy) / k)) };
  };
  const loupe = drag !== null ? quad[drag] : null;
  const handle = Math.max(W, H) / 38;

  return (
    <div className="scan-scene flex min-h-0 flex-1 flex-col text-foreground">
      <header className="flex items-center gap-3 px-4 pb-1 pt-[calc(var(--sat,0px)+10px)]">
        <button type="button" aria-label="Back" onClick={onCancel} className="glass-control grid size-10 shrink-0 place-items-center rounded-full"><ArrowLeft className="size-[18px]" /></button>
        <div className="min-w-0 flex-1 text-center">
          <p className="t-headline truncate">Adjust the corners</p>
          <p className="t-footnote truncate">Drag the circles to the page</p>
        </div>
        <Button size="lg" onClick={() => onDone(quad)} className="h-10 shrink-0 px-4"><Check strokeWidth={3} /> Done</Button>
      </header>
      <div ref={box} className="relative min-h-0 flex-1 touch-none select-none p-6" data-no-sheet-drag=""
        onPointerMove={(e) => { if (drag === null) return; const p = toPhoto(e.clientX, e.clientY); setQuad((q) => q.map((c, i) => (i === drag ? p : c)) as Quad); }}
        onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}
      >
        {url && (
          <svg className="size-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
            <image href={url} width={W} height={H} />
            <path d={`M0 0H${W}V${H}H0Z M${pts(quad).split(" ").join(" L")}Z`} fill="rgba(0,0,0,0.5)" fillRule="evenodd" />
            <polygon points={pts(quad)} fill="none" strokeWidth={handle / 4} strokeLinejoin="round" style={{ stroke: "var(--accent)" }} />
            {quad.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={handle} fill="rgba(255,255,255,0.96)" strokeWidth={handle / 4}
                style={{ cursor: "grab", stroke: "var(--accent)" }}
                onPointerDown={(e) => { (e.currentTarget.ownerSVGElement?.parentElement as HTMLElement | null)?.setPointerCapture?.(e.pointerId); setDrag(i); }}
              />
            ))}
          </svg>
        )}
        {loupe && url && <Loupe url={url} at={loupe} W={W} H={H} box={box} />}
      </div>
      <div className="flex justify-center gap-2 px-4 pb-[calc(var(--sab,0px)+14px)] pt-2">
        <Button variant="secondary" size="lg" onClick={() => setQuad(page.quad)}>Reset</Button>
        <Button variant="secondary" size="lg" onClick={() => setQuad(insetQuad(W, H, 0))}>Whole photo</Button>
      </div>
    </div>
  );
}

/** A magnifier above the finger while dragging a corner. */
function Loupe({ url, at, W, H, box }: { url: string; at: Pt; W: number; H: number; box: React.RefObject<HTMLDivElement | null> }) {
  const r = box.current?.getBoundingClientRect();
  const geo = useMemo(() => {
    if (!r) return null;
    const k = Math.min(r.width / W, r.height / H);
    const ox = (r.width - W * k) / 2, oy = (r.height - H * k) / 2;
    return { k, x: ox + at.x * k, y: oy + at.y * k };
  }, [r, W, H, at]);
  if (!geo) return null;
  const Z = 2.5, S = 104;
  return (
    <div className="pointer-events-none absolute overflow-hidden rounded-full border-[3px] border-white shadow-xl" style={{
      width: S, height: S, left: geo.x - S / 2, top: Math.max(0, geo.y - S - 36),
      backgroundImage: `url(${url})`, backgroundRepeat: "no-repeat",
      backgroundSize: `${W * geo.k * Z}px ${H * geo.k * Z}px`,
      backgroundPosition: `${S / 2 - at.x * geo.k * Z}px ${S / 2 - at.y * geo.k * Z}px`,
    }}>
      <span className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--accent)]" />
    </div>
  );
}
