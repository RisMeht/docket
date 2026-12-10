"use client";
import { useEffect, useRef, useState } from "react";
import { X, ImagePlus, Loader2 } from "@/components/icons";
import { detectLive } from "@/lib/scan/scanic";
import type { Quad } from "@/lib/scan/geometry";
import { cn } from "@/lib/utils";

const PROBE = 480; // the small copy of each frame the detector looks at
const HOLD_MS = 900; // how long the page must sit still before auto capture
const STILL = 0.025; // "still" = no corner moved more than this share of the frame
const MAX_SIDE = 2600; // the kept photo

const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* no haptics */ } };
const spread = (a: Quad, b: Quad, diag: number) => Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y))) / diag;

/**
 * The live viewfinder, after ML Kit's and the iPhone's own scanner: the page
 * is outlined as you aim, and once it holds still for a moment the photo is
 * taken on its own (Auto), or with the shutter (Manual). The camera stays
 * open for the next page; the stack in the corner goes to the review.
 */
export function LiveCamera({ count, lastThumb, onShot, onClose, onDone, onImport, onNoCamera }: {
  count: number;
  lastThumb?: string;
  onShot: (photo: HTMLCanvasElement, hint: Quad | null) => void;
  onClose: () => void;
  onDone: () => void;
  onImport: () => void;
  onNoCamera: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [quad, setQuad] = useState<Quad | null>(null);
  const [state, setState] = useState<"starting" | "live" | "denied">("starting");
  const [auto, setAuto] = useState(() => { try { return localStorage.getItem("docket.scanAuto") !== "0"; } catch { return true; } });
  const [holding, setHolding] = useState(false);
  const [flash, setFlash] = useState(0);
  const autoRef = useRef(auto);
  useEffect(() => { autoRef.current = auto; try { localStorage.setItem("docket.scanAuto", auto ? "1" : "0"); } catch { /* fine */ } }, [auto]);
  const shotRef = useRef<(hint: Quad | null) => void>(() => {});

  // Camera on while this view is open, off the moment it closes.
  useEffect(() => {
    let stream: MediaStream | null = null;
    let dead = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera");
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
        if (dead) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play().catch(() => {});
        const ready = () => { if (v.videoWidth) { setSize({ w: v.videoWidth, h: v.videoHeight }); setState("live"); } };
        if (v.videoWidth) ready(); else v.addEventListener("loadedmetadata", ready, { once: true });
      } catch {
        if (!dead) setState("denied");
      }
    })();
    return () => { dead = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  // Follow the page: a small frame every ~120ms, one at a time.
  useEffect(() => {
    if (state !== "live" || !size) return;
    const v = video.current!;
    const k = PROBE / Math.max(size.w, size.h);
    const probe = document.createElement("canvas");
    probe.width = Math.round(size.w * k); probe.height = Math.round(size.h * k);
    const g = probe.getContext("2d", { willReadFrequently: true })!;
    const diag = Math.hypot(size.w, size.h);
    let stop = false, timer = 0;
    let shown: Quad | null = null, anchor: Quad | null = null, since = 0, cooldownUntil = 0, armed = true, misses = 0;
    const tick = async () => {
      if (stop) return;
      const t0 = performance.now();
      g.drawImage(v, 0, 0, probe.width, probe.height);
      let q: Quad | null = null;
      try { q = await detectLive(probe); } catch { q = null; }
      if (stop) return;
      const now = performance.now();
      if (q) {
        misses = 0;
        const full = q.map((p) => ({ x: p.x / k, y: p.y / k })) as Quad;
        // Glide toward the new outline instead of jumping.
        shown = shown && spread(shown, full, diag) < 0.12 ? (shown.map((p, i) => ({ x: p.x + (full[i].x - p.x) * 0.6, y: p.y + (full[i].y - p.y) * 0.6 })) as Quad) : full;
        setQuad(shown);
        // After a capture, wait for the page to change before the next one.
        if (!armed && anchor && spread(anchor, full, diag) > 0.15) armed = true;
        if (!anchor || spread(anchor, full, diag) > STILL) { anchor = full; since = now; }
        const still = now - since;
        setHolding(autoRef.current && armed && still > 250);
        if (autoRef.current && armed && still >= HOLD_MS && now > cooldownUntil) {
          armed = false; cooldownUntil = now + 1500;
          shotRef.current(full);
        }
      } else if (++misses >= 3) {
        shown = null; anchor = null; armed = true;
        setQuad(null); setHolding(false);
      }
      timer = window.setTimeout(() => void tick(), Math.max(30, 120 - (performance.now() - t0)));
    };
    void tick();
    return () => { stop = true; clearTimeout(timer); };
  }, [state, size]);

  useEffect(() => {
    shotRef.current = (hint: Quad | null) => {
      const v = video.current;
      if (!v || !v.videoWidth) return;
      const k = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
      c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
      buzz(14);
      setFlash((n) => n + 1);
      onShot(c, hint ? (hint.map((p) => ({ x: p.x * k, y: p.y * k })) as Quad) : null);
    };
  });

  const label = state === "denied" ? null : !quad ? "Looking for a page…" : holding ? "Hold still…" : auto ? "Page found" : "Tap the shutter";
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video ref={video} playsInline muted autoPlay className="absolute inset-0 size-full object-cover" />
        {size && quad && (
          <svg viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
            <polygon
              points={quad.map((p) => `${p.x},${p.y}`).join(" ")}
              fill={holding ? "rgb(56 189 248 / .28)" : "rgb(56 189 248 / .16)"}
              stroke="#38bdf8"
              strokeWidth={Math.max(size.w, size.h) / 220}
              strokeLinejoin="round"
              style={{ transition: "fill 200ms ease" }}
            />
          </svg>
        )}
        {flash > 0 && <span key={flash} className="scan-flash pointer-events-none absolute inset-0 bg-white" aria-hidden />}
        {state === "starting" && <span className="absolute inset-0 grid place-items-center"><Loader2 className="size-8 animate-spin text-white/60" /></span>}
        {state === "denied" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center">
            <p className="text-[15px] text-white/75">The live camera isn&apos;t available here. Take a photo instead and Docket will find the page.</p>
            <button type="button" onClick={onNoCamera} className="h-12 rounded-full bg-white px-6 text-[15px] font-semibold text-black">Take a photo</button>
          </div>
        )}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 px-3 pt-[max(12px,var(--sat,0px))]">
          <button type="button" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-black/45 backdrop-blur" aria-label={count ? "Review pages" : "Close scanner"}><X className="size-5" /></button>
          {state !== "denied" && (
            <button type="button" onClick={() => setAuto((a) => !a)} aria-pressed={auto} className="h-9 rounded-full bg-black/45 px-4 text-[13px] font-semibold backdrop-blur">
              {auto ? "Auto" : "Manual"}
            </button>
          )}
        </div>
        {label && <p className="pointer-events-none absolute inset-x-0 bottom-4 text-center"><span className="rounded-full bg-black/55 px-3 py-1.5 text-[13px] font-semibold backdrop-blur">{label}</span></p>}
      </div>
      <div className="flex items-center justify-between px-6 pb-[max(20px,var(--sab,0px))] pt-4">
        <button type="button" onClick={onImport} className="grid size-12 place-items-center rounded-full bg-white/12" aria-label="Import photos or a PDF"><ImagePlus className="size-5" /></button>
        <button type="button" disabled={state !== "live"} onClick={() => shotRef.current(quad)} aria-label="Take photo" className="grid size-[76px] place-items-center rounded-full border-4 border-white/90 transition-transform active:scale-90 disabled:opacity-40">
          <span className="block size-[60px] rounded-full bg-white" />
        </button>
        <button type="button" onClick={onDone} disabled={!count} aria-label={`Done, ${count} page${count === 1 ? "" : "s"}`} className={cn("relative size-12 overflow-hidden rounded-lg bg-white/12 ring-2 ring-white/80 transition-opacity", !count && "opacity-0")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {lastThumb && <img src={lastThumb} alt="" className="size-full object-cover" />}
          <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-accent-foreground">{count}</span>
        </button>
      </div>
    </div>
  );
}
