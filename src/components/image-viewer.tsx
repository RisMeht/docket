"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, ExternalLink, X } from "@/components/icons";

/**
 * Pictures in teachers' instructions, full screen (3.21.0): pinch or
 * wheel to zoom, drag to pan, double-tap to zoom in and out, swipe sideways
 * for the next one, swipe down or Esc to close, and Open original. Only
 * transform and opacity change while a finger moves.
 */
export type ViewerImage = { src: string; alt?: string };
const OPEN_EVENT = "docket:image-viewer";

export function openImageViewer(images: ViewerImage[], index = 0) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { images, index } }));
}

/** Pictures inside teacher HTML ([data-canvas-html]) open in the viewer.
 * Returns true when it took the click. */
export function imageClick(target: EventTarget | null): boolean {
  const img = (target as Element | null)?.closest?.("img") as HTMLImageElement | null;
  if (!img || !img.currentSrc && !img.src) return false;
  const box = img.closest("[data-canvas-html]");
  if (!box) return false;
  // Tiny pictures (icons, emoji, spacer gifs) aren't worth a viewer.
  if (img.naturalWidth && img.naturalWidth < 48 && img.naturalHeight < 48) return false;
  const all = [...box.querySelectorAll("img")].filter((i) => !(i.naturalWidth && i.naturalWidth < 48 && i.naturalHeight < 48));
  openImageViewer(all.map((i) => ({ src: i.currentSrc || i.src, alt: i.alt })), Math.max(0, all.indexOf(img)));
  return true;
}

type View = { s: number; x: number; y: number };
const REST: View = { s: 1, x: 0, y: 0 };
const MAX = 6;
const clampScale = (s: number) => Math.min(MAX, Math.max(1, s));

