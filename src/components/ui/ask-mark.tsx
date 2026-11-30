import { LivingOrb } from "@/components/agent/living-orb";
import { cn } from "@/lib/utils";

/**
 * Docket's assistant, as a small mark: the same living glass orb as the Ask
 * button in the top bar. Use it only where the words or the action come from
 * the assistant (an answer, a summary, "Ask"). Size it like an icon:
 * `size-3.5`, `size-4`. `thinking` makes it swirl while an answer is being
 * written. Every orb shares one renderer, and orbs off screen don't draw.
 */
export function AskMark({ className, thinking = false }: { className?: string; thinking?: boolean }) {
  return <LivingOrb className={cn("inline-block size-4 shrink-0 align-[-0.15em]", className)} state={thinking ? "thinking" : "idle"} />;
}
