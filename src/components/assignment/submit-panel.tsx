"use client";
import { ScanFlow, warmScanner, type ScanStart } from "@/components/scan/scan-flow";
import { RESUME_EVENT } from "@/lib/scan/session";
import { ScanIcon } from "@/components/scan/scan-icon";
import { friendlyCourseName } from "@/lib/course-name";
import { scanDevice, useScanDevice } from "@/lib/scan/device";
import { CALM_EASE, MOTION, CALM_TRANSITION } from "@/lib/motion";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { mutate as globalMutate } from "swr";
import { AnimatePresence, motion } from "framer-motion";
import { Upload, FileText, Link2, X, PenLine, Check, Camera, Plus, ArrowRight, AlertCircle, ExternalLink, Info, Send, Mic, FolderOpen, ImagePlus } from "@/components/icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { HANDOFF_EVENT, takeHandedFiles } from "@/lib/share-inbox";
import type { AssignmentDTO } from "@/lib/types";
import { clearDraft, loadDraft, loadDraftFiles, saveDraft, saveDraftFiles, wordCount } from "@/lib/drafts";
import { Writer } from "@/components/assignment/writer";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { SubmissionReceipt } from "@/components/assignment/submission-receipt";
import { MediaRecorderPanel } from "@/components/assignment/media-recorder";
import { uploadRecording } from "@/lib/upload-recording";
import { acceptAttr, extensionAllowed, formatExtensions } from "@/lib/submission-types";

export type DocketSubmitType = "online_upload" | "online_text_entry" | "online_url" | "media_recording";
type Mode = DocketSubmitType;

const TYPE_META: Record<Mode, { short: string; icon: (p: { className?: string }) => React.ReactNode }> = {
  online_upload: { short: "Upload", icon: Upload },
  online_text_entry: { short: "Write", icon: PenLine },
  online_url: { short: "Link", icon: Link2 },
  media_recording: { short: "Record", icon: Mic },
};

/** The ways of turning something in that Docket can handle itself. Anything
 * else (quizzes, discussions, external tools) has a separate workflow. */
export function docketSubmitTypes(types: string[]): DocketSubmitType[] {
  return (["online_upload", "online_text_entry", "online_url", "media_recording"] as const).filter((t) => types.includes(t));
}

// Files normally go straight from the browser to Canvas, with no size cap
// from Docket. If Canvas's storage won't take a direct upload, they're
// relayed through Docket instead, where Vercel caps a request at 4.5 MB.
const RELAY_MAX_BYTES = 4 * 1024 * 1024;
const EASE = CALM_EASE;

/** One-time tip under Photos / Files on phones. */
const TURN_IN_TIP_KEY = "docket-turnin-tip";
const DOC_EXTS = ["pdf", "doc", "docx", "pages", "key", "numbers", "ppt", "pptx", "xls", "xlsx", "txt", "rtf", "odt", "csv", "zip", "mp3", "m4a", "mp4", "mov"];
const IMAGE_EXTS = new Set(["jpg", "jpeg", "png", "heic", "heif", "gif", "webp", "bmp", "tif", "tiff"]);
/** What "Files" asks for: documents only (no image types), so iPhone opens
 *  the Files picker directly. Null when the assignment only takes pictures. */
export function filesPickerAccept(exts: string[] | null): string | null {
  const list = (exts ?? DOC_EXTS).map((e) => e.replace(/^\./, "").toLowerCase()).filter((e) => !IMAGE_EXTS.has(e));
  return list.length ? list.map((e) => `.${e}`).join(",") : null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// One object URL per file for thumbnails and previews, made on first use.
const objectUrls = new WeakMap<File, string>();
function fileUrl(file: File) {
  let url = objectUrls.get(file);
  if (!url) {
    url = URL.createObjectURL(file);
    objectUrls.set(file, url);
  }
  return url;
}
function releaseUrl(file: File) {
  const url = objectUrls.get(file);
  if (url) URL.revokeObjectURL(url);
  objectUrls.delete(file);
}

// A file's identity as the student picked it, so dropping the same file
// twice doesn't attach it twice (even after it's been shrunk).
const sourceKeys = new WeakMap<File, string>();
const keyOf = (f: File) => sourceKeys.get(f) ?? `${f.name}|${f.size}|${f.lastModified}`;

const isImage = (f: File) => f.type.startsWith("image/");


/** Phone photos are often 3–6 MB each. Big images are resized to a sharp
 * 2400px JPEG before they're attached, so a scanned worksheet goes through
 * instead of bouncing off the size limit. Anything that can't be decoded
 * (HEIC on desktop, SVG…) is left exactly as it was. */
const isHeic = (f: File) => /^image\/hei[cf](-sequence)?$/i.test(f.type) || /\.hei[cf]$/i.test(f.name);

/** iPhone photos (HEIC) become JPEGs before they're attached — most
 * browsers can't show them and teachers usually can't open them. The
 * converter only loads the first time it's needed. */
async function convertHeic(file: File): Promise<File> {
  try {
    const { default: heic2any } = await import("heic2any");
    const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.88 });
    const blob = Array.isArray(out) ? out[0] : out;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    toast.error(`Couldn't convert ${file.name}, so it'll upload as HEIC`);
    return file;
  }
}

/** Only used for the relay fallback, which has to fit under 4.5 MB. */
async function shrinkImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type) || file.size < 2 * 1024 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.86));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;
  }
}

/** Pasted screenshots all arrive as "image.png" — give each a name a
 * teacher can tell apart. */
