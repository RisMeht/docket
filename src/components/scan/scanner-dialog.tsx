"use client";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Camera, ChevronLeft, ChevronRight, FileText, Plus, RotateCcw, Trash2, X } from "@/components/icons";
import { applyFilter, flatSize, insetQuad, rotate, scanFileName, warp, type Filter, type Pixels, type Quad } from "@/lib/scan/geometry";
import { cn } from "@/lib/utils";

type Page = { flat: Pixels; rot: number; filter: Filter; thumb: string };
type Step = "start" | "crop" | "pages" | "pdf";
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

/** iPhone and iPad (iPadOS reports itself as a Mac, but with touch). */
export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
const HINT_KEY = "docket.scanHintSeen";
const baseName = (assignment: string) => scanFileName(assignment).replace(/\.pdf$/i, "");
const withPdf = (name: string, fallback: string) => `${(name.trim() || fallback).replace(/[\\/:*?"<>|]+/g, " ").replace(/\.pdf$/i, "").slice(0, 120)}.pdf`;

/**
 * The homework scanner. It uses the best scanner the phone already has
 * instead of our own live camera:
 * - iPhone/iPad: the system file picker, whose Files view has Apple's
 *   document scanner (Scan Documents: edges, auto-capture, multi-page PDF).
 *   The PDF it returns is used as is.
 * - Android and computers: take a photo (or pick one), drag the corners,
 *   flatten, filter, add pages; one PDF under 10 MB.
 * Then rename, and turn in (the caller confirms) or save to notes.
 */
export function ScannerDialog({ open, onOpenChange, assignmentName, onDone, doneLabel = "Use this PDF", onSave }: { open: boolean; onOpenChange: (v: boolean) => void; assignmentName: string; onDone: (pdf: File) => void; doneLabel?: string; onSave?: (pdf: File) => Promise<void> }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent phone="full" className="flex h-[min(860px,92dvh)] max-w-[720px] flex-col overflow-hidden rounded-[28px] p-0">
        <DialogTitle className="sr-only">Scan homework</DialogTitle>
        <DialogDescription className="sr-only">Scan your pages into one PDF, then turn it in or save it to notes.</DialogDescription>
        {open && <Scanner assignmentName={assignmentName} doneLabel={doneLabel} onClose={() => onOpenChange(false)} onDone={(f) => { onDone(f); onOpenChange(false); }} onSave={onSave ? async (f) => { await onSave(f); onOpenChange(false); } : undefined} />}
      </DialogContent>
    </Dialog>
  );
}

