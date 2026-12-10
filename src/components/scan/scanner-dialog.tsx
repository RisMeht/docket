"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Camera, Check, ChevronLeft, ChevronRight, Plus, RotateCcw, Trash2, X } from "@/components/icons";
import { applyFilter, flatSize, insetQuad, rotate, scanFileName, steady, warp, type Filter, type Pixels, type Quad } from "@/lib/scan/geometry";
import { detectQuad, loadCv } from "@/lib/scan/detect";
import { cn } from "@/lib/utils";

type Page = { flat: Pixels; rot: number; filter: Filter; thumb: string };
type Step = "camera" | "crop" | "pages";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "bw", label: "B&W" },
  { id: "color", label: "Color" },
  { id: "original", label: "Original" },
];
const MAX_PDF = 10 * 1024 * 1024;

const toPixels = (c: HTMLCanvasElement): Pixels => { const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height); return { data: d.data, width: d.width, height: d.height }; };
function toCanvas(p: Pixels, maxSide = Infinity): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = p.width; c.height = p.height;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.width, p.height), 0, 0);
  if (maxSide >= Math.max(p.width, p.height)) return c;
  const s = maxSide / Math.max(p.width, p.height);
  const o = document.createElement("canvas");
  o.width = Math.round(p.width * s); o.height = Math.round(p.height * s);
  o.getContext("2d")!.drawImage(c, 0, 0, o.width, o.height);
  return o;
}
function thumbOf(p: Page): string {
  const small = toPixels(toCanvas(p.flat, 420));
  return toCanvas(applyFilter(rotate(small, p.rot), p.filter)).toDataURL("image/jpeg", 0.8);
}

/**
 * The homework scanner: live camera with the page outlined, auto-capture
 * when it holds still, a shutter and the torch; then drag the corners,
 * flatten, pick a filter, rotate, add more pages, reorder or delete, and
 * get one compressed PDF ("<assignment> - scan.pdf", under 10 MB).
 * If the camera is blocked, it takes a photo from the file picker instead.
 */
export function ScannerDialog({ open, onOpenChange, assignmentName, onDone, doneLabel = "Use this PDF", onSave }: { open: boolean; onOpenChange: (v: boolean) => void; assignmentName: string; onDone: (pdf: File) => void; doneLabel?: string; onSave?: (pdf: File) => Promise<void> }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent phone="full" className="flex h-[min(860px,92dvh)] max-w-[720px] flex-col overflow-hidden rounded-[28px] p-0">
        <DialogTitle className="sr-only">Scan homework</DialogTitle>
        <DialogDescription className="sr-only">Point your camera at the page. Docket finds the edges, flattens it and makes a PDF.</DialogDescription>
        {open && <Scanner assignmentName={assignmentName} doneLabel={doneLabel} onClose={() => onOpenChange(false)} onDone={(f) => { onDone(f); onOpenChange(false); }} onSave={onSave ? async (f) => { await onSave(f); onOpenChange(false); } : undefined} />}
      </DialogContent>
    </Dialog>
  );
}

