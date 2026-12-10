"use client";
import { Heart } from "@/components/icons";
import { cn } from "@/lib/utils";

/** Shown with care when a message sounds like the student may be in crisis.
 * Real help, in plain words. Never blocks the chat. */
export function CrisisCard({ className }: { className?: string }) {
  return (
    <div role="note" aria-label="Support resources" className={cn("rounded-[18px] border border-rose-300/50 bg-rose-50/80 p-3.5 text-left text-[14px] leading-relaxed text-foreground dark:border-rose-400/25 dark:bg-rose-500/10", className)}>
      <p className="flex items-center gap-1.5 font-semibold"><Heart className="size-4 text-rose-500" /> You don&apos;t have to go through this alone</p>
      <p className="mt-1 text-foreground-muted">Talking to someone helps, any time, day or night:</p>
      <ul className="mt-2 flex flex-col gap-1.5">
        <li><a href="tel:988" className="font-semibold text-accent underline-offset-2 hover:underline">Call 988</a> or <a href="sms:988" className="font-semibold text-accent underline-offset-2 hover:underline">text 988</a>, the Suicide &amp; Crisis Lifeline (US)</li>
        <li><a href="sms:741741?&body=HOME" className="font-semibold text-accent underline-offset-2 hover:underline">Text HOME to 741741</a>, Crisis Text Line</li>
        <li>In danger right now? Call <a href="tel:911" className="font-semibold text-accent underline-offset-2 hover:underline">911</a>.</li>
      </ul>
      <p className="mt-2 text-foreground-muted">A trusted adult or your school counselor would want to know, too.</p>
    </div>
  );
}
