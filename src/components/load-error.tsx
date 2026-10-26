"use client";

import { useState } from "react";

/** A failed request stays recoverable instead of looking empty or loading forever. */
export function LoadError({ title, description = "We couldn’t load this right now. Please try again.", retry, embedded = false }: { title: string; description?: string; retry: () => unknown; embedded?: boolean }) {
  const [retrying, setRetrying] = useState(false);
  async function tryAgain() {
    setRetrying(true);
    try { await retry(); } catch { /* Keep the error and retry available. */ }
    finally { setRetrying(false); }
  }
  const Heading = embedded ? "h2" : "h1";
  return (
    <section role="alert" className="glass mx-auto w-full max-w-2xl rounded-[var(--radius-lg)] p-6">
      <Heading className="text-[20px] font-semibold tracking-tight text-foreground">{title}</Heading>
      <p className="mt-2 text-[14px] leading-relaxed text-foreground-muted">{description}</p>
      <button type="button" onClick={() => void tryAgain()} disabled={retrying} className="glass-control mt-4 min-h-11 rounded-full px-5 text-[14px] font-semibold text-foreground disabled:opacity-50">{retrying ? "Trying again…" : "Try again"}</button>
    </section>
  );
}
