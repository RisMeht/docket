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
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Check, ImagePlus, Loader2, Plus, RotateCcw, Trash2, X, Zap } from "@/components/icons";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { autoTorch, brightness, openCamera, setTorch, stopCamera, torchSupported, type Flash } from "@/lib/scan/camera";
import { detectBest, detectLive, share, warmEngine } from "@/lib/scan/engine";
import { render } from "@/lib/scan/darkroom";
import { DEFAULT_FILTER, FILTERS, type ScanFilter } from "@/lib/scan/enhance";
import { insetQuad, steady, type Pt, type Quad } from "@/lib/scan/geometry";
import { NEW_PAGE, pageThumb, thumbDistance } from "@/lib/scan/same-page";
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
  /** Bumped on every change, so stale renders are dropped. */
  v: number;
};

const HOLD_MS = 900;
const LIVE_SIDE = 480;
const PREVIEW_SIDE = 1400;
const MAX_PAGES = 30;

let nextId = 1;
const scaleQuad = (q: Quad, k: number): Quad => q.map((p) => ({ x: p.x * k, y: p.y * k })) as Quad;
const lerpQuad = (a: Quad, b: Quad, t: number): Quad => a.map((p, i) => ({ x: p.x + (b[i].x - p.x) * t, y: p.y + (b[i].y - p.y) * t })) as Quad;
/** How far an outline moved: the average distance its corners went. */
const movedBy = (a: Quad, b: Quad) => a.reduce((s, p, i) => s + Math.hypot(p.x - b[i].x, p.y - b[i].y), 0) / 4;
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
      const key = `${p.v}|${filter}`;
      if (asked.current.get(p.id) === key) continue;
      asked.current.set(p.id, key);
      void render({ source: p.photo, quad: p.quad, turns: p.turns, filter, maxSide: PREVIEW_SIDE, quality: 0.82 }).then((r) => {
        if (asked.current.get(p.id) !== key) return;
        const url = URL.createObjectURL(r.blob);
        setPages((ps) => ps.map((x) => {
          if (x.id !== p.id) return x;
          if (x.preview) URL.revokeObjectURL(x.preview);
          return { ...x, preview: url };
        }));
      }).catch(() => {});
    }
  }, [pages, filter]);

  const update = useCallback((id: number, patch: Partial<Page>) => {
    setPages((ps) => ps.map((x) => (x.id === id ? { ...x, ...patch, v: x.v + 1 } : x)));
  }, []);

  /** A new page from a photo: corners found by the neural detector. */
  const addPhoto = useCallback(async (photo: ImageBitmap, hint: Quad | null) => {
    const id = nextId++;
    const page: Page = { id, photo, quad: hint ?? insetQuad(photo.width, photo.height, 0.02), found: !!hint, turns: 0, preview: null, v: 0 };
    setPages((ps) => [...ps, page].slice(0, MAX_PAGES));
    const best = await detectBest(photo, hint).catch(() => null);
    if (best && (!hint || best.found)) update(id, { quad: best.quad, found: best.found });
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
      let side = 2000, quality = 0.8;
      for (let tries = 0; tries < 4; tries++) {
        const out = await Promise.all(pages.map((p) => render({ source: p.photo, quad: p.quad, turns: p.turns, filter, maxSide: side, quality })));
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
      className="fixed inset-0 z-[2147483000] flex flex-col overflow-hidden bg-black text-white [font-family:var(--font-inter),ui-sans-serif,system-ui,sans-serif]"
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
            <motion.div className="w-full max-w-sm rounded-[24px] bg-[#1c1c1e] p-5 text-center shadow-2xl" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 16, opacity: 0 }} transition={SPRING.sheet} onClick={(e) => e.stopPropagation()}>
              <p className="text-[17px] font-semibold">Discard {pages.length === 1 ? "this page" : `these ${pages.length} pages`}?</p>
              <p className="mt-1 text-[14px] text-white/60">Your scan won&apos;t be saved.</p>
              <div className="mt-5 flex gap-2">
                <button type="button" onClick={() => setAskDiscard(false)} className="h-11 flex-1 rounded-full bg-white/12 text-[15px] font-semibold">Keep scanning</button>
                <button type="button" onClick={onCancel} className="h-11 flex-1 rounded-full bg-[#ff453a] text-[15px] font-semibold">Discard</button>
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
  const dots = useRef<(SVGCircleElement | null)[]>([]);
  const [hold, setHold] = useState(0);
  const [status, setStatus] = useState<"start" | "look" | "closer" | "hold" | "dark" | "taken" | "move">("start");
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

  useLayoutEffect(() => {
    capture.current = (hint) => {
      const v = video.current;
      if (!v || !v.videoWidth) return;
      const c = toCanvas(v, v.videoWidth, v.videoHeight);
      setBlink((b) => b + 1);
      navigator.vibrate?.(12);
      void createImageBitmap(c).then((bmp) => onCapture(bmp, hint));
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
      const ready = () => { if (!dead && v.videoWidth) setSize({ w: v.videoWidth, h: v.videoHeight }); };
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
    let last: Quad | null = null;
    let steadySince = 0;
    let darkSince = 0;
    let shotThumb: Float32Array | null = null;
    let shotQuad: Quad | null = null;
    let armed = true;
    let differs = 0;
    let lostSince = 0;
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
        const full = q ? scaleQuad(q, 1 / k) : null;
        target.current = full;
        if (!full) {
          lostSince = lostSince || now;
          if (now - lostSince > 300) armed = true;
          steadySince = 0;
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
          if (big && steady(last, full, size.w, 0.025)) steadySince = steadySince || now;
          else steadySince = 0;
          const held = steadySince ? Math.min(1, (now - steadySince) / HOLD_MS) : 0;
          if (!armed) { setHold(0); setStatus("move"); }
          else if (!big) { setHold(0); setStatus("closer"); }
          else if (autoRef.current) {
            setHold(held);
            setStatus("hold");
            if (held >= 1) {
              capture.current(full);
              shotThumb = q ? pageThumb(frame(), q) : null;
              shotQuad = full;
              differs = 0;
              armed = false;
              steadySince = 0;
              setHold(0);
              setStatus("taken");
            }
          } else { setHold(0); setStatus("hold"); }
        }
        last = full;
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
    closer: "Move closer",
    hold: auto ? "Hold still" : "Tap to scan",
    dark: canTorch ? "Too dark. Turn on the flash" : "Too dark. Find more light",
    taken: "Got it",
    move: pages.length ? "Next page" : "Point at your page",
  };
  const last = pages.at(-1);
  const ring = 2 * Math.PI * 35;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-black">
      {/* Top bar: close, flash, auto. */}
      <div className="relative z-10 flex items-center gap-2 px-4 pb-2 pt-[calc(var(--sat,0px)+10px)]">
        <RoundButton label="Close" onClick={onClose}><X className="size-5" /></RoundButton>
        <div className="flex-1" />
        {canTorch && (
          <RoundButton label={`Flash: ${flash}`} active={torchOn} onClick={() => setFlash((f) => (f === "auto" ? "on" : f === "on" ? "off" : "auto"))}>
            <span className="relative">
              <Zap className="size-5" />
              {flash === "off" && <span className="absolute left-1/2 top-1/2 h-[2px] w-6 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded bg-current" />}
              {flash === "auto" && <span className="absolute -bottom-1 -right-2 text-[9px] font-bold">A</span>}
            </span>
          </RoundButton>
        )}
        <button type="button" onClick={() => setAuto((a) => !a)} aria-pressed={auto} className={cn("h-10 rounded-full px-3.5 text-[13px] font-semibold transition-colors", auto ? "bg-white text-black" : "bg-white/15 text-white")}>
          {auto ? "Auto" : "Manual"}
        </button>
      </div>

      {/* The camera's whole picture (letterboxed, never cropped), with the
          page outline drawn over it in the same box. */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video ref={video} playsInline muted autoPlay className="absolute inset-0 size-full object-contain" />
        {size && (
          <svg className="pointer-events-none absolute inset-0 size-full" viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="xMidYMid meet" aria-hidden>
            <polygon
              ref={poly}
              points="0,0 0,0 0,0 0,0"
              fill={status === "hold" && hold > 0 ? "rgba(91,158,255,0.28)" : "rgba(91,158,255,0.16)"}
              stroke="#5b9eff"
              strokeWidth={Math.max(3, size.w / 260)}
              strokeLinejoin="round"
              style={{ opacity: 0, transition: "fill 200ms, opacity 180ms" }}
            />
            {[0, 1, 2, 3].map((i) => <circle key={i} ref={(el) => { dots.current[i] = el; }} cx={0} cy={0} r={Math.max(7, size.w / 110)} fill="#fff" stroke="#5b9eff" strokeWidth={Math.max(2.5, size.w / 320)} style={{ opacity: 0, transition: "opacity 180ms" }} />)}
          </svg>
        )}
        <AnimatePresence>
          {blink > 0 && <motion.div key={blink} className="pointer-events-none absolute inset-0 bg-white" initial={{ opacity: 0.85 }} animate={{ opacity: 0 }} transition={{ duration: 0.35, ease: "easeOut" }} />}
        </AnimatePresence>
        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={status} role="status" aria-live="polite" className="truncate rounded-full bg-black/55 px-3.5 py-1.5 text-[14px] font-semibold backdrop-blur-md" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={SPRING.snappy}>
              {words[status]}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom: pages so far, shutter, done. */}
      <div className="relative z-10 grid grid-cols-3 items-center px-6 pb-[calc(var(--sab,0px)+18px)] pt-4">
        <div className="flex items-center justify-start gap-3">
          {last ? (
            <button type="button" onClick={onReview} aria-label={`Review ${pages.length} ${pages.length === 1 ? "page" : "pages"}`} className="relative">
              <AnimatePresence mode="popLayout">
                <motion.span key={last.id} className="block size-14 overflow-hidden rounded-[12px] border-2 border-white bg-white shadow-lg" initial={{ scale: 1.6, opacity: 0, y: -60 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={SPRING.momentum}>
                  {last.preview ? <img src={last.preview} alt="" className="size-full object-cover" /> : <Loader2 className="m-auto mt-4 size-5 animate-spin text-black/40" />}
                </motion.span>
              </AnimatePresence>
              <span className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#5b9eff] px-1.5 text-[12px] font-bold tabular-nums">{pages.length}</span>
            </button>
          ) : (
            <RoundButton label="Add photos" onClick={onImport} big><ImagePlus className="size-6" /></RoundButton>
          )}
        </div>
        <div className="flex justify-center">
          <button type="button" aria-label="Scan this page" onClick={() => capture.current(target.current)} className="relative grid size-[78px] place-items-center rounded-full active:scale-95 transition-transform">
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 78 78" aria-hidden>
              <circle cx="39" cy="39" r="35" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="4" />
              <circle cx="39" cy="39" r="35" fill="none" stroke="#5b9eff" strokeWidth="4.5" strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring * (1 - hold)} style={{ transition: hold === 0 ? "none" : "stroke-dashoffset 80ms linear" }} />
            </svg>
            <span className={cn("size-[62px] rounded-full bg-white transition-transform", hold > 0 && "scale-90")} />
          </button>
        </div>
        <div className="flex justify-end">
          {pages.length > 0 && (
            <motion.button type="button" onClick={onReview} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={SPRING.snappy} className="flex h-11 items-center gap-1.5 rounded-full bg-white px-4 text-[15px] font-semibold text-black">
              Done <Check className="size-4" strokeWidth={3} />
            </motion.button>
          )}
        </div>
      </div>
    </div>
  );
}

function RoundButton({ label, onClick, children, active, big }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean; big?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={cn("grid shrink-0 place-items-center rounded-full backdrop-blur-md transition-colors active:scale-95", big ? "size-14" : "size-10", active ? "bg-[#ffd60a] text-black" : "bg-black/45 text-white hover:bg-black/60")}>
      {children}
    </button>
  );
}

/* ------------------------------------------------------------- review */

function ReviewScreen({ pages, at, setAt, filter, setFilter, saving, loading, onAddMore, onImport, onCrop, onTurn, onDelete, onSave, onClose }: {
  pages: Page[];
  at: number;
  setAt: (i: number) => void;
  filter: ScanFilter;
  setFilter: (f: ScanFilter) => void;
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
  const strip = useRef<HTMLDivElement>(null);
  const i = Math.min(at, Math.max(0, pages.length - 1));

  // Swiping the pages sets the current one; tapping a dot scrolls to it.
  const onScroll = () => {
    const el = strip.current;
    if (!el) return;
    const n = Math.round(el.scrollLeft / el.clientWidth);
    if (n !== i && n >= 0 && n < pages.length) setAt(n);
  };
  useLayoutEffect(() => {
    const el = strip.current;
    if (el && Math.round(el.scrollLeft / el.clientWidth) !== i) el.scrollTo({ left: i * el.clientWidth });
  }, [i, pages.length]);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#111]">
      <div className="flex items-center gap-2 px-4 pb-2 pt-[calc(var(--sat,0px)+12px)]">
        <RoundButton label="Close" onClick={onClose}><X className="size-5" /></RoundButton>
        <p className="flex-1 text-center text-[16px] font-semibold tabular-nums">
          {pages.length ? `Page ${i + 1} of ${pages.length}` : loading ? "Getting your photos ready…" : "No pages"}
        </p>
        <button type="button" onClick={onSave} disabled={!pages.length || saving} className="flex h-10 items-center gap-1.5 rounded-full bg-[#5b9eff] px-4 text-[15px] font-semibold text-white disabled:opacity-50">
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" strokeWidth={3} />} {saving ? "Saving" : "Save"}
        </button>
      </div>

      <div ref={strip} onScroll={onScroll} className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden [scrollbar-width:none]" data-no-sheet-drag="">
        {pages.length === 0 && (
          <div className="grid w-full shrink-0 place-items-center">{loading ? <Loader2 className="size-7 animate-spin text-white/50" /> : null}</div>
        )}
        {pages.map((p) => (
          <div key={p.id} className="grid w-full shrink-0 snap-center place-items-center p-5">
            {p.preview ? (
              <img src={p.preview} alt={`Page ${pages.indexOf(p) + 1}`} className="max-h-full max-w-full rounded-[6px] bg-white object-contain shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)]" draggable={false} />
            ) : (
              <div className="grid aspect-[8.5/11] h-[70%] place-items-center rounded-[6px] bg-white/8"><Loader2 className="size-6 animate-spin text-white/50" /></div>
            )}
          </div>
        ))}
        <div className="grid w-full shrink-0 snap-center place-items-center p-5">
          <button type="button" onClick={onAddMore} className="flex aspect-[8.5/11] h-[60%] flex-col items-center justify-center gap-2 rounded-[10px] border-2 border-dashed border-white/25 text-[15px] font-semibold text-white/80">
            <Plus className="size-7" /> Add a page
          </button>
        </div>
      </div>

      {pages.length > 1 && (
        <div className="flex justify-center gap-1.5 pb-2">
          {pages.map((p, n) => <button key={p.id} type="button" aria-label={`Page ${n + 1}`} onClick={() => setAt(n)} className={cn("h-1.5 rounded-full transition-all", n === i ? "w-5 bg-white" : "w-1.5 bg-white/35")} />)}
        </div>
      )}

      {/* Filters: the look for every page. */}
      <div className="flex justify-center gap-2 overflow-x-auto px-4 pb-3 pt-1 [scrollbar-width:none]">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" onClick={() => setFilter(f.id)} aria-pressed={filter === f.id} className={cn("h-9 shrink-0 rounded-full px-4 text-[14px] font-semibold transition-colors", filter === f.id ? "bg-white text-black" : "bg-white/10 text-white/85 hover:bg-white/15")}>
            {f.label}
          </button>
        ))}
      </div>

      {/* Tools for the current page. */}
      <div className="grid grid-cols-5 gap-1 border-t border-white/10 px-3 pb-[calc(var(--sab,0px)+10px)] pt-2">
        <Tool label="Add page" onClick={onAddMore}><Plus className="size-5" /></Tool>
        <Tool label="Crop" onClick={onCrop} disabled={!pages.length}><CropIcon /></Tool>
        <Tool label="Turn" onClick={onTurn} disabled={!pages.length}><RotateCcw className="size-5 -scale-x-100" /></Tool>
        <Tool label="Photos" onClick={onImport}><ImagePlus className="size-5" /></Tool>
        <Tool label="Delete" onClick={onDelete} disabled={!pages.length}><Trash2 className="size-5" /></Tool>
      </div>
    </div>
  );
}