function Scanner({ assignmentName, doneLabel, onClose, onDone, onSave }: { assignmentName: string; doneLabel: string; onClose: () => void; onDone: (pdf: File) => void; onSave?: (pdf: File) => Promise<void> }) {
  const [step, setStep] = useState<Step>("camera");
  const [pages, setPages] = useState<Page[]>([]);
  const [sel, setSel] = useState(0);
  const [shot, setShot] = useState<{ canvas: HTMLCanvasElement; quad: Quad; url: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const capture = useCallback((canvas: HTMLCanvasElement, quad: Quad | null) => {
    setShot({ canvas, quad: quad ?? insetQuad(canvas.width, canvas.height), url: canvas.toDataURL("image/jpeg", 0.85) });
    setStep("crop");
  }, []);

  const addPage = (quad: Quad) => {
    if (!shot) return;
    const { w, h } = flatSize(quad, 2000);
    const flat = warp(toPixels(shot.canvas), quad, w, h);
    const page: Page = { flat, rot: 0, filter: "auto", thumb: "" };
    page.thumb = thumbOf(page);
    setPages((cur) => { setSel(cur.length); return [...cur, page]; });
    setShot(null);
    setStep("pages");
  };
  const update = (i: number, patch: Partial<Page>) => setPages((cur) => cur.map((p, k) => { if (k !== i) return p; const n = { ...p, ...patch }; n.thumb = thumbOf(n); return n; }));
  const move = (i: number, d: -1 | 1) => setPages((cur) => { const j = i + d; if (j < 0 || j >= cur.length) return cur; const n = [...cur]; [n[i], n[j]] = [n[j], n[i]]; setSel(j); return n; });
  const remove = (i: number) => setPages((cur) => { const n = cur.filter((_, k) => k !== i); setSel(Math.max(0, Math.min(i, n.length - 1))); if (!n.length) setStep("camera"); return n; });

  async function exportPdf(save = false) {
    setBusy(true);
    try {
      const { imagesToPdf } = await import("@/lib/images-to-pdf");
      let side = 1800, quality = 0.82, pdf: File | null = null;
      for (let attempt = 0; attempt < 4; attempt++) {
        const files = await Promise.all(pages.map(async (p, i) => {
          const c = toCanvas(applyFilter(rotate(toPixels(toCanvas(p.flat, side)), p.rot), p.filter));
          const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", quality));
          return new File([blob], `page-${i + 1}.jpg`, { type: "image/jpeg" });
        }));
        const made = await imagesToPdf(files, assignmentName);
        pdf = new File([made], scanFileName(assignmentName), { type: "application/pdf" });
        if (pdf.size <= MAX_PDF) break;
        side = Math.round(side * 0.75); quality = Math.max(0.55, quality - 0.1);
      }
      if (!pdf || pdf.size > MAX_PDF) throw new Error("too big");
      if (save && onSave) await onSave(pdf);
      else onDone(pdf);
    } catch {
      toast.error("Couldn't make the PDF. Try fewer pages.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black text-white">
      <header className="flex items-center justify-between gap-2 px-3 pb-2 pt-[max(12px,var(--sat,0px))]">
        <button type="button" onClick={step === "crop" ? () => { setShot(null); setStep(pages.length ? "pages" : "camera"); } : onClose} className="grid size-11 place-items-center rounded-full bg-white/10" aria-label={step === "crop" ? "Retake" : "Close scanner"}>
          {step === "crop" ? <ChevronLeft className="size-5" /> : <X className="size-5" />}
        </button>
        <p className="min-w-0 truncate text-[15px] font-semibold">{step === "camera" ? `Scan page ${pages.length + 1}` : step === "crop" ? "Drag the corners" : `${pages.length} page${pages.length === 1 ? "" : "s"}`}</p>
        <span className="size-11" />
      </header>
      {step === "camera" && <CameraStep onCapture={capture} pagesCount={pages.length} onReview={() => setStep("pages")} />}
      {step === "crop" && shot && <CropStep shot={shot} onUse={addPage} />}
      {step === "pages" && pages.length > 0 && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="grid min-h-0 flex-1 place-items-center p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pages[sel]?.thumb} alt={`Page ${sel + 1}`} className="max-h-full max-w-full rounded-lg object-contain shadow-2xl" />
          </div>
          <div className="flex items-center justify-center gap-1.5 px-3" role="radiogroup" aria-label="Filter">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" role="radio" aria-checked={pages[sel]?.filter === f.id} onClick={() => update(sel, { filter: f.id })} className={cn("h-11 rounded-full px-3.5 text-[14px] font-semibold", pages[sel]?.filter === f.id ? "bg-white text-black" : "bg-white/12 text-white")}>{f.label}</button>
            ))}
          </div>
          <div className="flex items-center justify-center gap-2 py-2">
            <IconBtn label="Move earlier" onClick={() => move(sel, -1)} disabled={sel === 0}><ChevronLeft className="size-5" /></IconBtn>
            <IconBtn label="Rotate" onClick={() => update(sel, { rot: (pages[sel].rot + 1) % 4 })}><RotateCcw className="size-5 -scale-x-100" /></IconBtn>
            <IconBtn label="Delete page" onClick={() => remove(sel)}><Trash2 className="size-5" /></IconBtn>
            <IconBtn label="Move later" onClick={() => move(sel, 1)} disabled={sel === pages.length - 1}><ChevronRight className="size-5" /></IconBtn>
          </div>
          <ul className="flex gap-2 overflow-x-auto px-3 pb-2" aria-label="Pages">
            {pages.map((p, i) => (
              <li key={i} className="shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <button type="button" onClick={() => setSel(i)} aria-label={`Page ${i + 1}`} className={cn("block h-16 w-12 overflow-hidden rounded-md ring-2", i === sel ? "ring-white" : "ring-transparent")}><img src={p.thumb} alt="" className="size-full object-cover" /></button>
              </li>
            ))}
            <li className="shrink-0"><button type="button" onClick={() => setStep("camera")} aria-label="Add a page" className="grid h-16 w-12 place-items-center rounded-md bg-white/12"><Plus className="size-5" /></button></li>
          </ul>
          <div className="px-3 pb-[max(12px,var(--sab,0px))]">
            <div className="flex gap-2">
              {onSave && <button type="button" disabled={busy} onClick={() => void exportPdf(true)} className="h-12 flex-1 rounded-full bg-white/12 text-[15px] font-semibold disabled:opacity-60">Save to notes</button>}
              <button type="button" disabled={busy} onClick={() => void exportPdf()} className="h-12 flex-[2] rounded-full bg-accent text-[16px] font-semibold text-accent-foreground disabled:opacity-60">{busy ? "Making the PDF…" : doneLabel}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const IconBtn = ({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className="grid size-11 place-items-center rounded-full bg-white/12 disabled:opacity-35">{children}</button>
);

function CameraStep({ onCapture, pagesCount, onReview }: { onCapture: (c: HTMLCanvasElement, q: Quad | null) => void; pagesCount: number; onReview: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"starting" | "live" | "blocked">("starting");
  const [found, setFound] = useState<{ q: Quad; w: number; h: number } | null>(null);
  const quad = found?.q ?? null;
  const [torch, setTorch] = useState<boolean | null>(null);
  const [auto, setAuto] = useState(true);
  const stream = useRef<MediaStream | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const holdRef = useRef({ last: null as Quad | null, still: 0 });
  const small = useRef<HTMLCanvasElement | null>(null);

  const grab = useCallback((q: Quad | null) => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    const s = small.current ? c.width / small.current.width : 1;
    navigator.vibrate?.(12);
    onCapture(c, q ? (q.map((p) => ({ x: p.x * s, y: p.y * s })) as Quad) : null);
  }, [onCapture]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
        if (!alive) { s.getTracks().forEach((t) => t.stop()); return; }
        stream.current = s;
        if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => {}); }
        const caps = s.getVideoTracks()[0]?.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined;
        if (caps?.torch) setTorch(false);
        setState("live");
      } catch {
        if (alive) setState("blocked");
      }
    })();
    return () => { alive = false; stream.current?.getTracks().forEach((t) => t.stop()); };
  }, []);

  // Look for the page a few times a second.
  useEffect(() => {
    if (state !== "live") return;
    let stop = false;
    let cv: Awaited<ReturnType<typeof loadCv>> = null;
    void loadCv().then((m) => { cv = m; });
    const id = setInterval(() => {
      const v = video.current;
      if (stop || !cv || !v || !v.videoWidth) return;
      const w = 360, h = Math.round((v.videoHeight / v.videoWidth) * w);
      const c = (small.current ??= document.createElement("canvas"));
      c.width = w; c.height = h;
      c.getContext("2d", { willReadFrequently: true })!.drawImage(v, 0, 0, w, h);
      const q = detectQuad(cv, c);
      setFound(q ? { q, w, h } : null);
      const hold = holdRef.current;
      hold.still = q && steady(hold.last, q, w) ? hold.still + 1 : 0;
      hold.last = q;
      if (auto && q && hold.still >= 5) { hold.still = 0; stop = true; grab(q); }
    }, 220);
    return () => { stop = true; clearInterval(id); };
  }, [state, auto, grab]);

  const toggleTorch = async () => {
    const t = stream.current?.getVideoTracks()[0];
    if (!t) return;
    try { await t.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }); setTorch(!torch); } catch { setTorch(null); }
  };
  const fromFile = async (f: File | undefined) => {
    if (!f) return;
    const bmp = await createImageBitmap(f);
    const s = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const cv = await loadCv();
    let q: Quad | null = null;
    if (cv) {
      const k = 480 / Math.max(c.width, c.height);
      const sm = document.createElement("canvas");
      sm.width = Math.round(c.width * k); sm.height = Math.round(c.height * k);
      sm.getContext("2d")!.drawImage(c, 0, 0, sm.width, sm.height);
      const d = detectQuad(cv, sm);
      q = d ? (d.map((p) => ({ x: p.x / k, y: p.y / k })) as Quad) : null;
    }
    onCapture(c, q);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {state !== "blocked" ? (
          <>
            <video ref={video} playsInline muted className="absolute inset-0 size-full object-contain" />
            {found && (
              <svg viewBox={`0 0 ${found.w} ${found.h}`} preserveAspectRatio="xMidYMid meet" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
                <polygon points={found.q.map((p) => `${p.x},${p.y}`).join(" ")} fill="rgb(56 189 248 / .18)" stroke="#38bdf8" strokeWidth={2.5} strokeLinejoin="round" />
              </svg>
            )}
            {state === "starting" && <p className="absolute inset-x-0 top-1/2 text-center text-[15px] text-white/70">Starting the camera…</p>}
            {state === "live" && <p className="absolute inset-x-0 top-3 text-center text-[13px] text-white/80">{quad ? (auto ? "Hold still…" : "Page found") : "Fit the page in view, on a dark surface"}</p>}
          </>
        ) : (
          <div className="grid h-full place-items-center p-6 text-center">
            <div className="flex max-w-[300px] flex-col items-center gap-3">
              <Camera className="size-10 text-white/70" />
              <p className="text-[16px] font-semibold">Camera not available</p>
              <p className="text-[14px] text-white/70">Docket can&apos;t use the camera here. Take a photo instead and you can still crop, flatten and filter it.</p>
              <button type="button" onClick={() => file.current?.click()} className="h-11 rounded-full bg-white px-5 text-[15px] font-semibold text-black">Take or choose a photo</button>
            </div>
          </div>
        )}
        <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void fromFile(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      <div className="flex items-center justify-between px-6 pb-[max(16px,var(--sab,0px))] pt-3">
        <div className="flex w-24 gap-2">
          <button type="button" onClick={() => setAuto((a) => !a)} aria-pressed={auto} className={cn("h-11 rounded-full px-3 text-[13px] font-semibold", auto ? "bg-white text-black" : "bg-white/12")}>Auto</button>
          {torch !== null && <button type="button" onClick={() => void toggleTorch()} aria-pressed={torch} aria-label="Flashlight" className={cn("grid size-11 place-items-center rounded-full text-[18px]", torch ? "bg-amber-300 text-black" : "bg-white/12")}>⚡︎</button>}
        </div>
        <button type="button" onClick={() => (state === "live" ? grab(quad) : file.current?.click())} aria-label="Take picture" className="grid size-[72px] place-items-center rounded-full border-4 border-white/90 transition-transform active:scale-90">
          <span className="block size-[56px] rounded-full bg-white" />
        </button>
        <div className="flex w-24 justify-end">
          {pagesCount > 0 ? (
            <button type="button" onClick={onReview} className="flex h-11 items-center gap-1 rounded-full bg-white/12 px-3 text-[13px] font-semibold"><Check className="size-4" />Done</button>
          ) : (
            <button type="button" onClick={() => file.current?.click()} className="h-11 rounded-full bg-white/12 px-3 text-[13px] font-semibold">Photo</button>
          )}
        </div>
      </div>
    </div>
  );
}