export function ImageViewer() {
  const [state, setState] = useState<{ images: ViewerImage[]; index: number } | null>(null);
  const [view, setView] = useState<View>(REST);
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const [anim, setAnim] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ kind: "pan" | "pinch" | "swipe"; start: View; x0: number; y0: number; d0: number; mx: number; my: number } | null>(null);
  const lastTap = useRef(0);

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ images: ViewerImage[]; index: number }>).detail;
      if (!d.images.length) return;
      setState({ images: d.images, index: Math.min(d.index, d.images.length - 1) });
      setView(REST);
    };
    window.addEventListener(OPEN_EVENT, on);
    return () => window.removeEventListener(OPEN_EVENT, on);
  }, []);

  const close = useCallback(() => setState(null), []);
  const go = useCallback((step: number) => {
    setState((cur) => (cur ? { ...cur, index: (cur.index + step + cur.images.length) % cur.images.length } : cur));
    setView(REST);
  }, []);

  // Zoom around a point on screen (cx, cy relative to the stage centre).
  const zoomAt = useCallback((next: number, cx: number, cy: number, from: View) => {
    const s = clampScale(next);
    const k = s / from.s;
    const v = s === 1 ? REST : { s, x: cx - (cx - from.x) * k, y: cy - (cy - from.y) * k };
    return v;
  }, []);
  const centre = (x: number, y: number) => {
    const r = stage.current?.getBoundingClientRect();
    return r ? { cx: x - r.left - r.width / 2, cy: y - r.top - r.height / 2 } : { cx: 0, cy: 0 };
  };

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "+" || e.key === "=") setView((v) => zoomAt(v.s * 1.5, 0, 0, v));
    else if (e.key === "-") setView((v) => zoomAt(v.s / 1.5, 0, 0, v));
    else if (e.key === "0") setView(REST);
    else return;
    e.preventDefault();
  }

  function onPointerDown(e: React.PointerEvent) {
    if ((e.target as Element).closest("button, a")) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setAnim(false);
    const list = [...pts.current.values()];
    if (list.length === 2) {
      const [a, b] = list;
      const c = centre((a.x + b.x) / 2, (a.y + b.y) / 2);
      gesture.current = { kind: "pinch", start: view, x0: 0, y0: 0, d0: Math.hypot(a.x - b.x, a.y - b.y), mx: c.cx, my: c.cy };
      setDrag(null);
    } else if (list.length === 1) {
      gesture.current = { kind: view.s > 1 ? "pan" : "swipe", start: view, x0: e.clientX, y0: e.clientY, d0: 0, mx: 0, my: 0 };
    }
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "pinch") {
      const [a, b] = [...pts.current.values()];
      if (!a || !b) return;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      setView(zoomAt(g.start.s * (d / g.d0), g.mx, g.my, g.start));
    } else if (g.kind === "pan") {
      setView({ ...g.start, x: g.start.x + e.clientX - g.x0, y: g.start.y + e.clientY - g.y0 });
    } else {
      setDrag({ dx: e.clientX - g.x0, dy: e.clientY - g.y0 });
    }
  }
  function onPointerUp(e: React.PointerEvent) {
    pts.current.delete(e.pointerId);
    const g = gesture.current;
    setAnim(true);
    if (pts.current.size) return;
    gesture.current = null;
    if (g?.kind === "swipe" && drag && Math.hypot(drag.dx, drag.dy) > 8) {
      const { dx, dy } = drag;
      setDrag(null);
      if (dy > 90 && Math.abs(dy) > Math.abs(dx)) return close();
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) && (state?.images.length ?? 0) > 1) return go(dx < 0 ? 1 : -1);
      return;
    }
    setDrag(null);
    // Double tap: zoom in where tapped, or back out.
    const now = performance.now();
    if (g?.kind !== "pinch" && now - lastTap.current < 280) {
      lastTap.current = 0;
      const c = centre(e.clientX, e.clientY);
      setView((v) => (v.s > 1 ? REST : zoomAt(2.5, c.cx, c.cy, v)));
    } else {
      lastTap.current = now;
    }
  }

  function onWheel(e: React.WheelEvent) {
    const c = centre(e.clientX, e.clientY);
    const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025));
    setAnim(false);
    setView((v) => zoomAt(v.s * f, c.cx, c.cy, v));
  }

  const img = state?.images[state.index];
  const many = (state?.images.length ?? 0) > 1;
  const swipeFade = drag ? Math.max(0.35, 1 - Math.max(0, drag.dy) / 400) : 1;
  const tx = view.x + (drag ? drag.dx : 0);
  const ty = view.y + (drag ? Math.max(0, drag.dy) : 0);

  return (
    <DialogPrimitive.Root open={!!state} onOpenChange={(v) => !v && close()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="image-viewer-overlay fixed inset-0 z-[2147483001] bg-black" style={{ opacity: 0.94 * swipeFade }} />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onKeyDown={onKey}
          className="image-viewer fixed inset-0 z-[2147483002] flex flex-col text-white outline-none"
        >
          <DialogPrimitive.Title className="sr-only">{img?.alt || "Picture"}</DialogPrimitive.Title>
          <div className="flex items-center gap-2 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]" style={{ opacity: swipeFade }}>
            <span className="min-w-0 flex-1 truncate pl-2 text-[14px] font-medium text-white/80">{many ? `${(state?.index ?? 0) + 1} of ${state?.images.length}` : img?.alt || ""}</span>
            {img && (
              <a href={img.src} target="_blank" rel="noopener noreferrer" data-canvas-open="" className="flex h-10 items-center gap-1.5 rounded-full bg-white/12 px-3.5 text-[14px] font-semibold transition-colors hover:bg-white/20">
                <ExternalLink className="size-4" /> Open original
              </a>
            )}
            <DialogPrimitive.Close aria-label="Close" className="grid size-10 place-items-center rounded-full bg-white/12 transition-colors hover:bg-white/20">
              <X className="size-5" />
            </DialogPrimitive.Close>
          </div>
          <div
            ref={stage}
            className="relative min-h-0 flex-1 touch-none select-none overflow-hidden"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={onWheel}
          >
            {img && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={img.src}
                src={img.src}
                alt={img.alt ?? ""}
                draggable={false}
                className="image-viewer-img absolute inset-0 m-auto max-h-full max-w-full object-contain"
                style={{ transform: `translate3d(${tx}px, ${ty}px, 0) scale(${view.s})`, transition: anim ? "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)" : "none" }}
              />
            )}
            {many && (
              <>
                <button type="button" aria-label="Previous picture" onClick={() => go(-1)} className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white shadow-lg backdrop-blur-md transition-colors hover:bg-black/70 max-md:hidden">
                  <ChevronLeft className="size-5" />
                </button>
                <button type="button" aria-label="Next picture" onClick={() => go(1)} className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white shadow-lg backdrop-blur-md transition-colors hover:bg-black/70 max-md:hidden">
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}
          </div>
          <p className="px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 text-center text-[12px] text-white/55" style={{ opacity: swipeFade }}>
            Pinch or double-tap to zoom · swipe down to close
          </p>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
