import { cn } from "@/lib/utils";

export type OrbState = "idle" | "thinking" | "responding";

/**
 * Siri-style orb: a dark glass sphere with ribbons of colored light
 * swirling inside it. Thinking speeds the ribbons up and sends a streak of
 * light around the rim. Everything is clipped to the circle (clip-path), so
 * nothing ever spills out as a square. Styles: "Siri orb" in globals.css.
 */
export function LivingOrb({ className, state, thinking, children }: { className?: string; state?: OrbState; thinking?: boolean; children?: React.ReactNode }) {
  const currentState = state ?? (thinking ? "thinking" : "idle");
  return (
    <span className={cn("ai-orb-shell siri-v2 relative block shrink-0", currentState === "thinking" && "is-thinking", currentState === "responding" && "is-responding", className)} data-state={currentState} aria-hidden="true">
      <span className="ai-orb-rim" />
      <span className="ai-orb-core">
        <span className="orb-ribbons">
          <span className="orb-ribbon orb-r1" />
          <span className="orb-ribbon orb-r2" />
          <span className="orb-ribbon orb-r3" />
          <span className="orb-ribbon orb-r4" />
        </span>
        <span className="orb-streak" />
        <span className="ai-orb-shine" />
      </span>
      {children}
    </span>
  );
}
