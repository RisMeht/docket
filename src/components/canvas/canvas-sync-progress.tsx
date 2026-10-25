"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "@/components/icons";

/** The sync doesn't stream progress. Show an honest waiting state instead
 * of marking scheduled, potentially unfinished stages as complete. */
export function CanvasSyncProgress() {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setSlow(true), 12000); return () => clearTimeout(timer); }, []);
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-4 py-8 text-center">
      <Loader2 className="size-9 animate-spin text-accent" aria-hidden="true" />
      <div>
        <p className="text-[18px] font-semibold text-foreground">Connecting your Canvas</p>
        <p className="mt-2 text-[14px] leading-relaxed text-foreground-muted">{slow ? "Canvas is taking a little longer. We're still waiting for your classes and assignments." : "Your classes and assignments will appear when they're ready. This usually takes a few seconds."}</p>
      </div>
    </div>
  );
}
