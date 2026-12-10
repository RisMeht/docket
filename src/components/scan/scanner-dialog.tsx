"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FileText, Palette, Plus, RotateCcw, Trash2, X, ChevronLeft, Loader2 } from "@/components/icons";
import { ScanIcon } from "@/components/scan/scan-icon";
import { applyFilter, insetQuad, rotate, scanFileName, type Filter, type Pixels, type Quad } from "@/lib/scan/geometry";
import { detectBest, flatten, toCorners, toQuad, warmUp, loadScanic } from "@/lib/scan/scanic";
import { LiveCamera } from "@/components/scan/live-camera";
import { cn } from "@/lib/utils";

/** A scanned page: the photo, where the page is in it, and how to show it. */
type Page = { src: HTMLCanvasElement; quad: Quad; rot: number; filter: Filter; flat: Pixels; thumb: string };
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

const baseName = (assignment: string) => scanFileName(assignment).replace(/\.pdf$/i, "");
const withPdf = (name: string, fallback: string) => `${(name.trim() || fallback).replace(/[\\/:*?"<>|]+/g, " ").replace(/\.pdf$/i, "").slice(0, 120)}.pdf`;
const NEXT_FILTER: Record<Filter, Filter> = { auto: "bw", bw: "color", color: "original", original: "auto" };

async function loadCanvas(f: File): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(f, { imageOrientation: "from-image" } as ImageBitmapOptions);
  const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return c;
}
async function build(src: HTMLCanvasElement, quad: Quad, rot: number, filter: Filter): Promise<Page> {
  const page: Page = { src, quad, rot, filter, flat: await flatten(src, quad), thumb: "" };
  page.thumb = thumbOf(page);
  return page;
}

/** A hidden camera input. Clicking it inside a tap opens the phone's camera
 * straight away (no menu); on a computer it opens the file picker. */
export function CameraInput({ inputRef, onFiles }: { inputRef: React.RefObject<HTMLInputElement | null>; onFiles: (f: File[]) => void }) {
  return <input ref={inputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) onFiles(f); }} />;
}

/**
 * The homework scanner, built like Google's ML Kit Document Scanner:
 * tap Scan, the camera opens, the page is found, cropped, flattened and
 * cleaned up on its own, and you land on the review: every page as a
 * thumbnail, + for the next page, and Crop, Rotate, Filter, Delete for the
 * one you're on. Done makes one PDF under 10 MB. Photos or a PDF can be
 * imported instead. (ML Kit itself is Android-only and can't run in a web
 * page; see docs/SCANNER_OPTIONS.md.)
 */
export function ScannerDialog({ open, onOpenChange, assignmentName, onDone, doneLabel = "Use this PDF", onSave, firstShot }: { open: boolean; onOpenChange: (v: boolean) => void; assignmentName: string; onDone: (pdf: File) => void; doneLabel?: string; onSave?: (pdf: File) => Promise<void>; firstShot?: File[] | null }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent phone="full" showClose={false} className="flex h-[min(860px,92dvh)] max-w-[720px] flex-col overflow-hidden rounded-[28px] p-0">
        <DialogTitle className="sr-only">Scan homework</DialogTitle>
        <DialogDescription className="sr-only">Take a photo of each page. Docket finds the page, crops it and makes one PDF.</DialogDescription>
        {open && <Scanner assignmentName={assignmentName} doneLabel={doneLabel} firstShot={firstShot ?? null} onClose={() => onOpenChange(false)} onDone={(f) => { onDone(f); onOpenChange(false); }} onSave={onSave ? async (f) => { await onSave(f); onOpenChange(false); } : undefined} />}
      </DialogContent>
    </Dialog>
  );
}

