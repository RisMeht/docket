"use client";

import type { CSSProperties } from "react";
import { CloudCheck, FileText, Link2, PenLine } from "@/components/icons";

/** Only mount after Canvas confirms receipt. The paper, seal and sparks
 * each own their transform; the surrounding glass never fades. */
export function SubmissionReceipt({ kind, detail }: { kind: "online_upload" | "online_text_entry" | "online_url"; detail: string }) {
  const Icon = kind === "online_url" ? Link2 : kind === "online_text_entry" ? PenLine : FileText;
  return (
    <div className="submission-receipt flex min-h-[280px] flex-col items-center justify-center px-2 py-5 text-center" role="status" aria-live="polite" aria-atomic="true">
      <div className="submission-seal-stage relative mb-3 flex size-36 items-center justify-center" aria-hidden="true">
        <span className="submission-seal-aura absolute inset-2 rounded-full" />
        <span className="submission-seal-ring absolute inset-5 rounded-full border border-success/35" />
        <span className="submission-paper absolute flex h-[76px] w-[62px] flex-col items-center justify-center gap-2 rounded-[16px] border border-border-strong bg-surface text-accent shadow-lg">
          <Icon className="size-6" />
          <span className="h-0.5 w-7 rounded-full bg-current opacity-20" />
          <span className="h-0.5 w-5 rounded-full bg-current opacity-10" />
        </span>
        <span className="submission-seal relative flex size-[76px] items-center justify-center rounded-[26px] bg-success text-white">
          <span className="submission-seal-shine pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" />
          <svg viewBox="0 0 32 32" className="relative size-10" fill="none">
            <path className="submission-seal-check" pathLength="1" d="M8 16.5 13.4 22 24 10.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        {Array.from({ length: 8 }, (_, i) => {
          const angle = (i * Math.PI) / 4;
          return <span key={i} className="submission-spark absolute size-1.5 rounded-full bg-success" style={{ "--spark-x": `${Math.cos(angle) * 64}px`, "--spark-y": `${Math.sin(angle) * 64}px`, animationDelay: `${220 + (i % 3) * 25}ms` } as CSSProperties} />;
        })}
      </div>
      <p className="submission-receipt-title text-[24px] font-semibold leading-tight tracking-[-0.025em] text-foreground">Turned in</p>
      <p className="submission-receipt-copy mt-1.5 max-w-full text-[13px] leading-relaxed text-foreground-muted">Canvas received your {kind === "online_url" ? "link" : kind === "online_text_entry" ? "answer" : "work"}.</p>
      <div className="submission-receipt-meta mt-4 flex max-w-full items-center gap-1.5 rounded-full border border-success/15 bg-success/8 px-3 py-1.5 text-[12px] font-medium text-foreground-muted">
        <CloudCheck className="size-3.5 shrink-0 text-success" />
        <span className="min-w-0 truncate">{detail}</span>
      </div>
    </div>
  );
}
