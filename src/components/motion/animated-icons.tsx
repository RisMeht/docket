"use client";

import { CALM_TRANSITION } from "@/lib/motion";
import { useState } from "react";

import { motion } from "framer-motion";
import { Star } from "@/components/icons";
import { cn } from "@/lib/utils";
import { playFx } from "@/lib/rewards/fx";

export function AnimatedCheckToggle({
  done,
  onClick,
  className,
}: {
  done: boolean;
  onClick: (e: React.MouseEvent) => void;
  className?: string;
}) {
  // Instant and satisfying: the circle fills (with a little overshoot), a
  // white check draws itself, and a ring + six sparks burst outward. All
  // CSS transforms/opacity (see .check-* in globals.css), so it starts on
  // the very frame you click and never waits on the network.
  const [burst, setBurst] = useState(0);
  return (
    <button
      type="button"
      onClick={(e) => {
        // A light tap on phones that support it (Android).
        navigator.vibrate?.(10);
        if (!done) {
          setBurst((n) => n + 1);
        }
        const dialogs = document.querySelectorAll("[role=dialog], [role=alertdialog]").length;
        const r = e.currentTarget.getBoundingClientRect();
        onClick(e);
        // The equipped check-off effect, unless the tap opened a "hand it in
        // first" prompt instead of finishing the item.
        if (!done)
          setTimeout(() => {
            if (document.querySelectorAll("[role=dialog], [role=alertdialog]").length > dialogs) return;
            playFx(document.documentElement.getAttribute("data-fx"), r.left + r.width / 2, r.top + r.height / 2);
          }, 60);
      }}
      data-done={done || undefined}
      className={cn("check-toggle relative grid size-5 shrink-0 place-items-center text-foreground-subtle hover:text-accent", className)}
      aria-label={done ? "Mark as not done" : "Mark as done"}
    >
      <svg viewBox="0 0 20 20" className="col-start-1 row-start-1 size-5 overflow-visible" aria-hidden>
        <circle className="check-ring" cx="10" cy="10" r="8.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle className="check-fill" cx="10" cy="10" r="9.4" />
        <path className="check-mark" d="M6.2 10.4l2.6 2.6 5.2-5.6" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
      </svg>
      {burst > 0 && (
        <span key={burst} aria-hidden className="check-burst pointer-events-none absolute inset-0">
          <span className="check-burst-ring" />
          {[0, 60, 120, 180, 240, 300, 30, 90, 150, 210, 270, 330].map((deg) => (
            <span key={deg} className="check-spark" style={{ ["--a" as string]: `${deg}deg` }} />
          ))}
        </span>
      )}
    </button>
  );
}

export function AnimatedStarToggle({
  starred,
  onClick,
  className,
}: {
  starred: boolean;
  onClick: (e: React.MouseEvent) => void;
  className?: string;
}) {
  return (
    <motion.button
      onClick={(e) => {
        // A light tap on phones that support it (Android).
        navigator.vibrate?.(10);
        onClick(e);
      }}
      whileTap={{ scale: 0.96 }}
      className={cn("shrink-0 text-foreground-subtle transition-[color,opacity] duration-200 hover:text-warning", className)}
      aria-label={starred ? "Unstar" : "Star"}
    >
      {/*
        Keyed on `starred` so the pop only plays once, right when the value
        actually flips — remounting via `initial` is a one-shot animation,
        unlike driving `animate` off the boolean directly, which can replay
        on any unrelated parent re-render (e.g. SWR's background refresh)
        because a fresh keyframe array is a new reference every render.
      */}
      <motion.span
        key={String(starred)}
        initial={starred ? { scale: 0.97, rotate: -2 } : false}
        animate={{ scale: 1, rotate: 0 }}
        transition={CALM_TRANSITION}
        className="block"
      >
        <Star className={cn("size-4", starred && "fill-warning text-warning")} />
      </motion.span>
    </motion.button>
  );
}