function namePasted(f: File, i: number): File {
  if (f.name && f.name !== "image.png") return f;
  const t = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" }).replace(/:/g, ".");
  const ext = f.type.split("/")[1] ?? "png";
  return new File([f], `Screenshot ${t}${i ? ` (${i + 1})` : ""}.${ext}`, { type: f.type, lastModified: f.lastModified });
}

const EXT_TONE: Record<string, string> = {
  pdf: "#ef4444",
  doc: "#3b82f6",
  docx: "#3b82f6",
  pages: "#f59e0b",
  ppt: "#f97316",
  pptx: "#f97316",
  key: "#0ea5e9",
  xls: "#22c55e",
  xlsx: "#22c55e",
  numbers: "#22c55e",
  zip: "#a855f7",
};

function linkKind(raw: string): { host: string; kind: string | null; google: boolean } | null {
  try {
    const u = new URL(raw.trim());
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".")) return null;
    const host = u.hostname.replace(/^www\./, "");
    const path = u.pathname;
    const google = host === "docs.google.com" || host === "drive.google.com";
    const kind =
      host === "docs.google.com"
        ? path.startsWith("/document")
          ? "Google Doc"
          : path.startsWith("/presentation")
            ? "Google Slides"
            : path.startsWith("/spreadsheets")
              ? "Google Sheet"
              : path.startsWith("/forms")
                ? "Google Form"
                : "Google Docs"
        : host === "drive.google.com"
          ? "Google Drive file"
          : /youtube\.com|youtu\.be/.test(host)
            ? "YouTube video"
            : /canva\.com/.test(host)
              ? "Canva design"
              : null;
    return { host, kind, google };
  } catch {
    return null;
  }
}

/** Canvas's storage couldn't be reached from the browser (CORS or network). */
class DirectUploadBlocked extends Error {}

/** Uploads one file straight from the browser to Canvas's storage and
 * returns its Canvas file id. Docket's server only hands out the upload
 * target and confirms it, so the bytes never hit Vercel's size cap. */
async function uploadDirect(assignmentId: string, file: File, onProgress: (loaded: number) => void): Promise<number> {
  const call = async (body: Record<string, unknown>) => {
    const res = await fetch(`/api/assignments/${assignmentId}/upload`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Canvas didn't accept that file. Try again in a moment.");
    return data;
  };

  const target = await call({ action: "start", name: file.name, size: file.size, contentType: file.type || "application/octet-stream" });
  // Never show a student a raw script error if Canvas answers oddly.
  if (typeof target?.uploadUrl !== "string") throw new Error("Canvas didn't accept that file. Try again in a moment.");
  const form = new FormData();
  for (const [k, v] of Object.entries((target.uploadParams ?? {}) as Record<string, string | null>)) {
    if (v != null) form.append(k, v);
  }
  form.append("file", file, file.name);

  const res = await new Promise<{ status: number; text: string; location: string | null }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", target.uploadUrl);
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText, location: xhr.getResponseHeader("Location") });
    xhr.onerror = () => reject(new DirectUploadBlocked());
    xhr.send(form);
  });
  if (res.status === 0) throw new DirectUploadBlocked();
  if (res.status >= 400) throw new Error(`Canvas couldn't store ${file.name}. Try again in a moment.`);
  onProgress(file.size);

  let json: { id?: unknown; location?: unknown } | null = null;
  try {
    json = JSON.parse(res.text);
  } catch {}
  const location = typeof json?.location === "string" ? json.location : res.location;
  if (location) return (await call({ action: "confirm", location })).fileId;
  if (typeof json?.id === "number") return json.id;
  throw new DirectUploadBlocked();
}