function Scanner({ assignmentName, doneLabel, firstShot, onClose, onDone, onSave }: { assignmentName: string; doneLabel: string; firstShot: File[] | null; onClose: () => void; onDone: (pdf: File) => void; onSave?: (pdf: File) => Promise<void> }) {
  const [pages, setPages] = useState<Page[]>([]);
  const [sel, setSel] = useState(0);
  // The live camera first (like ML Kit and the iPhone's own scanner); the
  // review once you tap Done; the corner editor from the review's Crop.
  const [view, setView] = useState<"camera" | "review" | "crop">(firstShot?.length ? "review" : "camera");
  const [pdf, setPdf] = useState<File | null>(null);
  const [name, setName] = useState(() => baseName(assignmentName));
  const [working, setWorking] = useState(0);
  const [busy, setBusy] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const importer = useRef<HTMLInputElement>(null);

  useEffect(() => { warmUp(); }, []);

  // Pages are added in the order they were taken, even though each one is
  // cut out in the background while the camera keeps going.
  const queue = useRef(Promise.resolve());
  function addShot(photo: HTMLCanvasElement, hint: Quad | null) {
    setWorking((n) => n + 1);
    queue.current = queue.current.then(async () => {
      try {
        const page = await build(photo, await detectBest(photo, hint), 0, "auto");
        setPages((cur) => { setSel(cur.length); return [...cur, page]; });
      } catch {
        toast.error("Couldn't read that page. Try again.");
      } finally {
        setWorking((n) => n - 1);
      }
    });
  }

  async function add(files: File[]) {
    const pdfs = files.filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
    if (pdfs.length) {
      if (pdfs[0].size > MAX_PDF) return void toast.error("That PDF is over 10 MB.");
      setPdf(pdfs[0]);
      setView("review");
      return;
    }
    const imgs = files.filter((f) => f.type.startsWith("image/") || /\.(heic|jpe?g|png|webp)$/i.test(f.name));
    if (!imgs.length) return;
    setView("review");
    for (const f of imgs) {
      try {
        addShot(await loadCanvas(f), null);
      } catch {
        toast.error("Couldn't read that photo. Try again.");
      }
    }
  }

  // A photo taken before the scanner opened.
  const took = useRef(false);
  useEffect(() => {
    if (took.current || !firstShot?.length) return;
    took.current = true;
    void add(firstShot);
  }, [firstShot]);

  async function update(i: number, patch: Partial<Pick<Page, "rot" | "filter" | "quad">>) {
    const p = pages[i];
    if (!p) return;
    if (patch.quad) {
      setWorking((n) => n + 1);
      try {
        const n = await build(p.src, patch.quad, p.rot, p.filter);
        setPages((cur) => cur.map((x, k) => (k === i ? n : x)));
      } finally {
        setWorking((n) => n - 1);
      }
      return;
    }
    setPages((cur) => cur.map((x, k) => { if (k !== i) return x; const n = { ...x, ...patch }; n.thumb = thumbOf(n); return n; }));
  }
  const remove = (i: number) => {
    const n = pages.filter((_, k) => k !== i);
    setPages(n);
    setSel(Math.max(0, Math.min(i, n.length - 1)));
    if (!n.length && !pdf) setView("camera");
  };

  async function finish(save: boolean) {
    setBusy(true);
    try {
      const fileName = withPdf(name, baseName(assignmentName));
      let out: File | null = null;
      if (pdf) out = new File([pdf], fileName, { type: "application/pdf" });
      else {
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

  const pickers = (
    <>
      <CameraInput inputRef={camera} onFiles={(f) => void add(f)} />
      <input ref={importer} type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) void add(f); }} />
    </>
  );

  if (view === "camera") {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-black text-white">
        {pickers}
        <LiveCamera
          count={pages.length + working}
          lastThumb={pages[pages.length - 1]?.thumb}
          onShot={addShot}
          onClose={pages.length || working ? () => setView("review") : onClose}
          onDone={() => setView("review")}
          onImport={() => importer.current?.click()}
          onNoCamera={() => camera.current?.click()}
        />
      </div>
    );
  }

  const page = pages[sel];
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black text-white">
      {pickers}
      <header className="flex items-center justify-between gap-2 px-3 pb-2 pt-[max(12px,var(--sat,0px))]">
        <button type="button" onClick={view === "crop" ? () => setView("review") : onClose} className="grid size-11 place-items-center rounded-full bg-white/10" aria-label={view === "crop" ? "Back" : "Close scanner"}>
          {view === "crop" ? <ChevronLeft className="size-5" /> : <X className="size-5" />}
        </button>
        <p className="min-w-0 truncate text-[15px] font-semibold">{view === "crop" ? "Drag the corners" : pdf ? "Your PDF" : `${pages.length} page${pages.length === 1 ? "" : "s"}`}</p>
        <span className="size-11" />
      </header>

      {view === "crop" && page ? (
        <CropStep photo={page.src} quad={page.quad} onUse={(q) => { void update(sel, { quad: q }); setView("review"); }} />
      ) : (
        <>
          <div className="relative grid min-h-0 flex-1 place-items-center p-3">
            {pdf ? (
              <div className="flex flex-col items-center gap-3 rounded-[22px] bg-white/8 p-8 text-center">
                <FileText className="size-10 text-white/80" />
                <p className="text-[13px] text-white/60">{(pdf.size / 1024 / 1024).toFixed(1)} MB</p>
              </div>
            ) : page ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={page.thumb} alt={`Page ${sel + 1}`} className="max-h-full max-w-full rounded-lg object-contain shadow-2xl" />
            ) : null}
            {working > 0 && <span className="absolute inset-0 grid place-items-center bg-black/40"><Loader2 className="size-8 animate-spin" /></span>}
          </div>
          {!pdf && page && (
            <div className="flex items-center justify-center gap-2 py-2" role="toolbar" aria-label="Page">
              <Tool label="Crop" onClick={() => setView("crop")}><ScanIcon className="size-5" /></Tool>
              <Tool label="Rotate" onClick={() => void update(sel, { rot: (page.rot + 1) % 4 })}><RotateCcw className="size-5 -scale-x-100" /></Tool>
              <Tool label={FILTERS.find((f) => f.id === page.filter)!.label} onClick={() => void update(sel, { filter: NEXT_FILTER[page.filter] })}><Palette className="size-5" /></Tool>
              <Tool label="Delete" onClick={() => remove(sel)}><Trash2 className="size-5" /></Tool>
            </div>
          )}
          {!pdf && (
            <ul className="flex gap-2 overflow-x-auto px-3 pb-2" aria-label="Pages">
              {pages.map((p, i) => (
                <li key={i} className="shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <button type="button" onClick={() => setSel(i)} aria-label={`Page ${i + 1}`} className={cn("block h-16 w-12 overflow-hidden rounded-md ring-2", i === sel ? "ring-white" : "ring-transparent")}><img src={p.thumb} alt="" className="size-full object-cover" /></button>
                </li>
              ))}
              <li className="shrink-0"><button type="button" onClick={() => setView("camera")} aria-label="Scan another page" className="grid h-16 w-12 place-items-center rounded-md bg-white/12"><Plus className="size-5" /></button></li>
            </ul>
          )}
          <div className="flex flex-col gap-2 px-3 pb-[max(12px,var(--sab,0px))] pt-1">
            <label className="flex h-10 items-center gap-2 rounded-full bg-white/10 px-4 text-[14px]">
              <input value={name} onChange={(e) => setName(e.target.value)} aria-label="File name" className="min-w-0 flex-1 bg-transparent text-[16px] text-white outline-none" />
              <span className="shrink-0 text-white/50">.pdf</span>
            </label>
            <div className="flex gap-2">
              {onSave && <button type="button" disabled={busy || working > 0 || (!pdf && !pages.length)} onClick={() => void finish(true)} className="h-12 flex-1 rounded-full bg-white/12 text-[15px] font-semibold disabled:opacity-60">Save to notes</button>}
              <button type="button" disabled={busy || working > 0 || (!pdf && !pages.length)} onClick={() => void finish(false)} className="h-12 flex-[2] rounded-full bg-accent text-[16px] font-semibold text-accent-foreground disabled:opacity-60">{busy ? "Making the PDF…" : doneLabel}</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const Tool = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" onClick={onClick} className="flex min-w-16 flex-col items-center gap-1 rounded-2xl px-2 py-1.5 text-[11px] font-semibold text-white/85 active:bg-white/10">
    {children}
    {label}
  </button>
);

