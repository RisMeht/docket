"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FileText, Loader2, X } from "@/components/icons";
import { ScanIcon } from "@/components/scan/scan-icon";
import { cameraBlocked, loadScanner, pdfFromImages, scan, ScannerUnavailable, type ScanResult } from "@/lib/scan/sdk";
import { isAppleTouch, MAX_SCAN_PDF, scanFileName, withPdf } from "@/lib/scan/files";
import { cn } from "@/lib/utils";

/** How a scan starts: the SDK's camera, or files the student already picked
 * (the iPhone's own scanner hands back a PDF; photos go through the SDK's
 * crop). */
export type ScanStart = { kind: "camera" } | { kind: "files"; files: File[] };

const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const isImage = (f: File) => f.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name);
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(n < 1024 * 1024 ? 2 : 1)} MB`;

/** True on iPhone and iPad, where the system file picker can run Apple's
 * Scan Documents. */
export function useAppleTouch(): boolean {
  const [v, setV] = useState(false);
  useEffect(() => { queueMicrotask(() => setV(isAppleTouch(navigator.userAgent, navigator.maxTouchPoints))); }, []);
  return v;
}

/** Warm the SDK chunk when the student is about to need it (hover, focus). */
export const warmScanner = () => { void loadScanner().catch(() => {}); };

/**
 * Scan homework: an instant full-screen black layer, then the Genius Scan
 * SDK's own camera, review and PDF; then Docket's confirm sheet (preview,
 * rename, Turn in to Canvas with a confirm, or Save to notes).
 */
export function ScanFlow({ start, onClose, assignmentName, alsoSending = 0, onTurnIn, onSave }: {
  start: ScanStart | null;
  onClose: () => void;
  assignmentName: string;
  /** Files already attached, which go with the scan when it's turned in. */
  alsoSending?: number;
  /** Adds the PDF to the turn-in and sends it, through the panel's own flow. */
  onTurnIn?: (pdf: File) => void;
  onSave?: (pdf: File) => Promise<void>;
}) {
  const [stage, setStage] = useState<"opening" | "confirm" | "fallback" | null>(null);
  const [result, setResult] = useState<{ pdf: Blob; pages: number; preview: string | null } | null>(null);
  const [why, setWhy] = useState<string>("");
  const runId = useRef(0);
  const picker = useRef<HTMLInputElement>(null);
  const apple = useAppleTouch();
  const title = scanFileName(assignmentName).replace(/\.pdf$/i, "");

  function finish(r: ScanResult | { pdf: Blob; pages: number; firstPage: Blob | null } | null) {
    console.warn("[scan] finish", !!r, r?.pages, r?.pdf.size);
    if (!r) return onClose();
    setResult((old) => {
      if (old?.preview) URL.revokeObjectURL(old.preview);
      return { pdf: r.pdf, pages: r.pages, preview: r.firstPage ? URL.createObjectURL(r.firstPage) : null };
    });
    setStage("confirm");
  }

  function fail(e: unknown) {
    console.warn("[scan] failed", e);
    const demo = e instanceof ScannerUnavailable && e.message === "demo";
    setWhy(demo
      ? "The scanner needs a quick reload before the next scan. Reload the page, or add photos below."
      : e instanceof ScannerUnavailable
        ? `${e.message} You can still add photos of your work.`
        : "The scanner didn't open. You can add photos of your work instead.");
    setStage("fallback");
  }

  async function runCamera() {
    const id = ++runId.current;
    setStage("opening");
    try {
      if (await cameraBlocked()) {
        if (id === runId.current) { setWhy("Docket can't use your camera. Allow it in your browser's site settings, or add photos of your work."); setStage("fallback"); }
        return;
      }
      const r = await scan({ source: "camera", title });
      if (id === runId.current) finish(r);
    } catch (e) {
      if (id === runId.current) fail(e);
    }
  }

  async function runFiles(files: File[]) {
    const id = ++runId.current;
    const pdf = files.find(isPdf);
    if (pdf) {
      if (pdf.size > MAX_SCAN_PDF) { toast.error("That PDF is over 10 MB."); return onClose(); }
      return finish({ pdf, pages: 0, firstPage: null });
    }
    const imgs = files.filter(isImage);
    if (!imgs.length) return onClose();
    setStage("opening");
    try {
      // Each photo goes through the SDK's crop and clean-up.
      const pages: Blob[] = [];
      for (const img of imgs) {
        const r = await scan({ source: "image", image: img, title });
        if (r) pages.push(r.firstPage);
      }
      if (id !== runId.current) return;
      if (!pages.length) return onClose();
      finish({ pdf: await pdfFromImages(pages, title), pages: pages.length, firstPage: pages[0] });
    } catch {
      // The SDK isn't available: photos still become one PDF (no crop).
      try {
        const { imagesToPdf } = await import("@/lib/images-to-pdf");
        const pdf = new File([await imagesToPdf(imgs, assignmentName)], scanFileName(assignmentName), { type: "application/pdf" });
        if (id === runId.current) finish({ pdf, pages: imgs.length, firstPage: imgs[0] });
      } catch {
        toast.error("Couldn't read those photos. Try again.");
        onClose();
      }
    }
  }

  // Start when asked. A new `start` object is a new scan.
  useEffect(() => {
    if (!start) return;
    queueMicrotask(() => { if (start.kind === "camera") void runCamera(); else void runFiles(start.files); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start]);

  useEffect(() => { console.warn("[scan] mount"); return () => { console.warn("[scan] unmount"); runId.current++; }; }, []);
  console.warn("[scan] render", stage);

  const close = () => {
    runId.current++;
    if (result?.preview) URL.revokeObjectURL(result.preview);
    setResult(null);
    setStage(null);
    onClose();
  };

  return (
    <>
      <input ref={picker} type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) void runFiles(f); }} />
      {stage === "opening" && <Opening onCancel={close} />}
      {stage === "fallback" && (
        <Dialog open onOpenChange={(v) => { if (!v) close(); }}>
          <DialogContent className="max-w-[420px] p-6">
            <DialogTitle className="text-[18px] font-semibold tracking-tight">Scan homework</DialogTitle>
            <DialogDescription className="mt-1 text-[14px] leading-snug text-foreground-muted">{why}</DialogDescription>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={() => picker.current?.click()} className="glass-tint h-12 rounded-full text-[15px] font-semibold text-accent-foreground">Add photos or a PDF</button>
              {why.includes("reload") && <button type="button" onClick={() => location.reload()} className="glass-control h-11 rounded-full text-[14px] font-semibold text-foreground">Reload</button>}
              {apple && <p className="px-2 text-center text-[12px] leading-snug text-foreground-subtle">On iPhone: tap Add, then Choose File, then ••• and Scan Documents.</p>}
            </div>
          </DialogContent>
        </Dialog>
      )}
      {stage === "confirm" && result && (
        <ConfirmSheet
          result={result}
          assignmentName={assignmentName}
          alsoSending={alsoSending}
          onClose={close}
          onRescan={() => void runCamera()}
          onTurnIn={onTurnIn ? (f) => { onTurnIn(f); close(); } : undefined}
          onSave={onSave ? async (f) => { await onSave(f); close(); } : undefined}
        />
      )}
    </>
  );
}

/** Full screen at once, so the tap answers immediately while the SDK loads. */
function Opening({ onCancel }: { onCancel: () => void }) {
  const [mounted, setMounted] = useState(false);
  // Steps aside the moment the SDK's own screen is on the page.
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    queueMicrotask(() => setMounted(true));
    const check = () => { if (document.querySelector("[data-scan-layer]")) setCovered(true); };
    const mo = new MutationObserver(check);
    mo.observe(document.body, { childList: true, subtree: false, attributes: true, attributeFilter: ["data-scan-layer"] });
    const t = setInterval(check, 100);
    return () => { mo.disconnect(); clearInterval(t); };
  }, []);
  if (!mounted || covered) return null;
  return createPortal(
    <div data-docket="" data-scan-ui="" className="scan-opening fixed inset-0 z-[2147483000] flex flex-col items-center justify-center gap-3 bg-[#191919] text-[#e9e9e7]" role="status" aria-live="polite">
      <button type="button" onClick={onCancel} aria-label="Close scanner" className="absolute left-3 top-[max(12px,env(safe-area-inset-top))] grid size-11 place-items-center rounded-full bg-white/10"><X className="size-5" /></button>
      <ScanIcon className="size-9 text-[#5b9eff]" />
      <p className="flex items-center gap-2 text-[15px] font-medium"><Loader2 className="size-4 animate-spin" />Opening the camera…</p>
    </div>,
    document.body,
  );
}

function ConfirmSheet({ result, assignmentName, alsoSending, onClose, onRescan, onTurnIn, onSave }: {
  result: { pdf: Blob; pages: number; preview: string | null };
  assignmentName: string;
  alsoSending: number;
  onClose: () => void;
  onRescan: () => void;
  onTurnIn?: (pdf: File) => void;
  onSave?: (pdf: File) => Promise<void>;
}) {
  const fallback = scanFileName(assignmentName).replace(/\.pdf$/i, "");
  const [name, setName] = useState(fallback);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const file = () => new File([result.pdf], withPdf(name, fallback), { type: "application/pdf" });
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-[440px] p-5 sm:p-6">
        <DialogTitle className="text-[18px] font-semibold tracking-tight">Your scan</DialogTitle>
        <DialogDescription className="sr-only">Check the scan, rename it, then turn it in or save it to your notes.</DialogDescription>
        <div className="mt-3 flex gap-4">
          <div className="grid aspect-[8.5/11] w-28 shrink-0 place-items-center overflow-hidden rounded-[12px] bg-white shadow-[0_6px_20px_rgb(0_0_0/0.18)] ring-1 ring-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {result.preview ? <img src={result.preview} alt="First page of your scan" className="size-full object-cover object-top" /> : <FileText className="size-8 text-foreground-subtle" />}
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
            <p className="text-[14px] font-semibold text-foreground">{result.pages ? `${result.pages} page${result.pages === 1 ? "" : "s"}` : "PDF"} · <span className="tabular-nums">{mb(result.pdf.size)}</span></p>
            <p className="line-clamp-2 text-[13px] text-foreground-muted">For {assignmentName}</p>
            <button type="button" onClick={onRescan} className="mt-1 self-start text-[13px] font-semibold text-accent">Scan again</button>
          </div>
        </div>
        <label className="glass-control mt-4 flex h-11 items-center gap-2 rounded-full px-4">
          <span className="sr-only">File name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} aria-label="File name" className="min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-none" />
          <span className="shrink-0 text-[14px] text-foreground-subtle">.pdf</span>
        </label>
        {confirming ? (
          <div className="mt-4 rounded-[18px] bg-accent-soft p-4">
            <p className="text-[14px] font-semibold text-foreground">Turn in to Canvas now?</p>
            <p className="mt-0.5 text-[13px] leading-snug text-foreground-muted">{withPdf(name, fallback)}{alsoSending ? ` and ${alsoSending === 1 ? "the file you added" : `the ${alsoSending} files you added`}` : ""} go{alsoSending ? "" : "es"} to your teacher for {assignmentName}.</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => setConfirming(false)} className="glass-control h-11 flex-1 rounded-full text-[14px] font-semibold text-foreground">Not yet</button>
              <button type="button" autoFocus onClick={() => onTurnIn?.(file())} className="glass-tint h-11 flex-[2] rounded-full text-[15px] font-semibold text-accent-foreground">Turn in</button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-2">
            {onTurnIn && <button type="button" onClick={() => setConfirming(true)} className="glass-tint h-12 rounded-full text-[15px] font-semibold text-accent-foreground">Turn in to Canvas</button>}
            {onSave && (
              <button type="button" disabled={saving} onClick={async () => { setSaving(true); try { await onSave(file()); } finally { setSaving(false); } }} className={cn("glass-control h-11 rounded-full text-[14px] font-semibold text-foreground disabled:opacity-60")}>
                {saving ? "Saving…" : "Save to notes"}
              </button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
