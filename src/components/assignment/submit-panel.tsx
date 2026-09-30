"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { mutate as globalMutate } from "swr";
import { Upload, FileText, Link2, X, Loader2, Eye, PenLine, Check, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { AssignmentDTO } from "@/lib/types";
import { clearDraft, loadDraft, loadDraftFiles, saveDraft, saveDraftFiles, wordCount } from "@/lib/drafts";
import { Writer } from "@/components/assignment/writer";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { AnimatePresence, motion } from "framer-motion";

type SupportedType = "online_upload" | "online_text_entry" | "online_url";

const TYPE_META: Record<SupportedType, { label: string; short: string; icon: typeof Upload }> = {
  online_upload: { label: "Upload files", short: "Upload", icon: Upload },
  online_text_entry: { label: "Write text", short: "Write", icon: FileText },
  online_url: { label: "Submit a link", short: "Link", icon: Link2 },
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SubmitPanel({ assignment, onSubmitted }: { assignment: AssignmentDTO; onSubmitted?: () => void }) {
  const supported = (["online_upload", "online_text_entry", "online_url"] as SupportedType[]).filter((t) =>
    assignment.submissionTypes.includes(t)
  );
  // Drafts are restored on open and saved as you go, so closing the
  // assignment mid-sentence (or mid-upload) never loses anything.
  const [initial] = useState(() => loadDraft(assignment.id));
  const [mode, setMode] = useState<SupportedType | null>(
    initial.mode && supported.includes(initial.mode as SupportedType) ? (initial.mode as SupportedType) : (supported[0] ?? null)
  );
  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState(initial.text ?? "");
  const [url, setUrl] = useState(initial.url ?? "");
  const [saved, setSaved] = useState(true);
  const [writerOpen, setWriterOpen] = useState(false);
  const filesLoaded = useRef(false);
  const latest = useRef({ mode, text, url });
  useEffect(() => {
    latest.current = { mode, text, url };
  }, [mode, text, url]);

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
    const t = setTimeout(() => {
      saveDraft(assignment.id, { mode: mode ?? undefined, text, url });
      setSaved(true);
    }, 400);
    return () => clearTimeout(t);
  }, [assignment.id, mode, text, url]);

  // Flush whatever's pending the instant the panel closes.
  useEffect(() => {
    const id = assignment.id;
    return () => saveDraft(id, { mode: latest.current.mode ?? undefined, text: latest.current.text, url: latest.current.url });
  }, [assignment.id]);

  useEffect(() => {
    if (filesLoaded.current) void saveDraftFiles(assignment.id, files);
  }, [assignment.id, files]);

  const editText = (v: string) => {
    setSaved(false);
    setText(v);
  };
  const [submitting, setSubmitting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewFile = previewIdx != null ? files[previewIdx] : undefined;

  useEffect(() => {
    if (!previewFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(previewFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [previewFile]);

  // Attach from anywhere in the window: paste a screenshot/file (⌘V) or
  // drop files anywhere — no need to aim for the small drop zone.
  const canUpload = supported.includes("online_upload");
  const canLink = supported.includes("online_url");
  const addFilesRef = useRef<(l: FileList | File[] | null) => void>(() => {});
  useEffect(() => {
    addFilesRef.current = addFiles;
  });
  useEffect(() => {
    if (!canUpload && !canLink) return;
    function onPaste(e: ClipboardEvent) {
      const pastedFiles = Array.from(e.clipboardData?.files ?? []);
      if (canUpload && pastedFiles.length) {
        e.preventDefault();
        addFilesRef.current(pastedFiles);
        toast.success(pastedFiles.length === 1 ? "Attached from clipboard" : `Attached ${pastedFiles.length} files`);
        return;
      }
      // A pasted link (not into a text box) becomes the link submission.
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      const pasted = e.clipboardData?.getData("text")?.trim() ?? "";
      if (canLink && !typing && /^https?:\/\/\S+$/i.test(pasted)) {
        setMode("online_url");
        setUrl(pasted);
        toast.success("Link ready to submit");
      }
    }
    function hasFiles(e: DragEvent) {
      return Array.from(e.dataTransfer?.types ?? []).includes("Files");
    }
    function onDragOver(e: DragEvent) {
      if (!canUpload || !hasFiles(e)) return;
      e.preventDefault();
      setDragging(true);
    }
    function onDragLeave(e: DragEvent) {
      if (!e.relatedTarget) setDragging(false);
    }
    function onDrop(e: DragEvent) {
      if (!canUpload || !hasFiles(e)) return;
      e.preventDefault();
      setDragging(false);
      addFilesRef.current(e.dataTransfer?.files ?? null);
    }
    document.addEventListener("paste", onPaste);
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("dragleave", onDragLeave);
    document.addEventListener("drop", onDrop);
    return () => {
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("dragleave", onDragLeave);
      document.removeEventListener("drop", onDrop);
    };
  }, [canUpload, canLink]);

  if (supported.length === 0 || !mode) return null;

  const canSubmit =
    !submitting &&
    ((mode === "online_upload" && files.length > 0) ||
      (mode === "online_text_entry" && text.trim().length > 0) ||
      (mode === "online_url" && /^https?:\/\/.+/i.test(url.trim())));

  function addFiles(list: FileList | File[] | null) {
    if (!list) return;
    const incoming = Array.from(list);
    if (incoming.length === 0) return;
    setFiles((cur) => [...cur, ...incoming]);
    // Files can land from anywhere (drop / paste), so jump to Upload.
    if (supported.includes("online_upload")) setMode("online_upload");
  }

  async function submit() {
    setSubmitting(true);
    try {
      const form = new FormData();
      form.set("type", mode as string);
      if (mode === "online_upload") files.forEach((f) => form.append("files", f));
      if (mode === "online_text_entry") form.set("body", text);
      if (mode === "online_url") form.set("url", url);

      const res = await fetch(`/api/assignments/${assignment.id}/submit`, { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Submission failed");

      clearDraft(assignment.id);
      toast.success("Submitted to Canvas — marked done ✓");
      setWriterOpen(false);
      setFiles([]);
      setText("");
      setUrl("");
      if (onSubmitted) onSubmitted();
      else await globalMutate((key) => typeof key === "string" && key.startsWith("/api/assignments"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {supported.length > 1 && (
        <SlidingSegment
          fill
          value={mode}
          onChange={(m) => setMode(m)}
          options={supported.map((t) => {
            const meta = TYPE_META[t];
            return {
              value: t,
              label: (
                <>
                  <meta.icon className="size-3.5 shrink-0" />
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
        transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
        className="flex flex-col"
      >
      {mode === "online_upload" && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            className={cn(
              "flex min-h-32 flex-col items-center justify-center gap-2 [@media(min-height:820px)]:min-h-40 rounded-[var(--radius-lg)] border-2 border-dashed px-4 py-7 text-center transition-[background-color,border-color,transform] duration-200",
              dragging ? "scale-[1.01] border-accent bg-accent-soft" : "border-border-strong bg-background/30 hover:border-accent hover:bg-accent-soft"
            )}
          >
            <span className="glass-tint flex size-12 items-center justify-center rounded-full text-accent-foreground">
              <Upload className="size-5" />
            </span>
            <span className="text-[15px] font-semibold text-foreground">{dragging ? "Drop to add" : "Drop files here"}</span>
            <span className="text-[12.5px] text-foreground-muted">or paste a screenshot (⌘V) · or click to browse</span>
          </button>
          {/* Phones: scan a worksheet or snap a photo straight into the submission. */}
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="glass-control flex h-11 items-center justify-center gap-2 rounded-full text-[13.5px] font-semibold text-foreground md:hidden"
          >
            <Camera className="size-4 text-accent" /> Scan or take a photo
          </button>
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
          {files.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {files.map((f, i) => (
                <li key={`${f.name}-${i}`} className="overflow-hidden rounded-[var(--radius-md)] border border-border bg-overlay-hover">
                  <div className="flex items-center gap-2 px-2.5 py-2 text-[12.5px]">
                    <button
                      type="button"
                      onClick={() => setPreviewIdx(previewIdx === i ? null : i)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <Eye className={cn("size-3.5 shrink-0", previewIdx === i ? "text-accent" : "text-foreground-subtle")} />
                      <span className="min-w-0 flex-1 truncate text-foreground">{f.name}</span>
                      <span className="shrink-0 text-foreground-subtle">{formatBytes(f.size)}</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Remove file"
                      onClick={() => {
                        setFiles((cur) => cur.filter((_, idx) => idx !== i));
                        setPreviewIdx(null);
                      }}
                      className="shrink-0 text-foreground-subtle hover:text-danger"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                  {previewIdx === i && previewUrl && (
                    <div className="animate-entrance-fade border-t border-border bg-background/40">
                      {f.type.startsWith("image/") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={previewUrl} alt={f.name} className="mx-auto max-h-96 w-auto max-w-full object-contain p-2" />
                      ) : f.type === "application/pdf" ? (
                        <iframe src={previewUrl} title={f.name} className="h-96 w-full" />
                      ) : f.type.startsWith("text/") ? (
                        <iframe src={previewUrl} title={f.name} className="h-56 w-full bg-white" />
                      ) : (
                        <p className="px-3 py-6 text-center text-[12.5px] text-foreground-subtle">
                          No preview for this file type — it will upload as-is.
                        </p>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {mode === "online_text_entry" && (
        <button
          type="button"
          onClick={() => setWriterOpen(true)}
          className="group flex min-h-44 flex-col justify-center gap-2 rounded-[var(--radius-lg)] border-2 border-dashed border-border-strong bg-background/30 p-5 text-left transition-colors hover:border-accent hover:bg-accent-soft"
        >
          {text.trim() ? (
            <>
              <span className="line-clamp-4 whitespace-pre-wrap text-[13.5px] leading-relaxed text-foreground">{text}</span>
              <span className="mt-1 flex items-center justify-between text-[12px] text-foreground-subtle">
                <span className="flex items-center gap-1">
                  <Check className="size-3.5 text-success" /> {wordCount(text)} words · draft saved
                </span>
                <span className="font-semibold text-accent group-hover:underline">Keep writing</span>
              </span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
                <PenLine className="size-5 text-accent" /> Write your response
              </span>
              <span className="text-[12.5px] text-foreground-muted">Opens a full-screen writer with the instructions beside you. Saves as you type.</span>
            </>
          )}
        </button>
      )}

      {mode === "online_url" && (
        <div className="flex flex-col gap-2 rounded-[var(--radius-lg)] border-2 border-dashed border-border-strong bg-background/30 p-5">
          <span className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
            <Link2 className="size-4 text-accent" /> Paste your link
          </span>
          <Input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && canSubmit) submit(); }} placeholder="https://docs.google.com/…" type="url" className="h-11 text-[14px]" autoFocus />
        </div>
      )}

      </motion.div>
      </AnimatePresence>

      <Writer
        open={writerOpen}
        onOpenChange={setWriterOpen}
        assignment={assignment}
        text={text}
        onTextChange={editText}
        saved={saved}
        submitting={submitting}
        onSubmit={submit}
      />

      <Button
        onClick={submit}
        disabled={!canSubmit}
        // Inline so it beats the glass material's own position rule: the
        // button stays pinned in view while the column scrolls.
        style={{ position: "sticky", bottom: 0 }}
        className="z-10 mt-1 h-11 w-full text-[14px] shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.25)]"
      >
        {submitting ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
        {submitting ? "Submitting…" : "Submit to Canvas"}
      </Button>
    </div>
  );
}

