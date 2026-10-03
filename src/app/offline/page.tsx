import type { Metadata } from "next";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = { title: "Offline · Docket", robots: { index: false } };

/** Shown by the installed app when there's no signal and this page hasn't
 * been saved yet. Static, so it's always ready offline. */
export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <span className="flex size-16 items-center justify-center rounded-[20px] bg-accent text-white shadow-[0_12px_30px_-10px_var(--accent)]">
        <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden>
          <path d="M9.5 16.6L13.8 20.8L22.5 11.4" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-foreground">You&apos;re offline</h1>
      <p className="max-w-xs text-[15px] leading-relaxed text-foreground-muted">
        This page hasn&apos;t been saved for offline yet. Your Today list works without signal once you&apos;ve opened it online.
      </p>
      <RetryButton />
    </main>
  );
}
