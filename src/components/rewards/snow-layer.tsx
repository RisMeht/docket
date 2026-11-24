"use client";

import { useMemo } from "react";
import { useRewards } from "@/lib/use-rewards";
import { useChristmas } from "@/lib/use-christmas";

/** Let it snow: soft flakes over the background while the holidays are on
 * and the student switched it on. CSS only (see .snow-layer); hidden for
 * reduced motion and calm mode. */
export function SnowLayer() {
  const r = useRewards();
  const xmas = useChristmas();
  const flakes = useMemo(
    () => Array.from({ length: 42 }, (_, i) => {
      const k = (i * 9301 + 49297) % 233280;
      const f = (n: number) => ((k * (n + 1)) % 1000) / 1000;
      return { left: `${f(1) * 100}%`, size: 2 + f(2) * 4, dur: 9 + f(3) * 12, delay: -f(4) * 20, drift: `${(f(5) - 0.5) * 120}px`, o: 0.45 + f(6) * 0.5 };
    }),
    [],
  );
  // On by default in Christmas mode; the Let it snow switch overrides. The
  // Christmas Eve background has its own snow, so this one steps aside.
  const snow = (r.prefs.snow ?? xmas.on) && !xmas.scene;
  if (!xmas.season || !snow) return null;
  return (
    <div className="snow-layer" aria-hidden>
      {flakes.map((s, i) => (
        <i key={i} style={{ left: s.left, width: s.size, height: s.size, opacity: s.o, animationDuration: `${s.dur}s`, animationDelay: `${s.delay}s`, ["--drift" as string]: s.drift }} />
      ))}
    </div>
  );
}
