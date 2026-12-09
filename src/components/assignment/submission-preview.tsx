"use client";

/**
 * What the student actually turned in, right under "Turned in" in the
 * assignment window: each file as a card (thumbnail, or the first page of a
 * PDF), the link or text they submitted, which attempt and when, and once
 * it's graded the score, rubric and teacher comments. Tapping a file opens
 * it in Docket's viewer. Data comes from the app-wide submission preload
 * (cached per assignment by SWR); thumbnails are cached per file for the
 * session. Shows nothing at all when there's nothing to show.
 */
import { useEffect, useRef, useState } from "react";
import { DateTime } from "luxon";
import { FileText, Link2, MessageSquare, Mic, Paperclip, Video } from "@/components/icons";
import { openDocketTarget } from "@/components/docket-viewer";
import { useSubmission } from "@/components/assignment/submission-history";
import { formatBytes } from "@/components/assignment/submit-panel";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import type { SubmissionAttemptView } from "@/lib/canvas/submissions";
import { cn } from "@/lib/utils";
import "./submission-preview.css";

type FileView = SubmissionAttemptView["files"][number];

const isImage = (f: FileView) => (f.contentType ?? "").startsWith("image/") || /\.(png|jpe?g|gif|webp|heic|avif)$/i.test(f.name);
const isPdf = (f: FileView) => f.contentType === "application/pdf" || /\.pdf$/i.test(f.name);
const extOf = (name: string) => (name.match(/\.([a-z0-9]{1,5})$/i)?.[1] ?? "").toUpperCase();

/* First page of a PDF, drawn once per file per session. PDFs over this size
   just show their icon (the preview would download the whole thing). */
const PDF_THUMB_MAX = 8 * 1024 * 1024;
const thumbCache = new Map<number, string | null>();
const thumbJobs = new Map<number, Promise<string | null>>();

async function renderPdfThumb(fileId: number): Promise<string | null> {
  if (thumbCache.has(fileId)) return thumbCache.get(fileId)!;
  let job = thumbJobs.get(fileId);
  if (!job) {
    job = (async () => {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
        const doc = await pdfjs.getDocument({ url: `/api/files/${fileId}?mode=raw`, withCredentials: true }).promise;
        const page = await doc.getPage(1);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: 240 / base.width });
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;
        await page.render({ canvasContext: ctx, viewport }).promise;
        const url = canvas.toDataURL("image/jpeg", 0.82);
        void doc.destroy();
        return url;
      } catch {
        return null;
      }
    })();
    thumbJobs.set(fileId, job);
  }
  const url = await job;
  thumbCache.set(fileId, url);
  return url;
}

