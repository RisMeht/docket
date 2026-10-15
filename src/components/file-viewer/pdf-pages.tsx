"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Plus } from "@/components/icons";
import { cn } from "@/lib/utils";

type PdfDoc = import("pdfjs-dist").PDFDocumentProxy;

/**
 * PDFs drawn page by page with PDF.js, so they scroll and zoom the same
 * everywhere. (Phone browsers show a PDF in an <iframe> as a single frozen
 * first page, or not at all.) Pages render as they come into view.
 */
export function PdfPages({ url, onFail }: { url: string; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [aspect, setAspect] = useState(1.294);
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);

  useEffect(() => {
    let dead = false;
    let loaded: PdfDoc | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
        const d = await pdfjs.getDocument({ url, withCredentials: true }).promise;
        loaded = d;
        if (dead) return void d.destroy();
        const first = await d.getPage(1);
        const v = first.getViewport({ scale: 1 });
        setAspect(v.height / v.width);
        setDoc(d);
      } catch {
        if (!dead) onFail();
      }
    })();
    return () => {
      dead = true;
      void loaded?.destroy();
    };
  }, [url, onFail]);

  if (!doc) return <Loader2 className="m-auto size-6 animate-spin text-foreground-subtle" />;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={box}
        onScroll={(e) => {
          // The page nearest the middle of the screen is "the current page".
          const el = e.currentTarget;
          const mid = el.scrollTop + el.clientHeight / 2;
          let cur = 1;
          el.querySelectorAll<HTMLElement>("[data-page]").forEach((p) => {
            if (p.offsetTop <= mid) cur = Number(p.dataset.page);
          });
          setPage(cur);
        }}
        className="min-h-0 flex-1 overflow-auto overscroll-contain bg-overlay-hover/60 [touch-action:pan-x_pan-y_pinch-zoom]"
      >
        <div className="mx-auto flex flex-col gap-3 p-2 sm:p-4" style={{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? 900 : undefined }}>
          {Array.from({ length: doc.numPages }, (_, i) => (
            <PdfPage key={i} doc={doc} n={i + 1} aspect={aspect} root={box} />
          ))}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
        <div className="glass-control pointer-events-auto flex items-center gap-1 rounded-full p-1 text-[13px] font-semibold text-foreground">
          <button onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))} disabled={zoom <= 1} aria-label="Zoom out" className="flex size-9 items-center justify-center rounded-full text-[20px] leading-none disabled:opacity-35">
            −
          </button>
          <span className="min-w-[4.5rem] text-center tabular-nums">
            {page} / {doc.numPages}
          </span>
          <button onClick={() => setZoom((z) => Math.min(3, +(z + 0.5).toFixed(1)))} disabled={zoom >= 3} aria-label="Zoom in" className="flex size-9 items-center justify-center rounded-full disabled:opacity-35">
            <Plus className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function PdfPage({ doc, n, aspect, root }: { doc: PdfDoc; n: number; aspect: number; root: React.RefObject<HTMLDivElement | null> }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(n <= 2);
  const [width, setWidth] = useState(0);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        setNear(e.isIntersecting || n <= 2);
      },
      { root: root.current, rootMargin: "600px 0px" }
    );
    io.observe(el);
    const ro = new ResizeObserver(() => setWidth(Math.round(el.clientWidth)));
    ro.observe(el);
    return () => {
      io.disconnect();
      ro.disconnect();
    };
  }, [n, root]);

  useEffect(() => {
    if (!near || !width || !canvas.current) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<unknown> } | null = null;
    (async () => {
      const p = await doc.getPage(n);
      if (cancelled || !canvas.current) return;
      const base = p.getViewport({ scale: 1 });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vp = p.getViewport({ scale: (width / base.width) * dpr });
      const c = canvas.current;
      c.width = Math.floor(vp.width);
      c.height = Math.floor(vp.height);
      const ctx = c.getContext("2d");
      if (!ctx) return;
      task = p.render({ canvasContext: ctx, viewport: vp });
      try {
        await task.promise;
        if (!cancelled) setRendered(true);
      } catch {
        // cancelled by a zoom change
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, n, near, width]);

  return (
    <div ref={wrap} data-page={n} className="relative w-full overflow-hidden rounded-[6px] bg-white shadow-[0_2px_14px_-6px_rgba(0,0,0,0.35)]" style={{ aspectRatio: `1 / ${aspect}` }}>
      <canvas ref={canvas} className={cn("block size-full transition-opacity duration-200", rendered ? "opacity-100" : "opacity-0")} />
      {!rendered && <span className="absolute inset-0 flex items-center justify-center text-[12px] text-neutral-400">Page {n}</span>}
    </div>
  );
}