function CropStep({ shot, onUse }: { shot: { canvas: HTMLCanvasElement; quad: Quad; url: string }; onUse: (q: Quad) => void }) {
  const [q, setQ] = useState<Quad>(shot.quad);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<number | null>(null);
  const W = shot.canvas.width, H = shot.canvas.height;
  const toImg = (e: React.PointerEvent) => {
    const m = svg.current!.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return { x: Math.max(0, Math.min(W, p.x)), y: Math.max(0, Math.min(H, p.y)) };
  };
  const r = Math.max(W, H) / 28;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1 p-4">
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="size-full touch-none select-none"
          onPointerMove={(e) => { if (drag.current === null) return; const p = toImg(e); setQ((cur) => cur.map((c, i) => (i === drag.current ? p : c)) as Quad); }}
          onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
          <image href={shot.url} width={W} height={H} />
          <path d={`M0 0H${W}V${H}H0Z M${q.map((p) => `${p.x} ${p.y}`).join("L")}Z`} fill="rgb(0 0 0 / .45)" fillRule="evenodd" />
          <polygon points={q.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#38bdf8" strokeWidth={r / 6} />
          {q.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={r} fill="rgb(56 189 248 / .35)" stroke="#fff" strokeWidth={r / 6} className="cursor-grab"
              onPointerDown={(e) => { drag.current = i; (e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture(e.pointerId); }} role="slider" aria-label={["Top left corner", "Top right corner", "Bottom right corner", "Bottom left corner"][i]} aria-valuenow={Math.round(p.x)} tabIndex={0}
              onKeyDown={(e) => { const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key]; if (!d) return; e.preventDefault(); setQ((cur) => cur.map((c, k) => (k === i ? { x: c.x + d[0], y: c.y + d[1] } : c)) as Quad); }} />
          ))}
        </svg>
      </div>
      <div className="flex gap-2 px-4 pb-[max(16px,var(--sab,0px))]">
        <button type="button" onClick={() => setQ(insetQuad(W, H, 0))} className="h-12 flex-1 rounded-full bg-white/12 text-[15px] font-semibold">Whole photo</button>
        <button type="button" onClick={() => onUse(q)} className="h-12 flex-[2] rounded-full bg-white text-[15px] font-semibold text-black">Keep page</button>
      </div>
    </div>
  );
}
