"use client";

import { useEffect, useRef, useState } from "react";

import { useAnimate, useReducedMotion } from "framer-motion";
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
        const el = e.currentTarget;
        onClick(e);
        // The equipped check-off effect, unless the tap opened a "hand it in
        // first" prompt instead of finishing the item. Its position is read
        // here, after the tap's frame, so the click never forces a layout.
        if (!done)
          setTimeout(() => {
            if (document.querySelectorAll("[role=dialog], [role=alertdialog]").length > dialogs) return;
            const r = el.getBoundingClientRect();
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
  // Animate the same element when the value actually flips. Re-creating it
  // (the old keyed remount) removed the node under the pointer, so the row
  // lost :hover and its buttons faded away right after a click.
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const previous = useRef(starred);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (previous.current === starred) return;
    previous.current = starred;
    if (reduce || !scope.current) return;
    void (starred
      ? animate(scope.current, { scale: [0.55, 1.2, 0.96, 1], rotate: [-18, 8, -2, 0] }, { duration: 0.5, ease: [0.23, 1, 0.32, 1], times: [0, 0.45, 0.75, 1] })
      : animate(scope.current, { scale: [0.82, 1] }, { duration: 0.22, ease: [0.23, 1, 0.32, 1] }));
  }, [starred, animate, scope, reduce]);
  return (
    // A plain button with a CSS press (it's in every row of every list): a
    // motion component and a permanent will-change here meant one framer
    // node and one GPU layer per row. The star's own pop still runs through
    // useAnimate, which promotes it only while it plays.
    <button
      type="button"
      onClick={(e) => {
        // A light tap on phones that support it (Android).
        navigator.vibrate?.(10);
        onClick(e);
      }}
      className={cn("star-toggle relative shrink-0 text-foreground-subtle transition-[color,opacity,scale] duration-200 hover:text-warning active:scale-90 active:duration-100", className)}
      aria-label={starred ? "Unstar" : "Star"}
    >
      <span ref={scope} className="block">
        <Star className={cn("size-4 transition-[fill,color] duration-150", starred && "fill-warning text-warning")} />
      </span>
    </button>
  );
}
