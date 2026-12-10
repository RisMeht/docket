"use client";
import { DateTime } from "luxon";
import { useMe } from "@/lib/hooks";
import { toast } from "sonner";
import { quoteFor } from "@/lib/daily-quote";
import { useWellbeing } from "@/lib/wellbeing-prefs";

/** Today in the student's own time zone, the same on the server and in the
 * browser, so the quote never swaps after the page draws. */
const dayIn = (tz: string) => DateTime.now().setZone(tz).toISODate() ?? new Date().toISOString().slice(0, 10);

/**
 * One quiet line under the greeting: a new quote each day, the same for
 * everyone that date. Tap to copy. Hidden from Settings > Wellbeing.
 * Rendered with the page so it never shifts what's below it.
 */
export function DailyQuote() {
  const [prefs] = useWellbeing();
  const { data: me } = useMe();
  const day = dayIn(me?.user?.timezone ?? "America/New_York");
  if (!prefs.quote) return null;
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