/** scanic's corner editor: big touch targets and a magnifier under your finger. */
function CropStep({ photo, quad, onUse }: { photo: HTMLCanvasElement; quad: Quad; onUse: (q: Quad) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<{ getCorners: () => import("scanic").CornerPoints; setCorners: (c: import("scanic").CornerPoints) => boolean; destroy: () => void } | null>(null);
  useEffect(() => {
    let dead = false;
    void loadScanic().then((s) => {
      if (dead || !host.current) return;
      editor.current = s.createCornerEditor({
        container: host.current,
        image: photo,
        corners: toCorners(quad),
        magnifier: { enabled: true, zoom: 2.2, size: 120 },
        toolbar: { enabled: false },
        handleHitArea: 48,
        theme: { accent: "#38bdf8", mask: "rgb(0 0 0 / .5)", handleSize: 22, handleColor: "#fff", handleRingColor: "#38bdf8" },
      });
    });
    return () => { dead = true; editor.current?.destroy(); editor.current = null; };
  }, [photo, quad]);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={host} className="relative min-h-0 flex-1 touch-none select-none p-4" />
      <div className="flex gap-2 px-4 pb-[max(16px,var(--sab,0px))]">
        <button type="button" onClick={() => editor.current?.setCorners(toCorners(insetQuad(photo.width, photo.height, 0)))} className="h-12 flex-1 rounded-full bg-white/12 text-[15px] font-semibold">Whole photo</button>
        <button type="button" onClick={() => { const c = editor.current?.getCorners(); onUse(c ? toQuad(c) : quad); }} className="h-12 flex-[2] rounded-full bg-white text-[15px] font-semibold text-black">Keep page</button>
      </div>
    </div>
  );
}