/** POSTs with real upload progress (fetch can't report it). */
function send(
  id: string,
  form: FormData,
  onProgress: (p: number) => void,
  onUploaded: () => void
): Promise<{ ok: boolean; status: number; error?: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/assignments/${id}/submit`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.upload.onload = onUploaded;
    xhr.onload = () => {
      let error: string | undefined;
      try {
        error = JSON.parse(xhr.responseText)?.error;
      } catch {}
      resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, error });
    };
    xhr.onerror = () => reject(new Error("Couldn't reach Docket. Check your connection and try again."));
    xhr.send(form);
  });
}

type Phase = "idle" | "uploading" | "sending" | "done";

export function SubmitPanel({ assignment, allowedExtensions, onSubmitted }: { assignment: AssignmentDTO; allowedExtensions?: string[] | null; onSubmitted?: () => void }) {
  const supported = docketSubmitTypes(assignment.submissionTypes);
  const canUpload = supported.includes("online_upload");
  const canLink = supported.includes("online_url");
  const exts = allowedExtensions?.length ? allowedExtensions : null;
  // Photos can still be added when only PDFs are accepted: they're combined
  // into one PDF before turning in.
  const pdfAllowed = extensionAllowed("x.pdf", exts);
  const photosAllowed = !exts || pdfAllowed || extensionAllowed("x.jpg", exts);
  const docsAccept = filesPickerAccept(exts);
  const modes: Mode[] = supported;

  // Drafts are restored on open and saved as you go, so closing the
  // assignment mid-sentence (or mid-upload) never loses anything.
  const [initial] = useState(() => loadDraft(assignment.id));
  const [mode, setMode] = useState<Mode | null>(
    initial.mode && supported.includes(initial.mode as DocketSubmitType) ? (initial.mode as DocketSubmitType) : (supported[0] ?? null)
  );
  const [files, setFiles] = useState<File[]>([]);
  // Docket's scanner, also opened straight from Today's scan
  // icon or the + menu (?scan=1). A new `scanStart` object is a new scan.
  const [scanStart, setScanStart] = useState<ScanStart | null>(null);
  const scanHere = useScanDevice();
  useEffect(() => {
    const u = new URL(window.location.href);
    if (u.searchParams.get("scan") !== "1") return;
    u.searchParams.delete("scan");
    window.history.replaceState(window.history.state, "", u.toString());
    // Phones and tablets only: a laptop just gets the upload.
    if (scanDevice(navigator.userAgent, navigator.maxTouchPoints || 0)) queueMicrotask(() => setScanStart({ kind: "camera" }));
  }, []);
  useEffect(() => {
    const open = () => setScanStart({ kind: "camera" });
    window.addEventListener(RESUME_EVENT, open);
    return () => window.removeEventListener(RESUME_EVENT, open);
  }, []);
  // Warm the scanner while the student reads the assignment, so Scan opens
  // fast. Not on Save-Data or slow connections (the SDK is ~4 MB gzipped).
  useEffect(() => {
    if (!canUpload || !pdfAllowed || !scanHere) return;
    const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (c?.saveData || (c?.effectiveType && c.effectiveType !== "4g")) return;
    const ric = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1500));
    const id = ric(() => warmScanner(), { timeout: 4000 } as IdleRequestOptions);
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(id);
  }, [canUpload, pdfAllowed, scanHere]);
  // "Turn in to Canvas" from the scan: the PDF joins the turn-in, then the
  // panel's own submit runs once it's in the list.
  const turnInScan = useRef<File | null>(null);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const mediaLoaded = useRef(false);
  const [text, setText] = useState(initial.text ?? "");
  const [url, setUrl] = useState(initial.url ?? "");
  const [saved, setSaved] = useState(true);
  const [writerOpen, setWriterOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [receipt, setReceipt] = useState<{ kind: DocketSubmitType; detail: string } | null>(null);
  const [receiptHeight, setReceiptHeight] = useState<number>();
  const panelRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const photosInputRef = useRef<HTMLInputElement>(null);
  const docsInputRef = useRef<HTMLInputElement>(null);
  const [tipSeen, setTipSeen] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => { try { setTipSeen(localStorage.getItem(TURN_IN_TIP_KEY) === "1"); } catch { /* fine */ } }, 0);
    return () => window.clearTimeout(t);
  }, []);
  const hideTip = () => { setTipSeen(true); try { localStorage.setItem(TURN_IN_TIP_KEY, "1"); } catch { /* fine */ } };
  const filesLoaded = useRef(false);
  const submitted = useRef(false);
  const sending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const latest = useRef({ mode, text, url, files });
  useEffect(() => {
    latest.current = { mode, text, url, files };
  }, [mode, text, url, files]);

  useEffect(() => {
    let alive = true;
    loadDraftFiles(assignment.id).then((f) => {
      if (!alive) return;
      if (f.length) setFiles(f);
      filesLoaded.current = true;
    });
    return () => {
      alive = false;
    };
  }, [assignment.id]);

  useEffect(() => {
    let alive = true;
    loadDraftFiles(`${assignment.id}:media`).then(files => {
      if (!alive) return;
      setMediaFile(files[0] ?? null);
      mediaLoaded.current = true;
    });
    return () => { alive = false; };
  }, [assignment.id]);
  useEffect(() => {
    if (mediaLoaded.current && !submitted.current) void saveDraftFiles(`${assignment.id}:media`, mediaFile ? [mediaFile] : []);
  }, [assignment.id, mediaFile]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (submitted.current) return;
      saveDraft(assignment.id, { mode: mode ?? undefined, text, url });
      setSaved(true);
    }, 400);
    return () => clearTimeout(t);
  }, [assignment.id, mode, text, url]);

  // Flush whatever's pending the instant the panel closes.
  useEffect(() => {
    const id = assignment.id;
    return () => { if (!submitted.current) saveDraft(id, { mode: latest.current.mode ?? undefined, text: latest.current.text, url: latest.current.url }); };
  }, [assignment.id]);

  useEffect(() => {
    if (filesLoaded.current && !submitted.current) void saveDraftFiles(assignment.id, files);
  }, [assignment.id, files]);

  const words = wordCount(text);
  const totalBytes = files.reduce((s, f) => s + f.size, 0);
  const link = linkKind(url);
  const busy = phase === "uploading" || phase === "sending";
  const blockedFiles = exts ? files.filter((f) => !extensionAllowed(f.name, exts)) : [];
  const ready =
    (mode === "online_upload" && files.length > 0 && blockedFiles.length === 0) ||
    (mode === "online_text_entry" && words > 0) ||
    (mode === "online_url" && link !== null) ||
    (mode === "media_recording" && mediaFile !== null);
  const canSubmit = ready && phase === "idle";

  async function addFiles(list: FileList | File[] | null | undefined, pasted = false) {
    if (!canUpload || sending.current) return;
    const incoming = Array.from(list ?? []).map((f, i) => (pasted ? namePasted(f, i) : f));
    if (!incoming.length) return;
    setMode("online_upload");
    setError(null);
    const seen = new Set(latest.current.files.map(keyOf));
    const refused = incoming.filter((f) => !extensionAllowed(f.name, exts) && !((isImage(f) || isHeic(f)) && pdfAllowed));
    if (refused.length) {
      setError(`${refused.length === 1 ? refused[0].name : `${refused.length} of those files`} can't be turned in here. This assignment takes ${formatExtensions(exts)} files.`);
    }
    const fresh = incoming.filter((f) => !refused.includes(f)).filter((f) => {
      const k = keyOf(f);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    if (!fresh.length) {
      if (refused.length) return;
      toast(incoming.length === 1 ? "That file's already attached" : "Those files are already attached");
      return;
    }
    const heics = fresh.filter(isHeic).length;
    const toastId = heics ? toast.loading(heics === 1 ? "Converting your photo to JPEG…" : `Converting ${heics} photos to JPEG…`) : undefined;
    const ready = await Promise.all(
      fresh.map(async (f) => {
        const out = isHeic(f) ? await convertHeic(f) : f;
        sourceKeys.set(out, keyOf(f));
        return out;
      })
    );
    if (toastId !== undefined) toast.success(heics === 1 ? "Photo converted to JPEG" : "Photos converted to JPEG", { id: toastId });
    setFiles((cur) => [...cur, ...ready]);
  }

  // Photos and screenshots can be turned into one PDF with a tap.
  const [makingPdf, setMakingPdf] = useState(false);
  const imageFiles = files.filter((f) => isImage(f) && !isHeic(f));
  // Files shared to Docket from another app, sent here by the Share to
  // Docket sheet (lib/share-inbox.ts): they land in the turn-in list.
  useEffect(() => {
    const take = () => {
      const handed = takeHandedFiles(assignment.id);
      if (!handed?.length) return;
      setMode("online_upload");
      void addFiles(handed);
    };
    take();
    const onHand = (e: Event) => { if ((e as CustomEvent<string>).detail === assignment.id) take(); };
    window.addEventListener(HANDOFF_EVENT, onHand);
    return () => window.removeEventListener(HANDOFF_EVENT, onHand);
    // addFiles reads the latest state through refs; run once per assignment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignment.id]);

  async function makePdf() {
    if (!imageFiles.length || makingPdf) return;
    setMakingPdf(true);
    const id = toast.loading(imageFiles.length === 1 ? "Making a PDF…" : `Putting ${imageFiles.length} photos into one PDF…`);
    try {
      const { imagesToPdf } = await import("@/lib/images-to-pdf");
      const pdf = await imagesToPdf(imageFiles, assignment.name);
      sourceKeys.set(pdf, `pdf|${pdf.name}|${pdf.size}|${pdf.lastModified}`);
      const gone = new Set(imageFiles);
      imageFiles.forEach(releaseUrl);
      setFiles((cur) => [...cur.filter((f) => !gone.has(f)), pdf]);
      toast.success(`Made ${pdf.name}`, { id });
    } catch {
      toast.error("Couldn't make a PDF from those", { id });
    } finally {
      setMakingPdf(false);
    }
  }

  function removeFile(file: File) {
    releaseUrl(file);
    setFiles((cur) => cur.filter((f) => f !== file));
  }

  async function submit() {
    if (!canSubmit || !mode || sending.current) return;
    sending.current = true;
    const detail = mode === "media_recording" ? mediaFile?.name ?? "Recording" : mode === "online_upload"
      ? files.length === 1 ? files[0].name : `${files.length} files · ${formatBytes(totalBytes)}`
      : mode === "online_text_entry"
        ? `${words.toLocaleString()} ${words === 1 ? "word" : "words"} · Text answer`
        : link?.host ?? "Link submission";
    setReceipt({ kind: mode, detail });
    setError(null);
    setProgress(0);
    // Only files take long enough to be worth a percentage.
    setPhase(mode === "online_upload" || mode === "media_recording" ? "uploading" : "sending");
    try {
      const form = new FormData();
      form.set("type", mode);
      let relay = false;
      if (mode === "online_upload") {
        try {
          const done = new Array(files.length).fill(0);
          const total = Math.max(1, totalBytes);
          for (let i = 0; i < files.length; i++) {
            const fileId = await uploadDirect(assignment.id, files[i], (loaded) => {
              done[i] = loaded;
              setProgress(Math.min(1, done.reduce((a, b) => a + b, 0) / total));
            });
            form.append("fileIds", String(fileId));
          }
          setPhase("sending");
        } catch (err) {
          if (!(err instanceof DirectUploadBlocked)) throw err;
          // Canvas's storage wouldn't take it from the browser — relay it
          // through Docket instead, shrinking big photos to fit.
          form.delete("fileIds");
          const shrunk = await Promise.all(files.map(shrinkImage));
          if (shrunk.reduce((n, f) => n + f.size, 0) > RELAY_MAX_BYTES) {
            throw new Error("Canvas wouldn't take this upload from Docket, and it's over 4 MB to send another way. Turn it in on Canvas instead.");
          }
          shrunk.forEach((f) => form.append("files", f));
          setProgress(0);
          relay = true;
        }
      }
      if (mode === "online_text_entry") form.set("body", text);
      if (mode === "online_url") form.set("url", url.trim());
      if (mode === "media_recording" && mediaFile) {
        form.set("mediaTicket", await uploadRecording(assignment.id, mediaFile, setProgress));
        setPhase("sending");
      }

      const res = await send(assignment.id, form, relay ? setProgress : () => {}, () => setPhase("sending"));
      if (!res.ok) {
        throw new Error(
          res.status === 413
            ? "That's too big to send through Docket. Turn it in on Canvas instead."
            : (res.error ?? "Canvas didn't accept that. Try again in a moment.")
        );
      }

      submitted.current = true;
      clearDraft(assignment.id);
      void saveDraftFiles(`${assignment.id}:media`, []);
      files.forEach(releaseUrl);
      // The form and its scroll position keep the exact same footprint.
      // Replacing a short URL form with a large receipt moved the window.
      setReceiptHeight(panelRef.current?.getBoundingClientRect().height);
      setPhase("done");
      // One confirmation, then the windows close one at a time. Closing the
      // writer and the assignment window together showed both fading over
      // the page at once (a triple exposure) and hid the receipt. Now the
      // writer steps away first, the receipt below it gets a moment, and
      // then the assignment window closes on its own.
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const refresh = () => void globalMutate((key) => typeof key === "string" && key.startsWith("/api/assignments"));
      const closeWindow = () => {
        // A submission can finish after the student opens a different
        // assignment. Refresh its data without closing the new window.
        if (!mounted.current) return refresh();
        if (onSubmitted) onSubmitted();
        else refresh();
      };
      setTimeout(() => {
        if (!mounted.current) return refresh();
        if (!actions.current.writerOpen) return closeWindow();
        setWriterOpen(false);
        setTimeout(closeWindow, reduce ? 300 : MOTION.exit + MOTION.receiptView);
      }, reduce ? 350 : MOTION.confirmationHold);
    } catch (err) {
      sending.current = false;
      setPhase("idle");
      // Our own errors are written for students; a TypeError is a dropped
      // connection or a bug, and its text would mean nothing to them.
      setError(err instanceof Error && !(err instanceof TypeError) ? err.message : "That didn't go through. Check your connection and try again.");
    }
  }

  // Latest handlers for the window-wide listeners below.
  const actions = useRef({ addFiles, submit, canSubmit, writerOpen });
  useEffect(() => {
    actions.current = { addFiles, submit, canSubmit, writerOpen };
  });
  // The scan's "Turn in to Canvas" (already confirmed in its sheet): send as
  // soon as the PDF is in the list.
  useEffect(() => {
    const pdf = turnInScan.current;
    if (!pdf || !files.includes(pdf) || !canSubmit) return;
    turnInScan.current = null;
    void actions.current.submit();
     
  }, [files, canSubmit]);

  // Attach from anywhere: paste a screenshot or link (⌘V), or drop files
  // anywhere on the window. This is the only drop handler — the drop zone
  // below is just a button — so a drop can never be counted twice.
  useEffect(() => {
    if (!supported.length) return;
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");

    function onPaste(e: ClipboardEvent) {
      if (actions.current.writerOpen || sending.current) return;
      const pastedFiles = Array.from(e.clipboardData?.files ?? []);
      if (canUpload && pastedFiles.length) {
        e.preventDefault();
        void actions.current.addFiles(pastedFiles, true);
        return;
      }
      // A link pasted outside a text box becomes the link submission.
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      const pasted = e.clipboardData?.getData("text")?.trim() ?? "";
      if (canLink && !typing && /^https?:\/\/\S+$/i.test(pasted)) {
        e.preventDefault();
        setMode("online_url");
        setUrl(pasted);
        setError(null);
      }
    }
    function onDragEnter(e: DragEvent) {
      if (!hasFiles(e)) return;
      depth++;
      if (canUpload && !sending.current && !actions.current.writerOpen) setDragging(true);
    }
    function onDragLeave(e: DragEvent) {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    }
    function onDragOver(e: DragEvent) {
      if (!hasFiles(e)) return;
      // Always claim file drags while this is open — otherwise a missed
      // drop makes the browser open the file and leave Docket.
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = canUpload && !actions.current.writerOpen ? "copy" : "none";
    }
    function onDrop(e: DragEvent) {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      if (!actions.current.writerOpen) void actions.current.addFiles(e.dataTransfer?.files);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && actions.current.canSubmit && !actions.current.writerOpen) {
        e.preventDefault();
        void actions.current.submit();
      }
    }
    document.addEventListener("paste", onPaste);
    document.addEventListener("dragenter", onDragEnter);
    document.addEventListener("dragleave", onDragLeave);
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("drop", onDrop);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("dragenter", onDragEnter);
      document.removeEventListener("dragleave", onDragLeave);
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("drop", onDrop);
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported.join(), canUpload, canLink]);

  if (!mode) return null;

  const readyLabel =
    mode === "media_recording" ? mediaFile ? "Turn in recording" : "Add a recording to turn in" : mode === "online_upload"
      ? files.length
          ? blockedFiles.length ? `Make a PDF to turn in` : `Turn in ${files.length === 1 ? "1 file" : `${files.length} files`}`
          : "Add a file to turn in"
      : mode === "online_text_entry"
        ? words
          ? `Turn in ${words.toLocaleString()} ${words === 1 ? "word" : "words"}`
          : "Write something to turn in"
        : link
          ? `Turn in ${link.kind ?? "link"}`
          : "Paste a link to turn in";
  const label = phase === "uploading" ? `Uploading ${Math.round(progress * 100)}%` : phase === "sending" ? "Sending to Canvas…" : readyLabel;
  // Only measured bytes get a progress fill. Waiting for Canvas is
  // indeterminate, rather than a pretend percentage creeping toward 100.
  const fill = phase === "uploading" ? progress : 0;

  return (
    <div ref={panelRef} className="relative flex flex-col gap-3.5" style={phase === "done" ? { height: receiptHeight, minHeight: 156 } : undefined}>
      {phase === "done" ? (
        <SubmissionReceipt kind={receipt?.kind ?? "online_upload"} detail={receipt?.detail ?? "Received by Canvas"} />
      ) : (
      <>
      {modes.length > 1 && (
        <SlidingSegment
          fill
          itemClassName={modes.length >= 4 ? "!px-1.5" : undefined}
          value={mode}
          onChange={(m) => {
            if (sending.current) return;
            setMode(m);
            setError(null);
          }}
          options={modes.map((t) => {
            const meta = TYPE_META[t];
            return {
              value: t,
              label: (
                <>
                  {/* Four choices only fit the side column as words. */}
                  {modes.length < 4 && <meta.icon className="size-3.5 shrink-0" />}
                  <span className="truncate">{meta.short}</span>
                </>
              ),
            };
          })}
        />
      )}

      {/* The chosen way to turn it in cross-fades in, no jump. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: MOTION.content / 1000, ease: EASE }}
          className="flex flex-col"
        >
          {mode === "online_upload" && (
            <div className="flex flex-col gap-2.5">
              {files.length === 0 ? (
                <>
                  <button type="button" onClick={() => fileInputRef.current?.click()} className="drop-zone group">
                    <Upload className="size-7 text-accent" />
                    <span className="mt-1 text-[16px] font-semibold tracking-tight text-foreground">
                      <span className="hidden md:inline">Drop your work here</span>
                      <span className="md:hidden">Add your work</span>
                    </span>
                    <span className="text-[13px] text-foreground-muted">
                      <span className="hidden md:inline">
                        or <span className="font-semibold text-accent">choose files</span> · paste with ⌘V
                      </span>
                      <span className="md:hidden">{exts ? `${formatExtensions(exts)} only` : "Photos, PDFs, documents"}</span>
                    </span>
                    {exts && <span className="hidden text-[12px] font-medium text-foreground-subtle md:inline">{formatExtensions(exts)} files only</span>}
                  </button>
                  {/* Scan: Docket's camera, review and PDF. */}
                  {pdfAllowed && scanHere && (
                    <button type="button" onClick={() => setScanStart({ kind: "camera" })} onPointerEnter={warmScanner} className="glass-control flex h-11 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-foreground">
                      <ScanIcon className="size-4 text-accent" /> Scan homework
                    </button>
                  )}
                  {/* Phones: Photos and Files beside Scan (3.23.0). Files asks
                      only for documents, so iPhone opens the Files picker
                      straight away instead of the photo menu. */}
                  <div className="grid grid-cols-2 gap-2 md:hidden">
                    {photosAllowed && (
                      <button type="button" onClick={() => { hideTip(); photosInputRef.current?.click(); }} className={cn("glass-control flex h-11 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-foreground", !docsAccept && "col-span-2")}>
                        <ImagePlus className="size-4 text-accent" /> Photos
                      </button>
                    )}
                    {docsAccept && (
                      <button type="button" onClick={() => { hideTip(); docsInputRef.current?.click(); }} className={cn("glass-control flex h-11 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-foreground", !photosAllowed && "col-span-2")}>
                        <FolderOpen className="size-4 text-accent" /> Files
                      </button>
                    )}
                  </div>
                  {!tipSeen && (photosAllowed || docsAccept) && (
                    <p className="flex items-start gap-2 px-1 text-[12px] leading-snug text-foreground-muted md:hidden">
                      <Info className="mt-px size-3.5 shrink-0 text-accent" />
                      <span className="min-w-0 flex-1">Work in Google Docs or Pages? Share or export it as a PDF to Files, then tap Files here.</span>
                      <button type="button" onClick={hideTip} className="-my-1 shrink-0 rounded-full px-2 py-1 font-semibold text-foreground-subtle hover:text-foreground">OK</button>
                    </p>
                  )}
                  {/* No scanner here (or no PDFs allowed): snap a photo straight in. */}
                  {photosAllowed && !(pdfAllowed && scanHere) && <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="glass-control flex h-11 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-foreground md:hidden"
                  >
                    <Camera className="size-4 text-accent" /> Take a photo
                  </button>}
                </>
              ) : (
                <>
                  <ul className="grid grid-cols-2 gap-2.5">
                    <AnimatePresence initial={false} mode="popLayout">
                      {files.map((f) => (
                        <FileTile key={keyOf(f) + f.size} file={f} onOpen={() => setPreview(f)} onRemove={() => removeFile(f)} disabled={busy} />
                      ))}
                      <motion.li key="add" layout transition={{ duration: MOTION.content / 1000, ease: EASE }}>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={busy}
                          className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 rounded-[16px] border-2 border-dashed border-border-strong text-[13px] font-semibold text-foreground-muted transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent disabled:opacity-50"
                        >
                          <Plus className="size-5" />
                          Add more
                        </button>
                      </motion.li>
                    </AnimatePresence>
                  </ul>
                  {blockedFiles.length > 0 && (
                    <p className="flex gap-1.5 px-1 text-[12px] leading-snug text-warning">
                      <AlertCircle className="mt-px size-3.5 shrink-0" />
                      This assignment takes {formatExtensions(exts)} files. {blockedFiles.some(isImage) && pdfAllowed ? "Turn your photos into a PDF first." : "Remove the ones that don't fit."}
                    </p>
                  )}
                  {imageFiles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void makePdf()}
                      disabled={busy || makingPdf}
                      className="glass-control flex h-10 items-center justify-center gap-2 rounded-full text-[13px] font-semibold text-foreground transition-[transform,opacity] active:scale-[0.98] disabled:opacity-60"
                    >
                      <FileText className="size-4 text-accent" />
                      {makingPdf ? "Making a PDF…" : imageFiles.length === 1 ? "Turn this into a PDF" : `Turn ${imageFiles.length} photos into one PDF`}
                    </button>
                  )}
                  <p className="px-1 text-[12px] tabular-nums text-foreground-subtle">
                    {files.length === 1 ? "1 file" : `${files.length} files`} · {formatBytes(totalBytes)}
                  </p>
                </>
              )}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  void addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <input
                ref={photosInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  void addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              {docsAccept && (
                <input
                  ref={docsInputRef}
                  type="file"
                  accept={docsAccept}
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void addFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept={exts ? [acceptAttr(exts), pdfAllowed ? "image/*" : null].filter(Boolean).join(",") : undefined}
                multiple
                className="hidden"
                onChange={(e) => {
                  void addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
          )}

          {mode === "media_recording" && <MediaRecorderPanel value={mediaFile} onChange={file => {
            if (mounted.current) setMediaFile(file);
            // A recording stopped by closing/switching the window belongs
            // to this assignment, even after its parent has unmounted.
            void saveDraftFiles(`${assignment.id}:media`, file ? [file] : []);
          }} disabled={busy} />}

          {mode === "online_text_entry" && (
            <button type="button" onClick={() => setWriterOpen(true)} className="drop-zone group !items-stretch !text-left">
              {text.trim() ? (
                <>
                  <span className="relative line-clamp-5 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-foreground">{text}</span>
                  <span className="mt-2 flex items-center justify-between text-[12px] text-foreground-subtle">
                    <span className="flex items-center gap-1">
                      <Check className="size-3.5 text-success" /> {words.toLocaleString()} {words === 1 ? "word" : "words"} · saved
                    </span>
                    <span className="flex items-center gap-1 font-semibold text-accent">
                      Keep writing <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </span>
                </>
              ) : (
                <span className="flex flex-col items-center gap-2 text-center">
                  <PenLine className="size-7 text-accent" />
                  <span className="mt-1 text-[16px] font-semibold tracking-tight text-foreground">Write your answer</span>
                  <span className="max-w-[30ch] text-[13px] text-foreground-muted">Full screen, with the instructions beside you. Saves as you type.</span>
                </span>
              )}
            </button>
          )}

          {mode === "online_url" && (
            <div className="glass-control flex flex-col gap-3 rounded-[20px] p-4">
              <div className="relative">
                <Link2 className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-foreground-subtle" />
                <Input
                  readOnly={busy}
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    setError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && canSubmit) void submit();
                  }}
                  aria-label="Link to your work"
                  placeholder="Paste a link to your work"
                  type="url"
                  inputMode="url"
                  className="h-12 rounded-full pl-10 text-[16px]"
                />
              </div>
              <AnimatePresence initial={false}>
                {link && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: MOTION.content / 1000, ease: EASE }}
                    className="overflow-hidden"
                  >
                    <a
                      href={url.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 rounded-[14px] bg-overlay-hover px-3 py-2.5 transition-colors hover:bg-overlay-hover-strong"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] text-accent">
                        <Link2 className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-foreground">{link.kind ?? link.host}</span>
                        <span className="block truncate text-[12px] text-foreground-subtle">{link.kind ? link.host : "Opens in a new tab"}</span>
                      </span>
                      <ExternalLink className="size-3.5 shrink-0 text-foreground-subtle" />
                    </a>
                    {link.google && (
                      <p className="mt-2 flex gap-1.5 px-1 text-[12px] leading-snug text-foreground-muted">
                        <Info className="mt-px size-3.5 shrink-0 text-accent" />
                        Check sharing is set to &ldquo;Anyone with the link&rdquo; so your teacher can open it.
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: MOTION.content / 1000, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="flex gap-2.5 rounded-[14px] border border-danger/25 bg-danger-soft px-3.5 py-3 text-[13px] leading-snug text-foreground">
              <AlertCircle className="mt-px size-4 shrink-0 text-danger" />
              <span className="min-w-0 flex-1">
                {error}
                {assignment.htmlUrl && error.includes("Canvas") && (
                  <a href={assignment.htmlUrl} target="_blank" rel="noopener noreferrer" className="mt-1 flex items-center gap-1 font-semibold text-accent hover:underline">
                    Open in Canvas <ExternalLink className="size-3" />
                  </a>
                )}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex gap-2">
      {/* Scan homework sits next to Turn in: one tap opens the camera. */}
      {canUpload && pdfAllowed && scanHere && phase === "idle" && (
        <button
          type="button"
          onClick={() => setScanStart({ kind: "camera" })}
          onPointerEnter={warmScanner}
          onFocus={warmScanner}
          aria-label="Scan homework"
          title="Scan homework"
          className="glass-control grid size-12 shrink-0 place-items-center rounded-full text-foreground transition-transform active:scale-[0.97]"
        >
          <ScanIcon className="size-[18px] text-accent" />
        </button>
      )}
      <button
        type="button"
        onClick={() => void submit()}
        disabled={!canSubmit}
        aria-busy={busy}
        data-phase={phase}
        // In normal flow below the drop zone: pinning it to the bottom of
        // the scrolling panel made it slide over the drop zone.
        className={cn(
          "turnin-btn relative z-10 flex h-12 min-w-0 flex-1 items-center justify-center gap-2 overflow-hidden rounded-full px-5 text-[15px] font-semibold transition-[transform,filter,color] duration-200",
          ready || busy ? "glass-tint text-accent-foreground hover:brightness-105 active:scale-[0.98]" : "glass-control text-foreground-subtle"
        )}
      >
        <span aria-hidden className="turnin-fill" style={{ transform: `scaleX(${fill})`, transitionDuration: "220ms" }} />
        {busy && <span aria-hidden className="submission-button-shimmer pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" />}
        <span className="relative flex items-center gap-2">
          {busy ? <span className="submission-send-icon" aria-hidden><Send className="size-4" /></span> : mode === "online_upload" ? <Upload className="size-4" /> : <ArrowRight className="size-4" />}
          <span role={busy ? "status" : undefined}>{label}</span>
        </span>
        {canSubmit && <kbd className="relative hidden rounded-md bg-white/15 px-1.5 py-0.5 font-sans text-[11px] font-medium md:inline">⌘↵</kbd>}
      </button>
      </div>
      </>
      )}

      {canUpload && (
        <ScanFlow
          start={scanStart}
          onClose={() => setScanStart(null)}
          assignmentName={assignment.name}
          assignmentId={assignment.id}
          courseName={friendlyCourseName(assignment.course.courseCode, assignment.course.name)}
          alsoSending={files.length}
          onTurnIn={(pdf) => { turnInScan.current = pdf; void addFiles([pdf]); }}
          saveToScans
        />
      )}

      <Writer
        submitted={phase === "done"}
        open={writerOpen}
        onOpenChange={setWriterOpen}
        assignment={assignment}
        text={text}
        onTextChange={(v) => {
          setSaved(false);
          setText(v);
          setError(null);
        }}
        saved={saved}
        submitting={busy}
        error={error}
        onSubmit={() => void submit()}
      />

      <FilePreview file={preview} onClose={() => setPreview(null)} />

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {dragging && (
              <motion.div
                initial={{ "--lg-fade": 0 }}
                animate={{ "--lg-fade": 1 }}
                exit={{ "--lg-fade": 0 }}
                transition={{ duration: MOTION.content / 1000 }}
                className="lg-fade drop-overlay pointer-events-none fixed inset-0 z-[80] flex items-center justify-center p-6"
              >
                {/* The dim is its own layer, so it fades without turning off the card's blur. */}
                <span aria-hidden className="drop-overlay-dim absolute inset-0" />
                <motion.div
                  initial={{ scale: 0.92, y: 8 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.96 }}
                  transition={{ ...CALM_TRANSITION }}
                  className="glass flex flex-col items-center gap-2 rounded-[28px] px-10 py-8 text-center"
                >
                  <span className="glass-tint flex size-16 items-center justify-center rounded-[20px] text-accent-foreground">
                    <Upload className="size-7" />
                  </span>
                  <p className="mt-1 text-[18px] font-semibold tracking-tight text-foreground">Drop to attach</p>
                  <p className="max-w-[32ch] truncate text-[13px] text-foreground-muted">{assignment.name}</p>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}

function FileTile({ file, onOpen, onRemove, disabled }: { file: File; onOpen: () => void; onRemove: () => void; disabled: boolean }) {
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  const tone = EXT_TONE[ext] ?? "var(--accent)";
  return (
    <motion.li
      layout
      initial={{ opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.985 }}
      transition={{ duration: MOTION.content / 1000, ease: EASE }}
      className="glass-control group aspect-[4/3] overflow-hidden rounded-[16px]"
    >
      <button type="button" onClick={onOpen} aria-label={`Preview ${file.name}`} className="absolute inset-0 flex items-center justify-center">
        {isImage(file) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={fileUrl(file)} alt="" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
        ) : (
          <span
            className="-mt-5 flex h-12 w-10 items-end justify-center rounded-[6px] pb-1.5 text-[12px] font-semibold text-white shadow-md"
            style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${tone} 80%, white), ${tone})` }}
          >
            {ext.slice(0, 4) || "file"}
          </span>
        )}
      </button>
      <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-baseline gap-1.5 bg-gradient-to-t from-black/70 via-black/40 to-transparent px-2.5 pb-2 pt-6 text-white">
        <span className="min-w-0 flex-1 truncate text-[12px] font-medium">{file.name}</span>
        <span className="shrink-0 text-[11px] tabular-nums opacity-75">{formatBytes(file.size)}</span>
      </span>
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label={`Remove ${file.name}`}
        className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-[opacity,transform] duration-200 hover:scale-110 hover:bg-black/70 disabled:hidden md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
      >
        <X className="size-3.5" />
      </button>
    </motion.li>
  );
}

function FilePreview({ file, onClose }: { file: File | null; onClose: () => void }) {
  // Keep the last file on screen while the preview fades out.
  const [shown, setShown] = useState(file);
  if (file && file !== shown) setShown(file);
  const f = file ?? shown;
  return (
    <Dialog open={!!file} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[90vh] w-full max-w-4xl flex-col gap-3 p-4 sm:p-5">
        <DialogTitle className="truncate pr-10 text-[15px]">{f?.name}</DialogTitle>
        {f &&
          (isImage(f) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fileUrl(f)} alt={f.name} className="mx-auto max-h-[74vh] w-auto max-w-full rounded-[12px] object-contain" />
          ) : f.type === "application/pdf" ? (
            <iframe src={fileUrl(f)} title={f.name} className="h-[74vh] w-full rounded-[12px] bg-white" />
          ) : f.type.startsWith("text/") ? (
            <iframe src={fileUrl(f)} title={f.name} className="h-[60vh] w-full rounded-[12px] bg-white" />
          ) : (
            <p className="rounded-[12px] bg-overlay-hover px-4 py-10 text-center text-[13px] text-foreground-muted">
              No preview for this kind of file. It&apos;ll upload as is ({formatBytes(f.size)}).
            </p>
          ))}
      </DialogContent>
    </Dialog>
  );
}
