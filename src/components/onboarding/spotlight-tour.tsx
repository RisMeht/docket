"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, ArrowRight, ArrowLeft } from "lucide-react";
import { useTour, TOUR_STEPS } from "@/components/onboarding/tour-context";
import { cn } from "@/lib/utils";

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 8;

export function SpotlightTour() {
  const { active, step, stepIndex, next, back, skip } = useTour();
  const [rect, setRect] = useState<Rect | null>(null);

  useEffect(() => {
    if (!active || !step) return;

    function measure() {
      const el = document.querySelector(`[data-tour="${step!.target}"]`);
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }

    measure();
    window.addEventListener("resize", measure);
    const t = setTimeout(measure, 250);
    return () => {
      window.removeEventListener("resize", measure);
      clearTimeout(t);
    };
  }, [active, step]);

  if (!active || !step || !rect) return null;

  const viewportW = typeof window !== "undefined" ? window.innerWidth : 1200;
  const viewportH = typeof window !== "undefined" ? window.innerHeight : 800;
  const TOOLTIP_HEIGHT_ESTIMATE = 190;
  const GAP = 18;
  const EDGE_MARGIN = 16;
  const spaceBelow = viewportH - (rect.top + rect.height);
  const placeAbove = spaceBelow < TOOLTIP_HEIGHT_ESTIMATE + GAP && rect.top > TOOLTIP_HEIGHT_ESTIMATE + GAP;
  const rawTop = placeAbove ? rect.top - GAP - TOOLTIP_HEIGHT_ESTIMATE : rect.top + rect.height + GAP;
  const tooltipTop = Math.min(Math.max(rawTop, EDGE_MARGIN), viewportH - TOOLTIP_HEIGHT_ESTIMATE - EDGE_MARGIN);
  const tooltipLeft = Math.min(Math.max(rect.left, EDGE_MARGIN), viewportW - 336);

  const transitionStyle = "top 450ms cubic-bezier(0.16,1,0.3,1), left 450ms cubic-bezier(0.16,1,0.3,1), width 450ms cubic-bezier(0.16,1,0.3,1), height 450ms cubic-bezier(0.16,1,0.3,1)";

  return (
    <div className="fixed inset-0 z-[100]" aria-live="polite">
      {/* blocks interaction with the rest of the app while the tour is active */}
      <div className="absolute inset-0" />

      {/* single rounded cutout via box-shadow spread — avoids the mismatch
          between a sharp-cornered backdrop hole and a rounded ring border */}
      <div
        className="pointer-events-none absolute rounded-[var(--radius-md)] ring-2 ring-white/90"
        style={{
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
          boxShadow: "0 0 0 9999px rgba(0,0,0,0.6)",
          transition: transitionStyle,
        }}
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={step.target}
          initial={{ opacity: 0, y: placeAbove ? 8 : -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: placeAbove ? 8 : -8 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="absolute w-80 rounded-[var(--radius-lg)] border border-border bg-surface p-4 shadow-[var(--shadow-lg)]"
          style={{ top: tooltipTop, left: tooltipLeft }}
        >
          <button
            onClick={skip}
            className="absolute right-3 top-3 text-foreground-subtle transition-colors hover:text-foreground"
            aria-label="Skip tour"
          >
            <X className="size-4" />
          </button>
          <p className="pr-6 text-[14px] font-semibold text-foreground">{step.title}</p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-foreground-muted">{step.description}</p>

          <div className="mt-4 flex items-center justify-between">
            <div className="flex items-center gap-1">
              {TOUR_STEPS.map((_, i) => (
                <span
                  key={i}
                  className={cn(
                    "size-1.5 rounded-full transition-colors",
                    i === stepIndex ? "bg-accent" : "bg-overlay-hover-strong"
                  )}
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {stepIndex > 0 && (
                <button
                  onClick={back}
                  className="flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1.5 text-[12px] font-medium text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground"
                >
                  <ArrowLeft className="size-3" /> Back
                </button>
              )}
              <button
                onClick={next}
                className="flex items-center gap-1 rounded-[var(--radius-sm)] bg-accent px-2.5 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-accent-hover"
              >
                {stepIndex + 1 === TOUR_STEPS.length ? "Done" : "Next"} <ArrowRight className="size-3" />
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