function Tool({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="flex flex-col items-center gap-1 rounded-[12px] py-1.5 text-[11px] font-medium text-white/85 transition-colors hover:bg-white/8 active:bg-white/12 disabled:opacity-35">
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
    <div className="flex min-h-0 flex-1 flex-col bg-[#111]">
      <div className="flex items-center gap-2 px-4 pb-2 pt-[calc(var(--sat,0px)+12px)]">
        <RoundButton label="Back" onClick={onCancel}><ArrowLeft className="size-5" /></RoundButton>
        <p className="flex-1 text-center text-[16px] font-semibold">Drag the corners</p>
        <button type="button" onClick={() => onDone(quad)} className="flex h-10 items-center gap-1.5 rounded-full bg-[#5b9eff] px-4 text-[15px] font-semibold">
          <Check className="size-4" strokeWidth={3} /> Done
        </button>
      </div>
      <div ref={box} className="relative min-h-0 flex-1 touch-none select-none p-6" data-no-sheet-drag=""
        onPointerMove={(e) => { if (drag === null) return; const p = toPhoto(e.clientX, e.clientY); setQuad((q) => q.map((c, i) => (i === drag ? p : c)) as Quad); }}
        onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}
      >
        {url && (
          <svg className="size-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
            <image href={url} width={W} height={H} />
            <path d={`M0 0H${W}V${H}H0Z M${pts(quad).split(" ").join(" L")}Z`} fill="rgba(0,0,0,0.5)" fillRule="evenodd" />
            <polygon points={pts(quad)} fill="none" stroke="#5b9eff" strokeWidth={handle / 4} strokeLinejoin="round" />
            {quad.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={handle} fill="rgba(255,255,255,0.95)" stroke="#5b9eff" strokeWidth={handle / 4}
                style={{ cursor: "grab" }}
                onPointerDown={(e) => { (e.currentTarget.ownerSVGElement?.parentElement as HTMLElement | null)?.setPointerCapture?.(e.pointerId); setDrag(i); }}
              />
            ))}
          </svg>
        )}
        {loupe && url && <Loupe url={url} at={loupe} W={W} H={H} box={box} />}
      </div>
      <div className="flex justify-center gap-2 px-4 pb-[calc(var(--sab,0px)+14px)] pt-2">
        <button type="button" onClick={() => setQuad(page.quad)} className="h-10 rounded-full bg-white/10 px-4 text-[14px] font-semibold">Reset</button>
        <button type="button" onClick={() => setQuad(insetQuad(W, H, 0))} className="h-10 rounded-full bg-white/10 px-4 text-[14px] font-semibold">Whole photo</button>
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
      <span className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#5b9eff]" />
    </div>
  );
}