function FileThumb({ f }: { f: FileView }) {
  const ref = useRef<HTMLSpanElement>(null);
  const pdf = isPdf(f) && (f.size ?? 0) <= PDF_THUMB_MAX;
  const [src, setSrc] = useState<string | null>(() => (isImage(f) ? f.thumbnailUrl ?? `/api/files/${f.id}?mode=raw` : pdf ? thumbCache.get(f.id) ?? null : f.thumbnailUrl));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!pdf || src || !ref.current) return;
    // Only draw it once the card is on screen.
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      void renderPdfThumb(f.id).then((u) => (u ? setSrc(u) : setFailed(true)));
    });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [pdf, src, f.id]);
  const ext = extOf(f.name);
  return (
    <span ref={ref} className="sub-thumb" data-kind={pdf ? "pdf" : isImage(f) ? "image" : "file"}>
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      ) : (
        <span className="sub-thumb-icon">
          {pdf || /DOC|TXT|RTF|PAGES/.test(ext) ? <FileText className="size-6" /> : <Paperclip className="size-6" />}
          {ext && <small>{ext}</small>}
        </span>
      )}
    </span>
  );
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function SubmissionPreview({ assignmentId, timezone, score, grade, pointsPossible }: {
  assignmentId: string;
  timezone: string;
  score: number | null;
  grade: string | null;
  pointsPossible: number | null;
}) {
  const data = useSubmission(assignmentId);
  const [textOpen, setTextOpen] = useState(false);
  const latest = data?.attempts[0];
  const teacher = (data?.comments ?? []).filter((c) => !c.mine);
  const graded = score != null || (grade != null && grade !== "");
  const rubricNotes = data?.rubricNotes ?? [];
  if (!data || (!latest && !graded && !teacher.length)) return null;

  const when = latest?.submittedAt ? DateTime.fromISO(latest.submittedAt).setZone(timezone) : null;
  const attempts = data.attempts.length;
  const text = latest?.type === "online_text_entry" && latest.body ? sanitizeCanvasHtml(latest.body) : null;

  return (
    <section className="sub-preview desc-in" aria-label="Your submission">
      {latest && (
        <p className="sub-meta">
          <span>Attempt {latest.attempt ?? attempts}</span>
          {when && <><span aria-hidden>·</span><time dateTime={when.toISO() ?? undefined} title={when.toFormat("cccc, LLL d 'at' h:mm a")}>{when.toFormat("LLL d, h:mm a")}</time></>}
          {latest.late && <span className="sub-late">Late</span>}
        </p>
      )}

      {latest && latest.files.length > 0 && (
        <ul className="sub-files">
          {latest.files.map((f) => (
            <li key={f.id}>
              <a
                href={f.url}
                target="_blank"
                rel="noopener noreferrer"
                className="sub-file"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                  e.preventDefault();
                  openDocketTarget({ kind: "file", fileId: String(f.id), name: f.name });
                }}
              >
                <FileThumb f={f} />
                <span className="min-w-0">
                  <span className="sub-file-name" title={f.name}>{f.name}</span>
                  <span className="sub-file-size">{[extOf(f.name), f.size != null ? formatBytes(f.size) : null].filter(Boolean).join(" · ") || "File"}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}

      {latest?.type === "online_url" && latest.url && (
        <a href={latest.url} target="_blank" rel="noopener noreferrer" className="sub-link">
          <span className="sub-link-icon"><Link2 className="size-4" /></span>
          <span className="min-w-0">
            <span className="sub-file-name">{hostOf(latest.url)}</span>
            <span className="sub-file-size truncate">{latest.url}</span>
          </span>
        </a>
      )}

      {latest?.media && (
        <p className="sub-link" aria-label={latest.media.name}>
          <span className="sub-link-icon">{latest.media.kind === "audio" ? <Mic className="size-4" /> : <Video className="size-4" />}</span>
          <span className="sub-file-name">{latest.media.name}</span>
        </p>
      )}

      {text && (
        <div className="sub-text">
          <div className={cn("canvas-content", !textOpen && "is-clamped")} dangerouslySetInnerHTML={{ __html: text }} />
          {text.replace(/<[^>]+>/g, "").length > 260 && <button type="button" className="sub-more" onClick={() => setTextOpen((v) => !v)} aria-expanded={textOpen}>{textOpen ? "Show less" : "Show all"}</button>}
        </div>
      )}

      {graded && (
        <div className="sub-grade">
          <p className="sub-score">
            {score != null ? <><b className="tabular-nums">{Number.isInteger(score) ? score : score.toFixed(1)}</b>{pointsPossible ? <span className="tabular-nums"> / {pointsPossible}</span> : null}</> : <b>{grade}</b>}
            {score != null && grade && !/^\d+(\.\d+)?$/.test(grade) && <span className="sub-letter">{grade}</span>}
          </p>
          {(data.rubricRated ?? 0) > 0 && (
            <p className="sub-rubric">Rubric: {data.rubricPoints ?? 0} pts across {data.rubricRated} {data.rubricRated === 1 ? "row" : "rows"}</p>
          )}
          {rubricNotes.slice(0, 3).map((n, i) => <p key={i} className="sub-rubric-note">“{n}”</p>)}
        </div>
      )}

      {teacher.length > 0 && (
        <ul className="sub-comments">
          {teacher.slice(-3).map((c) => (
            <li key={c.id}>
              <MessageSquare className="size-3.5 shrink-0 text-foreground-subtle" />
              <span className="min-w-0">
                <span className="sub-comment-who">{c.author} · {DateTime.fromISO(c.createdAt).setZone(timezone).toRelative()}</span>
                <span className="sub-comment-body">{c.body}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