function Scanner({ assignmentName, doneLabel, onClose, onDone, onSave }: { assignmentName: string; doneLabel: string; onClose: () => void; onDone: (pdf: File) => void; onSave?: (pdf: File) => Promise<void> }) {
  const [step, setStep] = useState<Step>("start");
  const [pages, setPages] = useState<Page[]>([]);
  const [sel, setSel] = useState(0);
  const [shot, setShot] = useState<{ canvas: HTMLCanvasElement; quad: Quad; url: string } | null>(null);
  const [queue, setQueue] = useState<File[]>([]);
  const [pdf, setPdf] = useState<File | null>(null);
  const [name, setName] = useState(() => baseName(assignmentName));
  const [busy, setBusy] = useState(false);

  const openImage = useCallback(async (f: File) => {
    try {
      const bmp = await createImageBitmap(f, { imageOrientation: "from-image" } as ImageBitmapOptions);
      const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
      setShot({ canvas: c, quad: insetQuad(c.width, c.height), url: c.toDataURL("image/jpeg", 0.85) });
      setStep("crop");
    } catch {
      toast.error("Couldn't open that photo. Try another.");
    }
  }, []);

  /** Whatever the picker returned: a PDF (the iPhone scanner) is used as
   * is; photos go through the crop one by one. */
  const take = useCallback((files: File[]) => {
    const pdfs = files.filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
    if (pdfs.length) {
      if (pdfs[0].size > MAX_PDF) return void toast.error("That PDF is over 10 MB. Scan fewer pages or in black and white.");
      setPdf(pdfs[0]);
      setStep("pdf");
      return;
    }
    const imgs = files.filter((f) => f.type.startsWith("image/"));
    if (!imgs.length) return;
    setQueue(imgs.slice(1));
    void openImage(imgs[0]);
  }, [openImage]);

  const addPage = (quad: Quad) => {
    if (!shot) return;
    const { w, h } = flatSize(quad, 2000);
    const page: Page = { flat: warp(toPixels(shot.canvas), quad, w, h), rot: 0, filter: "auto", thumb: "" };
    page.thumb = thumbOf(page);
    setPages((cur) => { setSel(cur.length); return [...cur, page]; });
    setShot(null);
    if (queue.length) { const [next, ...rest] = queue; setQueue(rest); void openImage(next); }
    else setStep("pages");
  };
  const update = (i: number, patch: Partial<Page>) => setPages((cur) => cur.map((p, k) => { if (k !== i) return p; const n = { ...p, ...patch }; n.thumb = thumbOf(n); return n; }));
  const move = (i: number, d: -1 | 1) => setPages((cur) => { const j = i + d; if (j < 0 || j >= cur.length) return cur; const n = [...cur]; [n[i], n[j]] = [n[j], n[i]]; setSel(j); return n; });
  const remove = (i: number) => setPages((cur) => { const n = cur.filter((_, k) => k !== i); setSel(Math.max(0, Math.min(i, n.length - 1))); if (!n.length) setStep("start"); return n; });

  async function finish(save: boolean) {
    setBusy(true);
    try {
      let out: File | null = null;
      const fileName = withPdf(name, baseName(assignmentName));
      if (step === "pdf" && pdf) {
        out = new File([pdf], fileName, { type: "application/pdf" });
      } else {
        const { imagesToPdf } = await import("@/lib/images-to-pdf");
        let side = 1800, quality = 0.82;
        for (let attempt = 0; attempt < 4; attempt++) {
          const files = await Promise.all(pages.map(async (p, i) => {
            const c = toCanvas(applyFilter(rotate(toPixels(toCanvas(p.flat, side)), p.rot), p.filter));
            const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", quality));
            return new File([blob], `page-${i + 1}.jpg`, { type: "image/jpeg" });
          }));
          out = new File([await imagesToPdf(files, assignmentName)], fileName, { type: "application/pdf" });
          if (out.size <= MAX_PDF) break;
          side = Math.round(side * 0.75); quality = Math.max(0.55, quality - 0.1);
        }
      }
      if (!out || out.size > MAX_PDF) throw new Error("too big");
      if (save && onSave) await onSave(out);
      else onDone(out);
    } catch {
      toast.error("Couldn't make the PDF. Try fewer pages.");
    } finally {
      setBusy(false);
    }
  }

  const back = step === "crop" ? () => { setShot(null); setQueue([]); setStep(pages.length ? "pages" : "start"); } : step === "pdf" ? () => { setPdf(null); setStep("start"); } : onClose;
  const title = step === "start" ? (pages.length ? `Add page ${pages.length + 1}` : "Scan homework") : step === "crop" ? "Drag the corners" : step === "pdf" ? "Your scan" : `${pages.length} page${pages.length === 1 ? "" : "s"}`;
  const ready = (step === "pages" && pages.length > 0) || (step === "pdf" && pdf);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black text-white">
      <header className="flex items-center justify-between gap-2 px-3 pb-2 pt-[max(12px,var(--sat,0px))]">
        <button type="button" onClick={back} className="grid size-11 place-items-center rounded-full bg-white/10" aria-label={step === "crop" ? "Retake" : step === "pdf" ? "Scan again" : "Close scanner"}>
          {step === "crop" || step === "pdf" ? <ChevronLeft className="size-5" /> : <X className="size-5" />}
        </button>
        <p className="min-w-0 truncate text-[15px] font-semibold">{title}</p>
        <span className="size-11" />
      </header>
      {step === "start" && <StartStep onFiles={take} pagesCount={pages.length} onReview={() => setStep("pages")} />}
      {step === "crop" && shot && <CropStep key={shot.url.length + queue.length} shot={shot} onUse={addPage} />}
      {step === "pdf" && pdf && (
        <div className="grid min-h-0 flex-1 place-items-center p-6">
          <div className="flex w-full max-w-[320px] flex-col items-center gap-3 rounded-[22px] bg-white/8 p-6 text-center">
            <FileText className="size-10 text-white/80" />
            <p className="text-[15px] font-semibold">PDF from your scanner</p>
            <p className="text-[13px] text-white/60">{(pdf.size / 1024 / 1024).toFixed(1)} MB</p>
          </div>
        </div>
      )}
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
            <li className="shrink-0"><button type="button" onClick={() => setStep("start")} aria-label="Add a page" className="grid h-16 w-12 place-items-center rounded-md bg-white/12"><Plus className="size-5" /></button></li>
          </ul>
        </div>
      )}
      {ready && (
        <div className="flex flex-col gap-2 px-3 pb-[max(12px,var(--sab,0px))] pt-1">
          <label className="flex h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-[14px]">
            <span className="shrink-0 text-white/60">Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} aria-label="File name" className="min-w-0 flex-1 bg-transparent text-[16px] text-white outline-none" />
            <span className="shrink-0 text-white/50">.pdf</span>
          </label>
          <div className="flex gap-2">
            {onSave && <button type="button" disabled={busy} onClick={() => void finish(true)} className="h-12 flex-1 rounded-full bg-white/12 text-[15px] font-semibold disabled:opacity-60">Save to notes</button>}
            <button type="button" disabled={busy} onClick={() => void finish(false)} className="h-12 flex-[2] rounded-full bg-accent text-[16px] font-semibold text-accent-foreground disabled:opacity-60">{busy ? "Making the PDF…" : doneLabel}</button>
          </div>
        </div>
      )}
    </div>
  );
}

