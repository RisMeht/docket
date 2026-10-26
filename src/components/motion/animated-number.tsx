"use client";

import { cn } from "@/lib/utils";

const DIGITS = "0123456789";

/**
 * Odometer number: every digit is a column that rolls to its new value
 * (compositor transforms only). Non-digit characters (%, +, /) render as-is.
 */
export function AnimatedNumber({ value, className }: { value: number | string; className?: string }) {
  const text = String(value);
  const chars = text.split("");
  return (
    <span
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
