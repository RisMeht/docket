"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FileText, Loader2, X } from "@/components/icons";
import { ScanIcon } from "@/components/scan/scan-icon";
import type { DocketScanner as Scanner, ScanDone } from "@/components/scan/docket-scanner";
import { MAX_SCAN_PDF, scanFileName, withPdf } from "@/lib/scan/files";
import { saveScan, updateScan } from "@/lib/scan/library";
import { cn } from "@/lib/utils";

/** How a scan starts: the camera, or files the student already picked (the
 * iPhone's own scanner hands back a PDF; photos go through our crop and
 * clean-up). */
export type ScanStart = { kind: "camera" } | { kind: "files"; files: File[] };

const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const isImage = (f: File) => f.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name);
const mb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);


// The scanner's code and its detectors load on first use (or a little
// before: hover, idle in a turn-in card).
let mod: Promise<typeof import("@/components/scan/docket-scanner")> | null = null;
const loadScannerUi = () => (mod ??= import("@/components/scan/docket-scanner").catch((e) => { mod = null; throw e; }));
export const warmScanner = () => { void loadScannerUi().then((m) => m.warmEngine()).catch(() => {}); };

/**
 * Scan homework: Docket's own scanner (camera with a live outline and auto
 * capture, flash, review with filters and crop, PDF), then the confirm
 * sheet (preview, rename, Turn in to Canvas with a confirm, or Save to
 * scans / the page's own save).
 */
export function ScanFlow({ start, onClose, assignmentName, assignmentId, courseName, saveLabel, alsoSending = 0, onTurnIn, onSave, saveToScans }: {
  start: ScanStart | null;
  onClose: () => void;
  assignmentName: string;
  /** Kept with the scan in Scans. */
  assignmentId?: string | null;
  courseName?: string | null;
  /** The Save button's words (with `onSave`). */
  saveLabel?: string;
  /** Files already attached, which go with the scan when it's turned in. */
  alsoSending?: number;
  /** Adds the PDF to the turn-in and sends it, through the panel's own flow. */
  onTurnIn?: (pdf: File) => void;
  onSave?: (pdf: File) => Promise<void>;
  /** Offer "Save to scans": keep it (with the name typed) in Scans and say so. */
  saveToScans?: boolean;
}) {
  const router = useRouter();
  const [stage, setStage] = useState<"scanner" | "confirm" | "fallback" | null>(null);
  const [photos, setPhotos] = useState<File[] | undefined>(undefined);
  const [Ui, setUi] = useState<typeof Scanner | null>(null);
  const [result, setResult] = useState<{ pdf: Blob; pages: number; preview: string | null } | null>(null);
  const [why, setWhy] = useState<string>("");
  const [run, setRun] = useState(0);
  const picker = useRef<HTMLInputElement>(null);
  const title = scanFileName(assignmentName).replace(/\.pdf$/i, "");

  const savedId = useRef<string | null>(null);
  const saving = useRef<Promise<string | null> | null>(null);
  const lastScan = useRef<{ pages: number; firstPage: Blob | null } | null>(null);
  function finish(r: ScanDone | { pdf: Blob; pages: number; firstPage: Blob | null }) {
    // Every scan is kept in Scans on this device, whatever happens next.
    savedId.current = null;
    lastScan.current = { pages: r.pages, firstPage: r.firstPage };
    saving.current = saveScan({ name: scanFileName(assignmentName), pages: r.pages, size: r.pdf.size, assignmentId: assignmentId ?? null, assignmentName, courseName: courseName ?? null, pdf: r.pdf, thumb: r.firstPage })
      .then((id) => { savedId.current = id; return id; })
      .catch(() => null /* private mode or storage full: the scan still works */);
    setResult((old) => {
      if (old?.preview) URL.revokeObjectURL(old.preview);
      return { pdf: r.pdf, pages: r.pages, preview: r.firstPage ? URL.createObjectURL(r.firstPage) : null };
    });
    setStage("confirm");
  }

  function openScanner(files?: File[]) {
    setPhotos(files);
    setRun((n) => n + 1);
    setStage("scanner");
    if (!Ui) {
      void loadScannerUi().then((m) => setUi(() => m.DocketScanner)).catch(() => {
        setWhy("The scanner didn't open. Check your connection, or add photos of your work.");
        setStage("fallback");
      });
    }
  }

  function runFiles(files: File[]) {
    const pdf = files.find(isPdf);
    if (pdf) {
      if (pdf.size > MAX_SCAN_PDF) { toast.error("That PDF is over 10 MB."); return onClose(); }
      return finish({ pdf, pages: 0, firstPage: null });
    }
    const imgs = files.filter(isImage);
    if (!imgs.length) return onClose();
    openScanner(imgs);
  }

  // Start when asked. A new `start` object is a new scan.
  useEffect(() => {
    if (!start) return;
    queueMicrotask(() => { if (start.kind === "camera") openScanner(); else runFiles(start.files); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start]);

  /** "Save to scans": make sure it's stored (the save at the end of the
   * scan, or once more if that failed), under the name typed. */
  async function keepInScans(f: File) {
    let id = savedId.current ?? (await saving.current);
    if (!id) {
      id = await saveScan({ name: f.name, pages: lastScan.current?.pages ?? 0, size: f.size, assignmentId: assignmentId ?? null, assignmentName, courseName: courseName ?? null, pdf: f, thumb: lastScan.current?.firstPage ?? null }).catch(() => null);
      if (!id) {
        toast.error("Couldn't keep the scan on this device. Private Browsing or a full phone can block it.");
        throw new Error("not saved");
      }
      savedId.current = id;
    }
    await updateScan(id, { name: f.name, status: "kept" }).catch(() => {});
    toast.success("Saved to Scans", { description: f.name, action: { label: "Open", onClick: () => router.push("/scans") } });
  }

  const mark = (status: "turned-in" | "saved", name: string) => { const id = savedId.current; if (id) void updateScan(id, { status, name }).catch(() => {}); };
  const close = () => {
    if (result?.preview) URL.revokeObjectURL(result.preview);
    setResult(null);
    setStage(null);
    onClose();
  };

  return (
    <>
      <input ref={picker} type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) runFiles(f); }} />
      {stage === "scanner" && (Ui ? (
        <Ui
          key={run}
          title={title}
          initialFiles={photos}
          assignmentId={assignmentId}
          assignmentName={assignmentName}
          onDone={finish}
          onCancel={close}
          onBlocked={(w) => { setWhy(w); setStage("fallback"); }}
        />
      ) : <Opening onCancel={close} />)}
      {stage === "fallback" && (
        <Dialog open onOpenChange={(v) => { if (!v) close(); }}>
          <DialogContent classic className="max-w-[420px] p-6">
            <DialogTitle className="text-[18px] font-semibold tracking-tight">Scan homework</DialogTitle>
            <DialogDescription className="mt-1 text-[14px] leading-snug text-foreground-muted">{why}</DialogDescription>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={() => picker.current?.click()} className="glass-tint h-12 rounded-full text-[15px] font-semibold text-accent-foreground">Add photos or a PDF</button>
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
          onRescan={() => openScanner()}
          saveLabel={onSave ? saveLabel : "Save to scans"}
          onTurnIn={onTurnIn ? (f) => { onTurnIn(f); mark("turned-in", f.name); close(); } : undefined}
          onSave={onSave ? async (f) => { await onSave(f); mark("saved", f.name); close(); } : saveToScans ? async (f) => { await keepInScans(f); close(); } : undefined}
        />
      )}
    </>
  );
}

