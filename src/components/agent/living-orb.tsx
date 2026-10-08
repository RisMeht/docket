"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { registerOrb, type OrbHandle, type OrbState } from "@/components/agent/orb-renderer";

export type { OrbState };

/**
 * The assistant orb: a dark glass sphere with ribbons of light curling
 * inside, an iridescent rim, and a soft glow. While thinking a wireframe
 * shell and a cloud of particles fade in around it; replying and finishing
 * an action send out a pulse; an error flushes it warm and shakes it.
 * Drawn by orb-renderer.ts (one shared WebGL shader). `.orb-fallback` is
 * shown instead if WebGL isn't available.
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
      <span className="orb-fallback" />
      <canvas ref={canvasRef} className="orb-canvas" />
      {children}
    </span>
  );
}
