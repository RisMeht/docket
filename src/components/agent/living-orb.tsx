import { cn } from "@/lib/utils";

export type OrbState = "idle" | "thinking" | "responding";

/** Layered color light stays clipped inside a small glass lens. */
export function LivingOrb({ className, state, thinking, children }: { className?: string; state?: OrbState; thinking?: boolean; children?: React.ReactNode }) {
  const currentState = state ?? (thinking ? "thinking" : "idle");
  return (
    <span className={cn("ai-orb-shell relative block shrink-0", currentState === "thinking" && "is-thinking", currentState === "responding" && "is-responding", className)} data-state={currentState} aria-hidden="true">
      <span className="ai-orb-rim" />
      <span className="ai-orb-core">
        <span className="siri-blobs">
          <span className="siri-blob siri-b1" />
          <span className="siri-blob siri-b2" />
          <span className="siri-blob siri-b3" />
          <span className="siri-blob siri-b4" />
        </span>
        <span className="ai-orb-shine" />
      </span>
      {children}
    </span>
  );
}
