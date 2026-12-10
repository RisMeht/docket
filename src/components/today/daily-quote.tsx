"use client";
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { quoteFor } from "@/lib/daily-quote";
import { useWellbeing } from "@/lib/wellbeing-prefs";

const noop = () => () => {};
const localDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * One quiet line under the greeting: a new quote each day, the same for
 * everyone that date. Tap to copy. Hidden from Settings > Wellbeing.
 * Drawn only after mount so the date is the student's own.
 */
export function DailyQuote() {
  const [prefs] = useWellbeing();
  const day = useSyncExternalStore(noop, localDay, () => null);
  if (!day || !prefs.quote) return null;
  const q = quoteFor(day);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`“${q.text}” — ${q.by}`);
      toast.success("Quote copied");
    } catch {
      toast.error("Couldn't copy that");
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      title="Copy this quote"
      className="daily-quote mt-2 block max-w-[62ch] rounded-md text-left text-[15px] leading-snug text-foreground-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
    >
      <span className="italic [font-family:ui-serif,'New_York','Iowan_Old_Style',Georgia,serif]">{`“${q.text}”`}</span>
      <span className="ml-1.5 whitespace-nowrap text-[13px] text-foreground-subtle">{q.by}</span>
    </button>
  );
}
