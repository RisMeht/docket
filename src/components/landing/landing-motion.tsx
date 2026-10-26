"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { MotionConfig, useInView, useReducedMotion } from "framer-motion";
import { Pause, Play } from "@/components/icons";

const LandingMotion = createContext({ enabled: true, reduced: false, paused: false, toggle: () => {} });
const subscribeVisibility = (listener: () => void) => {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
};

/** Marketing demos play without a click, and sleep when nobody can see them. */
export function LandingMotionProvider({ children }: { children: ReactNode }) {
  const reduced = !!useReducedMotion();
  const [paused, setPaused] = useState(false);
  return (
    <LandingMotion.Provider value={{ enabled: !paused && !reduced, reduced, paused, toggle: () => setPaused(value => !value) }}>
      <MotionConfig reducedMotion="user">
        <div className="landing-root relative isolate flex min-h-dvh flex-col bg-[#fbfbfd] text-[#1d1d1f]" data-landing-motion={paused || reduced ? "paused" : "playing"}>
          {children}
        </div>
      </MotionConfig>
    </LandingMotion.Provider>
  );
}

export const useLandingMotion = () => useContext(LandingMotion);

export function LandingMotionControl() {
  const { paused, reduced, toggle } = useLandingMotion();
  if (reduced) return <span className="text-[12px] text-black/50">Reduced motion</span>;
  return <button type="button" onClick={toggle} aria-pressed={paused} aria-label={paused ? "Resume animations" : "Pause animations"} title={paused ? "Resume animations" : "Pause animations"} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full px-3 text-[#1d1d1f]/65 transition-colors hover:bg-black/5 hover:text-[#1d1d1f]">{paused ? <Play className="size-4" /> : <Pause className="size-4" />}{paused ? "Resume animations" : "Pause animations"}</button>;
}

export function useLandingSequence(durations: readonly number[]) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: .25 });
  const visible = useSyncExternalStore(subscribeVisibility, () => document.visibilityState === "visible", () => true);
  const { enabled, reduced } = useLandingMotion();
  const [phase, setPhase] = useState(0);
  const duration = durations[phase];
  const length = durations.length;
  const playing = enabled && inView && visible;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setPhase(value => (value + 1) % length), duration);
    return () => window.clearTimeout(timer);
  }, [playing, phase, duration, length]);
  return { ref, phase, playing, reduced };
}
