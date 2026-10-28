"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Check, Bookmark } from "@/components/icons";
import { cn } from "@/lib/utils";
import { DocketMark } from "@/components/logo";

/**
 * A short film, drawn live, of the one-click connection: drag "Connect
 * Docket" to the bookmarks bar, open Canvas, click it, done. It plays on its
 * own and loops, with a caption under it. Everything is placed in
 * percentages and sized in container units, so it scales to any width.
 */
const PHASES = [
  { ms: 900, cursor: [78, 86], step: 0 },
  { ms: 950, cursor: [50, 66], step: 0 },
  { ms: 1150, cursor: [17, 19], step: 0 },
  { ms: 700, cursor: [24, 30], step: 0 },
  { ms: 1500, cursor: [58, 70], step: 1 },
  { ms: 950, cursor: [17, 19], step: 2 },
  { ms: 1400, cursor: [22, 28], step: 2 },
  { ms: 2600, cursor: [74, 82], step: 2 },
] as const;
export const DEMO_CAPTIONS = ["Drag the button to your bookmarks bar", "Open your Canvas", "Click Connect Docket. That's it."];

export function ConnectDemo({ school = "yourschool", className, onStep }: { school?: string; className?: string; onStep?: (step: number) => void }) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => setPhase((p) => (p + 1) % PHASES.length), PHASES[phase].ms);
    return () => clearTimeout(t);
  }, [phase, reduced]);
  const p = reduced ? 7 : phase;
  const step = PHASES[p].step;
  useEffect(() => { onStep?.(step); }, [step, onStep]);
  const onCanvas = p >= 4 && p <= 6;
  const bookmarked = p >= 3;
  const dragging = p === 2;
  const pressed = p === 1 || p === 5;
  const [cx, cy] = PHASES[p].cursor;

  return (
    <figure className={cn("connect-demo", className)} aria-label="How connecting works: drag Connect Docket to your bookmarks bar, open Canvas, then click it.">
      <div className="connect-demo-window" data-phase={p}>
        {/* Browser chrome */}
        <div className="cd-chrome">
          <span className="cd-lights"><i /><i /><i /></span>
          <span className="cd-url">{onCanvas ? `${school}.instructure.com` : "docketplanner.me/onboarding"}</span>
        </div>
        <div className="cd-bookmarks">
          <span className="cd-bm-muted" />
          <span className="cd-bm-muted short" />
          <span className={cn("cd-bm", bookmarked && "is-in", p === 5 && "is-pressed")}><Bookmark className="cd-ico" /> Connect Docket</span>
        </div>
        {/* Page: Docket, then Canvas, then Docket again */}
        <div className="cd-page">
          <div className={cn("cd-docket", onCanvas && "is-away")}>
            {p < 7 ? <>
              <span className="cd-brand"><DocketMark size={22} /> Connect Canvas in three clicks.</span><span className="cd-line w40" />
              <span className={cn("cd-button", dragging && "is-lifted", bookmarked && "is-ghost")}><Bookmark className="cd-ico" /> Connect Docket</span>
            </> : <div className="cd-done">
              <span className="cd-check"><Check /></span>
              <b>Connected</b>
              <span>42 assignments came in</span>
            </div>}
          </div>
          <div className={cn("cd-canvas", onCanvas && "is-here")}>
            <span className="cd-canvas-nav" />
            <div className="cd-canvas-body">
              <span className="cd-line w30 dark" />
              <div className="cd-cards"><i /><i /><i /><i /></div>
            </div>
            <span className={cn("cd-toast", p === 6 && "is-on")}>Connecting Docket…</span>
          </div>
        </div>
        {/* What's being dragged */}
        <span className={cn("cd-drag", dragging && "is-on")} style={{ left: `${cx}%`, top: `${cy}%` }}><Bookmark className="cd-ico" /> Connect Docket</span>
        <span className={cn("cd-cursor", pressed && "is-pressed")} style={{ left: `${cx}%`, top: `${cy}%` }} aria-hidden>
          <svg viewBox="0 0 24 24"><path d="M5 3l14 8-6.5 1.6L9.3 19z" fill="#101114" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
        </span>
      </div>
      <figcaption className="connect-demo-caption">
        <ol>{DEMO_CAPTIONS.map((c, i) => <li key={c} aria-current={i === step ? "step" : undefined}><span>{i < step || p === 7 ? <Check className="size-3" /> : i + 1}</span>{c}</li>)}</ol>
      </figcaption>
    </figure>
  );
}