/** Full screen at once, so the tap answers immediately while the scanner loads. */
function Opening({ onCancel }: { onCancel: () => void }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { queueMicrotask(() => setMounted(true)); }, []);
  if (!mounted) return null;
  return createPortal(
    <div data-docket="" data-scan-ui="" style={{ pointerEvents: "auto" }} className="scan-opening fixed inset-0 z-[2147483000] flex flex-col items-center justify-center gap-3 bg-black text-white" role="status" aria-live="polite">
      <button type="button" onClick={onCancel} aria-label="Close scanner" className="absolute left-4 top-[calc(var(--sat,0px)+12px)] grid size-10 place-items-center rounded-full bg-white/12"><X className="size-5" /></button>
      <ScanIcon className="size-9 text-[#5b9eff]" />
      <p className="flex items-center gap-2 text-[15px] font-medium"><Loader2 className="size-4 animate-spin" />Opening the camera…</p>
    </div>,
    document.body,
  );
}

function ConfirmSheet({ result, assignmentName, saveLabel, alsoSending, onClose, onRescan, onTurnIn, onSave }: {
  result: { pdf: Blob; pages: number; preview: string | null };
  saveLabel?: string;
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
      <DialogContent classic className="max-w-[440px] p-5 sm:p-6">
        <DialogTitle className="text-[18px] font-semibold tracking-tight">Your scan</DialogTitle>
        <DialogDescription className="sr-only">Check the scan, rename it, then turn it in or save it.</DialogDescription>
        <div className="mt-3 flex gap-4">
          <div className="grid aspect-[8.5/11] w-28 shrink-0 place-items-center overflow-hidden rounded-[12px] bg-white shadow-[0_6px_20px_rgb(0_0_0/0.18)] ring-1 ring-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {result.preview ? <img src={result.preview} alt="First page of your scan" className="size-full object-cover object-top" /> : <FileText className="size-8 text-foreground-subtle" />}
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
            <p className="text-[14px] font-semibold text-foreground">{result.pages ? `${result.pages} page${result.pages === 1 ? "" : "s"}` : "PDF"} · <span className="tabular-nums">{mb(result.pdf.size)}</span></p>
            <p className="line-clamp-2 text-[13px] text-foreground-muted">For {assignmentName}</p>
            <p className="text-[12px] text-foreground-subtle">Kept in Scans on this device</p>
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
                {saving ? "Saving…" : saveLabel ?? "Save"}
              </button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
