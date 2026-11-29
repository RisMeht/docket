import { cn } from "@/lib/utils";

/**
 * Docket's assistant, as a small mark: a still glass drop in the accent,
 * the same orb as the Ask button, drawn in CSS so it costs nothing to show.
 * Use it only where the words or the action come from the assistant (an
 * answer, a summary, "Ask"). Size it like an icon: `size-3.5`, `size-4`.
 * `thinking` lets it breathe while an answer is being written.
 */
export function AskMark({ className, thinking = false }: { className?: string; thinking?: boolean }) {
  return <span aria-hidden className={cn("ask-mark inline-block size-4 shrink-0", className)} data-thinking={thinking ? "" : undefined} />;
}
