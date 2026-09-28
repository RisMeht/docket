"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { mutate as globalMutate } from "swr";
import { Upload, FileText, Link2, X, Loader2, Paperclip } from "lucide-react";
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
      await globalMutate("/api/assignments");
      onSubmitted?.();
      setFiles([]);
      setText("");
      setUrl("");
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
          <a
            href="https://acrobat.adobe.com/link/home/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-border py-2 text-[12.5px] text-foreground-muted transition-colors hover:border-accent hover:text-accent"
          >
            Scanned with Adobe Scan? Open Acrobat, download the PDF, then choose it above
          </a>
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
            <ul className="flex flex-col gap-1">
              {files.map((f, i) => (
                <li
                  key={`${f.name}-${i}`}
                  className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-overlay-hover px-2.5 py-1.5 text-[12.5px]"
                >
                  <span className="min-w-0 flex-1 truncate text-foreground">{f.name}</span>
                  <span className="shrink-0 text-foreground-subtle">{formatBytes(f.size)}</span>
                  <button
                    type="button"
                    onClick={() => setFiles((cur) => cur.filter((_, idx) => idx !== i))}
                    className="shrink-0 text-foreground-subtle hover:text-danger"
                  >
                    <X className="size-3.5" />
                  </button>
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
