"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * A tiny looping film of exactly where to click in Canvas: open Calendar,
 * click "Calendar Feed" at the bottom right, copy the link, paste it into
 * Docket. Drawn with plain elements in container units, so it's sharp at
 * any size and costs nothing to load. Only transform and opacity move.
 */
const PHASES = [
  { ms: 1100, cursor: [60, 70], caption: 0 },
  { ms: 1300, cursor: [3.6, 46], caption: 0, click: true },
  { ms: 1500, cursor: [80, 84], caption: 1, click: true },
  { ms: 1500, cursor: [70, 70], caption: 2, click: true },
  { ms: 1300, cursor: [72, 72], caption: 2 },
  { ms: 2400, cursor: [60, 62], caption: 3 },
] as const;
const CAPTIONS = ["Open Calendar in Canvas", "Click Calendar Feed, bottom right", "Copy the link", "Paste it here. Done."];
const EVENTS = [[1, "#e78276"], [2, "#3f8fd8"], [4, "#2fa38f"], [8, "#c084fc"], [9, "#3f8fd8"], [11, "#f59e0b"], [15, "#e78276"], [16, "#2fa38f"], [18, "#3f8fd8"], [19, "#c084fc"]] as const;

export function FeedDemo({ host, className, compact }: { host: string; className?: string; compact?: boolean }) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setTimeout(() => setPhase((p) => (p + 1) % PHASES.length), PHASES[phase].ms);
    return () => clearTimeout(t);
  }, [phase, reduce]);
  // With reduced motion: hold the frame that shows the link to copy.
  const p = reduce ? 3 : phase;
  const step = PHASES[p];
  const feed = `https://${host}/feeds/calendars/user_8f2Kq…ics`;
  return (
    <figure className={cn("m-0", className)} aria-label="Where to find your Calendar Feed in Canvas: open Calendar, click Calendar Feed at the bottom right, copy the link, then paste it into Docket.">
      <div className="ob2-demo" data-phase={p} aria-hidden>
        <div className="ob2-demo-bar"><i /><i /><i /><span className="ob2-demo-url">{host}/calendar</span></div>
        <div className="ob2-demo-nav">
          <span>Account</span><span>Dashboard</span><span>Courses</span><span data-on={p >= 1 ? "" : undefined}>Calendar</span><span>Inbox</span>
        </div>
        <div className="ob2-demo-main">
          <h5>December</h5>
          <div className="ob2-demo-grid">
            {Array.from({ length: 21 }, (_, i) => {
              const ev = EVENTS.filter(([d]) => d === i);
              return <div key={i}>{ev.map(([, c], j) => <em key={j} style={{ background: c, opacity: 0.75 }} />)}</div>;
            })}
          </div>
        </div>
        <div className="ob2-demo-side">
          <span className="ob2-ghost" style={{ width: "80%" }} /><span className="ob2-ghost" style={{ width: "60%" }} /><span className="ob2-ghost" style={{ width: "70%" }} /><span className="ob2-ghost" style={{ width: "50%" }} />
          <span className="ob2-demo-feed">Calendar Feed</span>
        </div>
        <div className="ob2-demo-pop">
          <p>Calendar Feed</p>
          <code>{feed}</code>
        </div>
        <span className="ob2-demo-copied">✓ Copied</span>
        <div className="ob2-demo-docket">
          <div className="ob2-demo-paste">
            <p>Paste your Calendar Feed link</p>
            <div><b>✓</b><span className="min-w-0 truncate">{feed}</span></div>
          </div>
        </div>
        <span className="ob2-cursor" style={{ "--x": step.cursor[0], "--y": step.cursor[1] } as React.CSSProperties}>
          {"click" in step && step.click && <i key={p} className="ob2-ripple" />}
          <svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 1.6L10 19z" fill="#0b1220" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
        </span>
      </div>
      {!compact && (
        <figcaption className="ob2-caption" aria-live="off">
          <span className="ob2-caption-dots">{CAPTIONS.map((c, i) => <i key={c} data-on={i === step.caption ? "" : undefined} />)}</span>
          <span>{CAPTIONS[step.caption]}</span>
        </figcaption>
      )}
    </figure>
  );
}
