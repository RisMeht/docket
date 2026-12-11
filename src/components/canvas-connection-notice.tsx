"use client";

import { ConnectCanvasButton } from "@/components/canvas/canvas-connect-dialog";
import { Link2 } from "@/components/icons";

/** A connection requirement should offer the next step, not send people
 * hunting through a written menu path. Used by live Canvas tools. Opens
 * the one connect window, right here. */
export function CanvasConnectionNotice({ description }: { description: string }) {
  return (
    <section className="glass flex flex-wrap items-center gap-4 rounded-[var(--radius-lg)] p-5 sm:p-6">
      <Link2 aria-hidden className="size-5 shrink-0 text-accent" />
      <div className="min-w-0 flex-1 basis-48">
        <h2 className="text-[16px] font-semibold tracking-tight text-foreground">Connect your Canvas</h2>
        <p className="mt-1 text-[14px] leading-relaxed text-foreground-muted">{description}</p>
      </div>
      <ConnectCanvasButton className="glass-tint inline-flex min-h-11 items-center justify-center rounded-full px-5 text-[14px] font-semibold text-accent-foreground" />
    </section>
  );
}
