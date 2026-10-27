"use client";

import { CloudCheck } from "@/components/icons";

/** A single, quiet confirmation inside the original form's footprint. */
export function SubmissionReceipt({ kind, detail }: { kind: "online_upload" | "online_text_entry" | "online_url" | "media_recording"; detail: string }) {
  return <div className="submission-receipt absolute inset-0 flex flex-col items-center justify-center gap-2 px-2 text-center" role="status" aria-live="polite" aria-atomic="true">
    <span className="submission-confirmation flex size-12 shrink-0 items-center justify-center rounded-full bg-success/10 text-success" aria-hidden="true"><svg viewBox="0 0 32 32" className="size-7" fill="none"><path className="submission-confirmation-check" pathLength="1" d="M8 16.5 13.4 22 24 10.5" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
    <p className="text-[19px] font-semibold tracking-tight text-foreground">Turned in</p>
    <p className="text-[12px] leading-relaxed text-foreground-muted">Canvas received your {kind === "media_recording" ? "recording" : kind === "online_url" ? "link" : kind === "online_text_entry" ? "answer" : "work"}.</p>
    <div className="mt-1 flex max-w-full items-center gap-1.5 text-[11px] text-foreground-muted"><CloudCheck className="size-3.5 shrink-0 text-success" /><span className="min-w-0 truncate">{detail}</span></div>
  </div>;
}
