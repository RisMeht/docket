"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { mutate as globalMutate } from "swr";
import { Upload, FileText, Link2, X, Loader2, Paperclip, Eye, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea, Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { AssignmentDTO } from "@/lib/types";

type SupportedType = "online_upload" | "online_text_entry" | "online_url";

const TYPE_META: Record<SupportedType, { label: string; icon: typeof Upload }> = {
  online_upload: { label: "Upload files", icon: Upload },
  online_text_entry: { label: "Write text", icon: FileText },
  online_url: { label: "Submit a link", icon: Link2 },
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
  const [mode, setMode] = useState<SupportedType | null>(supported[0] ?? null);
  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [celebrating, setCelebrating] = useState(false);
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

  if (celebrating) return <SubmitCelebration />;

  if (supported.length === 0 || !mode) return null;

  const canSubmit =
    !submitting &&
    ((mode === "online_upload" && files.length > 0) ||
      (mode === "online_text_entry" && text.trim().length > 0) ||
      (mode === "online_url" && /^https?:\/\/.+/i.test(url.trim())));

  function addFiles(list: FileList | null) {
    if (!list) return;
    setFiles((cur) => [...cur, ...Array.from(list)]);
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

      toast.success("Submitted to Canvas");
      // Play the celebration inside the still-open dialog first: refreshing
      // the list moves this assignment to Completed, which unmounts the
      // dialog, so that has to wait until the animation has been seen.
      setCelebrating(true);
      onSubmitted?.();
      await new Promise((r) => setTimeout(r, 2000));
      await globalMutate("/api/assignments");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {supported.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {supported.map((t) => {
            const meta = TYPE_META[t];
            const active = mode === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setMode(t)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                  active ? "border-accent bg-accent-soft text-accent" : "border-border-strong text-foreground-muted hover:text-foreground"
                )}
              >
                <meta.icon className="size-3.5" />
                {meta.label}
              </button>
            );
          })}
        </div>
      )}

      {mode === "online_upload" && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-dashed border-border-strong bg-overlay-hover py-6 text-center text-[13px] text-foreground-muted transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
          >
            <Paperclip className="size-4" />
            Click to choose files
          </button>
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
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write your submission…"
          rows={5}
        />
      )}

      {mode === "online_url" && (
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" type="url" />
      )}

      <Button size="sm" onClick={submit} disabled={!canSubmit} className="self-start">
        {submitting ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
        {submitting ? "Submitting…" : "Submit to Canvas"}
      </Button>
    </div>
  );
}

const CONFETTI = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  const dist = 70 + (i % 3) * 22;
  return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, delay: (i % 4) * 40, hue: [152, 210, 45, 330][i % 4] };
});

function SubmitCelebration() {
  return (
    <div className="relative flex flex-col items-center justify-center gap-3 py-10">
      <div className="relative flex size-20 items-center justify-center">
        <span className="submit-ring absolute inset-0 rounded-full border-2 border-success" />
        <span className="submit-disc absolute inset-0 rounded-full bg-success shadow-[0_0_40px_var(--success)]" />
        <Check className="submit-check relative size-10 text-white" strokeWidth={3.2} />
        {CONFETTI.map((c, i) => (
          <span
            key={i}
            className="submit-confetti absolute left-1/2 top-1/2 size-2 rounded-full"
            style={
              {
                background: `hsl(${c.hue} 85% 58%)`,
                "--cx": `${c.x}px`,
                "--cy": `${c.y}px`,
                animationDelay: `${300 + c.delay}ms`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <p className="submit-text text-[16px] font-semibold text-foreground">Submitted to Canvas</p>
      <p className="submit-text text-[13px] text-foreground-muted" style={{ animationDelay: "120ms" }}>
        Nice work — marked complete.
      </p>
    </div>
  );
}
