import { cn } from "@/lib/utils";

/**
 * The assistant's living orb: coloured light swirling in a glass sphere,
 * an iridescent rim that turns, and a liquid outline (styles under
 * "Assistant launcher" in globals.css). `thinking` speeds it all up.
 */
export function LivingOrb({ className, thinking, children }: { className?: string; thinking?: boolean; children?: React.ReactNode }) {
  return (
    <span className={cn("ai-orb-shell relative block shrink-0", thinking && "is-thinking", className)} aria-hidden="true">
      <span className="ai-orb-glow" />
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
