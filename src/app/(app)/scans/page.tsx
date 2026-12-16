"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { PageHeading } from "@/components/page-heading";
import { ScanIcon } from "@/components/scan/scan-icon";
import { ScanFlow, type ScanStart } from "@/components/scan/scan-flow";
import { RESUME_EVENT } from "@/lib/scan/session";
import { CloudCheck, CloudOff, Download, ExternalLink, FileText, RefreshCw, Share, Trash2, Upload } from "@/components/icons";
import { deleteScan, getScan, updateScan, useScans, type ScanSummary } from "@/lib/scan/library";
import { backUpScan, scanPdf, syncScans } from "@/lib/scan/backup";
import { useScanDevice } from "@/lib/scan/device";
import { uploadUserFile } from "@/lib/upload-user-file";
import { useMe } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const STATUS: Record<ScanSummary["status"], { label: string; tone: string }> = {
  "turned-in": { label: "Turned in", tone: "bg-success/12 text-success" },
  saved: { label: "In Canvas files", tone: "bg-accent-soft text-accent" },
  kept: { label: "Scanned", tone: "bg-overlay-hover text-foreground-muted" },
};
const mb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

/** The scan's PDF as a file, downloading it first if it was backed up from
 * another device (with a toast while it comes down). */
async function pdfFile(id: string): Promise<File | null> {
  const r = await getScan(id);
  if (!r) return null;
  if (r.pdf) return new File([r.pdf], r.name, { type: "application/pdf" });
  const t = toast.loading("Downloading your scan…");
  try {
    const pdf = await scanPdf(id, (done, of) => { if (of > 1) toast.loading(`Downloading your scan… ${Math.round((done / of) * 100)}%`, { id: t }); });
    toast.dismiss(t);
    return pdf ? new File([pdf], r.name, { type: "application/pdf" }) : null;
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Couldn't download it. Try again.", { id: t });
    return null;
  }
}

function openFile(f: File) {
  const url = URL.createObjectURL(f);
  window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Every scan made on this device: look at it again, share it, save it to
 * Canvas or delete it. New scans are kept here by themselves. */
export default function ScansPage() {
  const scans = useScans();
  const scanHere = useScanDevice();
  const { data: me } = useMe();
  const connected = !!me?.canvasConnection;
  const [start, setStart] = useState<ScanStart | null>(null);
  // Pick up scans made on the student's other devices; /scans?open=<id>
  // (a file attached to a task) gets it ready, then one tap opens it
  // (opening a window without a tap would be blocked).
  useEffect(() => {
    const u = new URL(window.location.href);
    const want = u.searchParams.get("open");
    if (want) {
      u.searchParams.delete("open");
      window.history.replaceState(window.history.state, "", u.pathname + u.search);
    }
    void syncScans().then(async () => {
      if (!want) return;
      const f = await pdfFile(want);
      if (!f) { if (!(await getScan(want))) toast.error("That file isn't in your Scans anymore."); return; }
      toast.success(f.name.replace(/\.pdf$/i, ""), { description: "Ready to open", action: { label: "Open", onClick: () => openFile(f) }, duration: 10_000 });
    });
  }, []);
  // /scans?scan=1 (the app icon's Scan shortcut): straight to the camera.
  useEffect(() => {
    const u = new URL(window.location.href);
    if (u.searchParams.get("scan") !== "1") return;
    u.searchParams.delete("scan");
    window.history.replaceState(window.history.state, "", u.pathname + u.search);
    if (scanHere) queueMicrotask(() => setStart({ kind: "camera" }));
  }, [scanHere]);
  // "Resume" on a scan that was cut off, while already on this page.
  useEffect(() => {
    const open = () => setStart({ kind: "camera" });
    window.addEventListener(RESUME_EVENT, open);
    return () => window.removeEventListener(RESUME_EVENT, open);
  }, []);

  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <PageHeading
        title="Scans"
        subtitle="Every scan you make in Docket, backed up to your account and on all your devices."
        actions={scanHere ? (
          <button type="button" onClick={() => setStart({ kind: "camera" })} className="glass-tint flex h-10 items-center gap-2 rounded-full px-4 text-[14px] font-semibold text-accent-foreground">
            <ScanIcon className="size-4" /> Scan
          </button>
        ) : undefined}
      />
      {scans === null ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="lg-skeleton aspect-[3/4] rounded-[20px] bg-overlay-hover" />)}</div>
      ) : scans.length === 0 ? (
        <div className="glass mt-5 flex flex-col items-center gap-3 rounded-[24px] px-6 py-12 text-center">
          <ScanIcon className="size-9 text-accent" />
          <p className="text-[17px] font-semibold text-foreground">No scans yet</p>
          <p className="max-w-sm text-pretty text-[14px] text-foreground-muted">
            {scanHere ? "Scan a worksheet and it's kept here, ready to turn in, share or save to Canvas." : "Scan homework from Docket on your phone or iPad. Your scans show up here too."}
          </p>
          {scanHere && <button type="button" onClick={() => setStart({ kind: "camera" })} className="glass-tint mt-1 flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold text-accent-foreground"><ScanIcon className="size-4" /> Scan something</button>}
        </div>
      ) : (
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {scans.map((s) => <ScanCard key={s.id} scan={s} connected={connected} />)}
        </ul>
      )}
      {start && (
        <ScanFlow
          start={start}
          onClose={() => setStart(null)}
          assignmentName="Scan"
          saveLabel={connected ? "Save to my Canvas files" : "Keep it"}
          onSave={async (pdf) => { if (connected) await saveToCanvas(pdf); }}
        />
      )}
    </div>
  );
}

