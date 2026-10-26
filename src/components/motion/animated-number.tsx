"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const DIGITS = "0123456789";

/**
 * Odometer number: every digit is a column that rolls to its new value
 * (compositor transforms only), and the whole number gives a small bounce
 * when it changes. Non-digit characters (%, +, /) render as-is.
 */
export function AnimatedNumber({ value, className }: { value: number | string; className?: string }) {
  const text = String(value);
  const prev = useRef(text);
  const ref = useRef<HTMLSpanElement>(null);

  // A little bounce + glow when the number changes. Web Animations API, so
  // the digits aren't remounted (that would cancel their roll).
  useEffect(() => {
    if (prev.current === text) return;
    const up = Number(text.replace(/[^\d.-]/g, "")) > Number(prev.current.replace(/[^\d.-]/g, ""));
    prev.current = text;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = ref.current?.animate(
      [
        { transform: "scale(1)", filter: "brightness(1)" },
        { transform: `scale(1.14) translateY(${up ? -2 : 2}px)`, filter: "brightness(1.25)", offset: 0.35 },
        { transform: "scale(1)", filter: "brightness(1)" },
      ],
      { duration: 620, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" }
    );
    // A newer value replaces the previous celebration instead of layering
    // another transform animation over it. Also cancel on unmount.
    return () => animation?.cancel();
  }, [text]);

  const chars = text.split("");
  return (
    <span
      ref={ref}
      className={cn("odo inline-flex tabular-nums", className)}
      aria-label={text}
      role="img"
    >
      {chars.map((ch, i) => {
        // Key from the right so existing digits keep their column (and roll)
        // when the number gains or loses a digit.
        const key = chars.length - i;
        const d = DIGITS.indexOf(ch);
        if (d === -1) {
          return (
            <span key={`c${key}`} aria-hidden>
              {ch}
            </span>
          );
        }
        return (
          <span key={key} aria-hidden className="odo-col relative inline-block h-[1em] overflow-hidden leading-none">
            <span className="odo-strip block" style={{ transform: `translateY(${-d * 10}%)` }}>
              {DIGITS.split("").map((n) => (
                <span key={n} className="block h-[1em] leading-none">
                  {n}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}
