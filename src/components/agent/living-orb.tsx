"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { registerOrb, type OrbHandle, type OrbState } from "@/components/agent/orb-renderer";

export type { OrbState };

/**
 * The assistant orb: a clear glass sphere. `.orb-glass` softly blurs the
 * real page behind it; the canvas on top draws the drifting colored light,
 * the iridescent rim and the reflections (see orb-renderer.ts).
 * `.orb-fallback` is shown instead if WebGL isn't available.
 *
 * `still`: draw once and don't animate (older chat avatars).
 */
export function LivingOrb({ className, state, thinking, still = false, children }: { className?: string; state?: OrbState; thinking?: boolean; still?: boolean; children?: React.ReactNode }) {
  const currentState: OrbState = state ?? (thinking ? "thinking" : "idle");
  const boxRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<OrbHandle | null>(null);
  const initial = useRef({ state: currentState, still });

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;
    const h = registerOrb(canvas, box, initial.current.state, initial.current.still);
    if (!h) box.setAttribute("data-fallback", "");
    handle.current = h;
    return () => {
      h?.dispose();
      handle.current = null;
    };
  }, []);
  useEffect(() => {
    handle.current?.setState(currentState);
  }, [currentState]);
  useEffect(() => {
    handle.current?.setStill(still);
  }, [still]);

  return (
    <span ref={boxRef} className={cn("living-orb relative block shrink-0", className)} data-state={currentState} aria-hidden="true">
      <span className="orb-glass" />
      <span className="orb-fallback" />
      <canvas ref={canvasRef} className="orb-canvas" />
      {children}
    </span>
  );
}