const IconBtn = ({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className="grid size-11 place-items-center rounded-full bg-white/12 disabled:opacity-35">{children}</button>
);

/** Where the pages come from. On iPhone/iPad, the system picker (with
 * Apple's scanner inside); a two-step hint shows the first time. */
function StartStep({ onFiles, pagesCount, onReview }: { onFiles: (f: File[]) => void; pagesCount: number; onReview: () => void }) {
  // Only rendered once the dialog is open, so this runs in the browser.
  const [ios] = useState(isIOS);
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [hint, setHint] = useState(() => {
    try { return ios && !pagesCount && !localStorage.getItem(HINT_KEY); } catch { return false; }
  });
  const openPicker = () => {
    try { localStorage.setItem(HINT_KEY, "1"); } catch {}
    setHint(false);
    picker.current?.click();
  };
  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; if (files.length) onFiles(files); };
  const primary = "flex h-14 w-full items-center justify-center gap-2 rounded-full bg-white text-[16px] font-semibold text-black transition-transform active:scale-[.97]";
  const secondary = "flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white/12 text-[15px] font-semibold transition-transform active:scale-[.97]";
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-end gap-3 px-5 pb-[max(20px,var(--sab,0px))]">
      <input ref={picker} type="file" accept="application/pdf,image/*" multiple={!ios || undefined} className="hidden" onChange={onChange} />
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={onChange} />
      <div className="grid flex-1 place-items-center">
        {hint ? (
          <div className="w-full max-w-[340px] rounded-[22px] bg-white/8 p-5" role="note">
            <p className="text-[17px] font-semibold">Use your iPhone&apos;s scanner</p>
            <p className="mt-1 text-[13px] text-white/60">It finds the page edges and snaps each page for you.</p>
            <ol className="mt-4 grid gap-3 text-[15px]">
              <li className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-[13px] font-bold text-black">1</span><span>Tap <b>Choose File</b>, then <b>Browse</b>.</span></li>
              <li className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-[13px] font-bold text-black">2</span><span>Tap <b>•••</b> at the top, then <b>Scan Documents</b>. Tap <b>Save</b> when done.</span></li>
            </ol>
            <p className="mt-4 text-[12px] leading-snug text-white/50">Not there? Scan in the Files app the same way, then pick the PDF here.</p>
          </div>
        ) : (
          <div className="flex max-w-[300px] flex-col items-center gap-3 text-center">
            <Camera className="size-10 text-white/70" />
            <p className="text-[16px] font-semibold">{pagesCount ? "Add another page" : "Scan your pages"}</p>
            <p className="text-[14px] text-white/60">{ios ? "Your iPhone's scanner makes a clean PDF. Or take a photo and crop it here." : "Take a photo of each page on a dark surface. You'll drag the corners to crop it."}</p>
          </div>
        )}
      </div>
      {ios ? (
        <>
          <button type="button" onClick={openPicker} className={primary}><FileText className="size-5" />{hint ? "Got it, open the scanner" : "Scan with iPhone"}</button>
          <button type="button" onClick={() => camera.current?.click()} className={secondary}><Camera className="size-5" />Take a photo instead</button>
        </>
      ) : (
        <>
          <button type="button" onClick={() => camera.current?.click()} className={primary}><Camera className="size-5" />Take a photo</button>
          <button type="button" onClick={() => picker.current?.click()} className={secondary}><FileText className="size-5" />Choose a photo or PDF</button>
        </>
      )}
      {pagesCount > 0 && <button type="button" onClick={onReview} className="h-11 text-[14px] font-semibold text-white/70">Back to {pagesCount} page{pagesCount === 1 ? "" : "s"}</button>}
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
