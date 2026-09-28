"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const EVENT = "docket:celebrate";

export function celebrate(title: string, subtitle?: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { title, subtitle } }));
}

const COLORS = ["#22c55e", "#3b82f6", "#f59e0b", "#ec4899", "#a855f7", "#06b6d4"];
const PIECES = Array.from({ length: 28 }, (_, i) => {
  const angle = (i / 28) * Math.PI * 2 + (i % 2) * 0.12;
  const dist = 120 + ((i * 37) % 90);
  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist - 40,
    r: ((i * 83) % 540) - 270,
    color: COLORS[i % COLORS.length],
    w: i % 3 === 0 ? 6 : 10,
    h: i % 3 === 0 ? 6 : 4,
    round: i % 3 === 0,
    delay: (i % 5) * 25,
  };
});

type Burst = { id: number; title: string; subtitle?: string };

/** Mounted once in the app shell, so the animation survives the dialog or
 * list row that triggered it unmounting mid-play. Transform/opacity only. */
export function CelebrationLayer() {
  const [burst, setBurst] = useState<Burst | null>(null);

  useEffect(() => {
    function onCelebrate(e: Event) {
      const { title, subtitle } = (e as CustomEvent).detail;
      const id = Date.now();
      setBurst({ id, title, subtitle });
      setTimeout(() => setBurst((b) => (b?.id === id ? null : b)), 2200);
    }
    window.addEventListener(EVENT, onCelebrate);
    return () => window.removeEventListener(EVENT, onCelebrate);
  }, []);

  if (!burst) return null;

  return createPortal(
    <div key={burst.id} className="cel-root pointer-events-none fixed inset-0 z-[200] flex items-center justify-center" aria-live="polite">
      <div className="cel-veil absolute inset-0" />
      <div className="relative flex flex-col items-center">
        <div className="relative size-28">
          <span className="cel-ring absolute inset-0 rounded-full" style={{ animationDelay: "120ms" }} />
          <span className="cel-ring absolute inset-0 rounded-full" style={{ animationDelay: "320ms" }} />
          <span className="cel-glow absolute -inset-8 rounded-full" />
          {PIECES.map((p, i) => (
            <span
              key={i}
              className="cel-piece absolute left-1/2 top-1/2"
              style={
                {
                  width: p.w,
                  height: p.h,
                  marginLeft: -p.w / 2,
                  marginTop: -p.h / 2,
                  background: p.color,
                  borderRadius: p.round ? 999 : 2,
                  animationDelay: `${180 + p.delay}ms`,
                  "--x": `${p.x}px`,
                  "--y": `${p.y}px`,
                  "--r": `${p.r}deg`,
                } as React.CSSProperties
              }
            />
          ))}
          <svg viewBox="0 0 112 112" className="cel-disc absolute inset-0 size-full drop-shadow-[0_12px_30px_rgba(34,197,94,0.45)]">
            <defs>
              <linearGradient id="cel-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#4ade80" />
                <stop offset="100%" stopColor="#15803d" />
              </linearGradient>
            </defs>
            <circle cx="56" cy="56" r="54" fill="url(#cel-grad)" />
            <circle cx="56" cy="56" r="54" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
            <path
              className="cel-check"
              d="M34 58 L49 73 L79 41"
              fill="none"
              stroke="#fff"
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <p className="cel-text mt-6 rounded-full bg-black/70 px-5 py-2 text-[17px] font-semibold text-white shadow-lg">
          {burst.title}
        </p>
        {burst.subtitle && (
          <p className="cel-text mt-2 max-w-[80vw] truncate rounded-full bg-black/55 px-3.5 py-1 text-[13px] font-medium text-white" style={{ animationDelay: "560ms" }}>
            {burst.subtitle}
          </p>
        )}
      </div>
    </div>,
    document.body
  );
}
