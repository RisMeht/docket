import type { CSSProperties } from "react";
import { GLOW_LIGHTS, glowTier, itemById, type GlowTier } from "@/lib/rewards/catalog";
import { cn } from "@/lib/utils";

/*
 * A glow: coloured light on glass. A slow aurora drifting behind the
 * content, a lit line where the light catches the card's top edge, and
 * (rare) a shimmer running along that edge or (epic and up) a few motes
 * of light rising. Styles live in the "Glows" block of globals.css.
 *
 * With no `id` it reads the equipped glow from <html> (xp-watcher sets
 * --gl-1/2/3 and data-glow-tier there), which is how the Today card uses it.
 */
export const glowVars = (id: string | null | undefined): CSSProperties | undefined => {
  const c = id ? GLOW_LIGHTS[id] : undefined;
  return c ? ({ "--gl-1": c[0], "--gl-2": c[1], "--gl-3": c[2] } as CSSProperties) : undefined;
};

export const tierFor = (id: string | null | undefined): GlowTier => glowTier(id ? itemById(id) : undefined);

export function GlowLight({ id, className }: { id?: string | null; className?: string }) {
  const own = id !== undefined;
  if (own && (!id || !GLOW_LIGHTS[id])) return null;
  return (
    <span aria-hidden className={cn("glow-light", className)} data-tier={own ? tierFor(id) : undefined} style={own ? glowVars(id) : undefined}>
      <span className="gl-aurora" />
      <span className="gl-edge" />
      <span className="gl-motes">
        <i /><i /><i /><i /><i /><i /><i />
      </span>
    </span>
  );
}

/** Shop and Collection art for a glow: a tiny Today card lit by it. */
export function GlowPreview({ id, className }: { id: string; className?: string }) {
  return (
    <span aria-hidden className={cn("glow-preview", className)} style={glowVars(id)}>
      <span className="glow-preview-card">
        <GlowLight id={id} />
        <span className="bar" />
        <span className="bar" />
        <span className="bar" />
      </span>
    </span>
  );
}
