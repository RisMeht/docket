"use client";

import Link from "next/link";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

/** The one agreement box, on sign-up and in the Terms window. Ticking it is
 * the agreement, so the wording names the age rule and parent consent. */
export function AgreeRow({ id, checked, onChange, attention, className }: { id: string; checked: boolean; onChange: (v: boolean) => void; attention?: number; className?: string }) {
  return (
    <div
      // Re-keyed on each failed attempt so the nudge plays again.
      key={attention}
      className={cn("flex items-start gap-3 rounded-[var(--r-lg)] px-3.5 py-3 transition-[background,box-shadow] duration-200", attention ? "legal-nudge bg-[var(--accent-soft)] ring-1 ring-[var(--accent-ring)]" : "bg-overlay-hover", className)}
    >
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} className="mt-[3px]" aria-label="I'm 13 or older and agree to the Terms of Service and Privacy Policy" aria-describedby={`${id}-hint`} />
      <label htmlFor={id} className="text-[13px] leading-[1.5] text-foreground-muted">
        I&apos;m 13 or older and agree to the{" "}
        <Link href="/terms" target="_blank" className="font-medium text-foreground underline decoration-foreground/25 underline-offset-2 hover:decoration-foreground">Terms of Service</Link>{" "}and{" "}
        <Link href="/privacy" target="_blank" className="font-medium text-foreground underline decoration-foreground/25 underline-offset-2 hover:decoration-foreground">Privacy Policy</Link>.
        <span id={`${id}-hint`} className="mt-0.5 block text-[12px] text-foreground-subtle">If you&apos;re under 18, a parent or guardian has read them with you and agrees too.</span>
      </label>
    </div>
  );
}
