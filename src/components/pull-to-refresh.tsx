"use client";

import { useEffect, useRef, useState } from "react";
import { mutate } from "swr";
import { RefreshCw } from "@/components/icons";
import { cn } from "@/lib/utils";

const TRIGGER = 72;
const MAX = 110;

/** Phone-style pull to refresh: pull down at the top of a page to sync
 * with Canvas and reload everything on screen. Touch screens only. */
export function PullToRefresh() {
  const dotRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<HTMLSpanElement>(null);
  const [refreshing, setRefreshing] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) return;
    const main = document.querySelector("main");
    const dot = dotRef.current;
    const icon = iconRef.current;
    if (!main || !dot || !icon) return;
    let startY: number | null = null;
    let pull = 0;

    const paint = (animate: boolean) => {
      dot.style.transition = animate ? "transform 380ms cubic-bezier(0.22,1,0.36,1), opacity 300ms" : "none";
      dot.style.transform = `translate(-50%, ${pull - 56}px) scale(${0.6 + Math.min(pull / TRIGGER, 1) * 0.4})`;
      dot.style.opacity = String(Math.min(pull / 40, 1));
      icon.style.transform = `rotate(${pull * 3}deg)`;
      dot.dataset.ready = pull >= TRIGGER ? "1" : "";
    };

    const onStart = (e: TouchEvent) => {
      if (busy.current || main.scrollTop > 0 || document.documentElement.hasAttribute("data-dialog-open") || document.querySelector("[data-tour-ui]")) return;
      startY = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      if (startY === null) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0 || main.scrollTop > 0) {
        // Only touch the indicator if it was showing: writing its style on
        // every move of an ordinary scroll cost a restyle per frame.
        if (pull !== 0) {
          pull = 0;
          paint(false);
        }
        return;
      }
      const before = pull;
      pull = Math.min(MAX, dy * 0.5);
      if (before < TRIGGER && pull >= TRIGGER) navigator.vibrate?.(8);
      paint(false);
    };
    const onEnd = async () => {
      if (startY === null) return;
      startY = null;
      if (pull < TRIGGER) {
        pull = 0;
        paint(true);
        return;
      }
      busy.current = true;
      setRefreshing(true);
      pull = 64;
      paint(true);
      try {
        await fetch("/api/canvas/sync?force=1", { method: "POST" }).catch(() => null);
        await mutate(() => true);
      } finally {
        busy.current = false;
        setRefreshing(false);
        pull = 0;
        paint(true);
      }
    };
    main.addEventListener("touchstart", onStart, { passive: true });
    main.addEventListener("touchmove", onMove, { passive: true });
    main.addEventListener("touchend", onEnd);
    main.addEventListener("touchcancel", onEnd);
    return () => {
      main.removeEventListener("touchstart", onStart);
      main.removeEventListener("touchmove", onMove);
      main.removeEventListener("touchend", onEnd);
      main.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  return (
    <div
      ref={dotRef}
      aria-hidden
      className="pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+64px)] z-[60] flex size-10 items-center justify-center rounded-full bg-surface text-accent opacity-0 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.35)]"
      style={{ transform: "translate(-50%, -56px)" }}
    >
      <span ref={iconRef} className="flex">
        <RefreshCw className={cn("size-[18px]", refreshing && "animate-spin")} strokeWidth={2.4} />
      </span>
    </div>
  );
}
