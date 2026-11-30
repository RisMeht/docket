"use client";

import { useMemo, useState } from "react";
import { useRewards } from "@/lib/use-rewards";
import { useChristmas } from "@/lib/use-christmas";

/**
 * Let it snow: soft flakes while the holidays are on and the student has
 * snow on (the Christmas Eve background's snow is this layer too).
 *
 * The flakes fall ABOVE the app, not behind it. Behind it, every moving
 * flake sat under the glass cards, so the browser had to blur the
 * background again for every card on every frame: that was the lag. Above
 * the glass, each flake is a tiny layer the GPU moves on its own, with no
 * repainting and nothing re-blurred. Windows and menus (z-50) still cover
 * it, and it hides while one is open.
 *
 * It waits until the account has loaded, fades in once, and stays put
 * across page switches instead of popping in with each page.
 * CSS: .snow-layer in globals.css. Hidden for reduced motion and calm mode.
 */
export function SnowLayer() {
  const r = useRewards();
  const xmas = useChristmas();
  const flakes = useMemo(() => {
    const make = (n: number, seed: number, min: number, max: number, slow: number, o: [number, number]) =>
      Array.from({ length: n }, (_, i) => {
        const f = (k: number) => (((i + 1) * 9301 * (k + seed)) % 997) / 997;
        return { left: `${f(1) * 100}%`, size: min + f(2) * (max - min), dur: (10 + f(3) * 12) * slow, delay: -f(4) * 24 * slow, drift: `${(f(5) - 0.5) * 120}px`, o: o[0] + f(6) * (o[1] - o[0]) };
      });
    // A far layer of small, slow, faint flakes and a few nearer ones.
    return [...make(30, 3, 1.5, 3, 1.3, [0.35, 0.6]), ...make(10, 11, 3.5, 6, 0.85, [0.55, 0.8])];
  }, []);
  // Decide only once the account has loaded, then keep the answer until it
  // really changes, so a refetch never blinks the snow off and on.
  const ready = !!r.state;
  const want = (r.prefs.snow ?? xmas.on) && xmas.season;
  const [shown, setShown] = useState(false);
  if (ready && shown !== want) setShown(want);
  if (!shown) return null;
  return (
    <div className="snow-layer" aria-hidden>
      {flakes.map((s, i) => (
        <i key={i} style={{ left: s.left, width: s.size, height: s.size, opacity: s.o, animationDuration: `${s.dur}s`, animationDelay: `${s.delay}s`, ["--drift" as string]: s.drift }} />
      ))}
    </div>
  );
}