async function saveToCanvas(pdf: File) {
  const id = toast.loading("Saving to your Canvas files…");
  try {
    await uploadUserFile(pdf, { folderPath: "Docket scans" });
    toast.success("Saved to your Canvas files, folder Docket scans", { id });
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Couldn't save it. Try again.", { id });
    throw e;
  }
}

function ScanCard({ scan, connected }: { scan: ScanSummary; connected: boolean }) {
  const [thumb, setThumb] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => {
    if (!scan.thumb) return;
    const url = URL.createObjectURL(scan.thumb);
    const t = setTimeout(() => setThumb(url), 0);
    return () => { clearTimeout(t); URL.revokeObjectURL(url); };
  }, [scan.thumb]);
  const st = STATUS[scan.status];
  const when = DateTime.fromMillis(scan.createdAt).toFormat("LLL d, h:mm a");

  async function open() {
    const f = await pdfFile(scan.id);
    if (f) openFile(f);
  }
  async function share() {
    const f = await pdfFile(scan.id);
    if (!f) return;
    if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: scan.name }).catch(() => {}); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = scan.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }
  async function toCanvas() {
    const f = await pdfFile(scan.id);
    if (!f) return;
    setBusy(true);
    try { await saveToCanvas(f); await updateScan(scan.id, { status: "saved" }); } catch { /* toast said so */ } finally { setBusy(false); }
  }
  const canShareFiles = typeof navigator !== "undefined" && !!navigator.canShare;

  return (
    <li className="glass flex min-w-0 flex-col overflow-hidden rounded-[20px]">
      <button type="button" onClick={() => void open()} aria-label={`Open ${scan.name}`} className="relative grid aspect-[8.5/11] place-items-center overflow-hidden bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {thumb ? <img src={thumb} alt="" className="size-full object-cover object-top" /> : <FileText className="size-8 text-black/30" />}
        <span className={cn("absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-semibold backdrop-blur", st.tone)}>{st.label}</span>
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 p-3">
        <p className="truncate text-[14px] font-semibold text-foreground">{scan.name.replace(/\.pdf$/i, "")}</p>
        <p className="truncate text-[12px] text-foreground-muted">{[scan.courseName, when].filter(Boolean).join(" · ")}</p>
        <p className="text-[12px] text-foreground-subtle">{scan.pages ? `${scan.pages} page${scan.pages === 1 ? "" : "s"} · ` : ""}{mb(scan.size)}</p>
        <BackupLine scan={scan} />
        {confirmDelete ? (
          <>
            <p className="mt-1.5 text-[12px] leading-snug text-foreground-muted">{scan.backup === "saved" ? "Delete everywhere: this device, your account and your other devices." : "Deletes it from this device."}</p>
            <div className="mt-2 flex gap-1.5">
              <button type="button" onClick={() => setConfirmDelete(false)} className="glass-control h-9 flex-1 rounded-full text-[13px] font-semibold">Keep</button>
              <button type="button" onClick={() => void deleteScan(scan.id)} className="h-9 flex-1 rounded-full bg-danger text-[13px] font-semibold text-white">Delete</button>
            </div>
          </>
        ) : (
          <div className="mt-2 flex items-center gap-1">
            <IconButton label="Open" onClick={() => void open()}><ExternalLink className="size-4" /></IconButton>
            <IconButton label={canShareFiles ? "Share" : "Download"} onClick={() => void share()}>{canShareFiles ? <Share className="size-4" /> : <Download className="size-4" />}</IconButton>
            {connected && scan.status === "kept" && <IconButton label="Save to Canvas files" disabled={busy} onClick={() => void toCanvas()}><Upload className="size-4" /></IconButton>}
            <span className="flex-1" />
            <IconButton label="Delete" onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" /></IconButton>
          </div>
        )}
      </div>
    </li>
  );
}

/** Where the backup stands: Saved, Uploading, or On this device only + Retry. */
function BackupLine({ scan }: { scan: ScanSummary }) {
  const [retrying, setRetrying] = useState(false);
  if (scan.backup === "saved") {
    return <p className="mt-0.5 flex items-center gap-1 text-[12px] text-foreground-subtle"><CloudCheck className="size-3.5 text-success" />{scan.onDevice ? "Saved" : "Saved · downloads when opened"}</p>;
  }
  if (scan.backup === "uploading" || retrying) {
    return <p className="mt-0.5 flex items-center gap-1 text-[12px] text-foreground-subtle"><RefreshCw className="size-3.5 animate-spin text-accent [animation-duration:1.4s]" />Uploading…</p>;
  }
  return (
    <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[12px] text-foreground-subtle">
      <CloudOff className="size-3.5 shrink-0" />
      <span className="truncate" title={scan.backupError && scan.backupError !== "offline" ? scan.backupError : undefined}>On this device only</span>
      <button
        type="button"
        onClick={() => { setRetrying(true); void backUpScan(scan.id).then((ok) => { setRetrying(false); if (!ok) toast.error(navigator.onLine ? "Couldn't back it up. Try again in a moment." : "You're offline. It backs up when you're back online."); }); }}
        className="-my-1 ml-auto shrink-0 rounded-full px-2 py-1 font-semibold text-accent hover:bg-accent-soft"
      >
        Retry
      </button>
    </p>
  );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid size-9 place-items-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground disabled:opacity-50">
      {children}
    </button>
  );
}
