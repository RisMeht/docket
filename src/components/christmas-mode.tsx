"use client";

import { useEffect } from "react";
import { useChristmas, XMAS_SCENE_KEY } from "@/lib/use-christmas";

const BULBS = ["#ef4444", "#fbbf24", "#22c55e", "#3b82f6", "#ec4899"];

/**
 * Christmas mode: marks the page (html[data-xmas], which festive CSS keys
 * off) and hangs a string of lights along the top of the window. The bulbs
 * twinkle in CSS; reduced motion keeps them lit and still.
 */
export function ChristmasMode() {
  const { on, scene, loaded, known } = useChristmas();
  useEffect(() => {
    // Hydrating: leave what the init script set until there's an answer.
    if (!known) return;
    const root = document.documentElement;
    if (on) root.setAttribute("data-xmas", "");
    else root.removeAttribute("data-xmas");
    // The background reads this (SceneBackground): Christmas Eve shows
    // without touching the student's own saved background.
    if (scene) root.setAttribute("data-xmas-scene", "");
    else root.removeAttribute("data-xmas-scene");
    // Remembered for the next load (the init script and useChristmas), but
    // only once their real settings are in, never the loading guess.
    if (loaded) {
      try {
        localStorage.setItem("docket-xmas", on ? "1" : "0");
        localStorage.setItem(XMAS_SCENE_KEY, scene ? "1" : "0");
      } catch {}
    }
    return () => root.removeAttribute("data-xmas");
  }, [on, scene, loaded, known]);
  if (!on) return null;
  return (
    <div className="xmas-garland" data-scene={scene || undefined} aria-hidden>
      <svg viewBox="0 0 1000 26" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-[26px] w-full">
        <path d="M0 4 Q 25 18 50 6 T 100 6 T 150 6 T 200 6 T 250 6 T 300 6 T 350 6 T 400 6 T 450 6 T 500 6 T 550 6 T 600 6 T 650 6 T 700 6 T 750 6 T 800 6 T 850 6 T 900 6 T 950 6 T 1000 6" fill="none" stroke="rgba(30,41,59,.55)" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
      </svg>
      {/* Four strings of ten bulbs, each string blinking as one (one
          animation per string, not per bulb: see the note in themes.css). */}
      <div className="xmas-bulbs">
        {Array.from({ length: 4 }, (_, g) => (
          <span key={g} className="xmas-bulb-string" style={{ animationDelay: `${-g * 4.8}s` }}>
            {Array.from({ length: 10 }, (_, j) => {
              const i = j * 4 + g;
              return <i key={i} style={{ left: `${1.25 + i * 2.5}%`, ["--b" as string]: BULBS[i % BULBS.length] }} />;
            })}
          </span>
        ))}
      </div>
    </div>
  );
}
