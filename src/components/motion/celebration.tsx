"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const EVENT = "docket:celebrate";

export function celebrate(title: string, subtitle?: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { title, subtitle } }));
}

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
    <div key={burst.id} className="cel-root pointer-events-none fixed inset-0 z-[200] flex items-center justify-center" role="status" aria-label={burst.title}>
      <div className="cel-veil absolute inset-0" />
      <svg viewBox="0 0 112 112" className="cel-disc relative size-24">
        <circle cx="56" cy="56" r="54" fill="#22c55e" />
        <path className="cel-check" d="M35 58 L50 72 L78 42" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>,
    document.body
  );
}
