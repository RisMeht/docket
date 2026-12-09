"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/*
 * Two tiny looping films in the style of FeedDemo: the one-click connect
 * (Canvas opens, the Docket card asks, Allow, done) and the manual access
 * key (Settings, + New Access Token, Generate, paste). Plain elements in
 * container units; only transform and opacity move.
 */

type Phase = { ms: number; cursor: readonly [number, number]; caption: number; click?: boolean };

function usePhases(phases: readonly Phase[], hold: number) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setTimeout(() => setPhase((p) => (p + 1) % phases.length), phases[phase].ms);
    return () => clearTimeout(t);
  }, [phase, reduce, phases]);
  return reduce ? hold : phase;
}

function Cursor({ phase, step }: { phase: number; step: Phase }) {
  return (
    <span className="ob2-cursor" style={{ "--x": step.cursor[0], "--y": step.cursor[1] } as CSSProperties}>
      {step.click && <i key={phase} className="ob2-ripple" />}
      <svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 1.6L10 19z" fill="#0b1220" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
    </span>
  );
}

function Caption({ captions, on }: { captions: readonly string[]; on: number }) {
  return (
    <figcaption className="ob2-caption" aria-live="off">
      <span className="ob2-caption-dots">{captions.map((c, i) => <i key={c} data-on={i === on ? "" : undefined} />)}</span>
      <span>{captions[on]}</span>
    </figcaption>
  );
}

const Mark = () => (
  <svg viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="9" fill="#1b76d0" /><path d="M9.5 16.6L13.8 20.8L22.5 11.4" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
);

const COURSES = ["#e78276", "#3f8fd8", "#2fa38f", "#c084fc", "#f59e0b", "#0ea5e9"];

const CONSENT: readonly Phase[] = [
  { ms: 1300, cursor: [50, 62], caption: 0 },
  { ms: 1300, cursor: [74, 50], caption: 1 },
  { ms: 1100, cursor: [72.5, 61], caption: 1, click: true },
  { ms: 1300, cursor: [66, 72], caption: 2 },
  { ms: 2400, cursor: [60, 78], caption: 3 },
];
const CONSENT_CAPTIONS = ["Docket opens your Canvas", "Choose Allow on the Docket card", "Docket connects and closes the tab", "Missing, done and grades: all in"];

export function ConsentDemo({ host, className, compact }: { host: string; className?: string; compact?: boolean }) {
  const p = usePhases(CONSENT, 1);
  const step = CONSENT[p];
  return (
    <figure className={cn("m-0", className)} aria-label="How one-click connect works: Docket opens your Canvas, a small Docket card asks to connect, you choose Allow, and the tab closes with everything brought in.">
      <div className="ob2-demo ob2-cd" data-phase={p} aria-hidden>
        <div className="ob2-demo-bar"><i /><i /><i /><span className="ob2-demo-url">{host}</span></div>
        <div className="ob2-demo-nav"><span>Account</span><span data-on="">Dashboard</span><span>Courses</span><span>Calendar</span><span>Inbox</span></div>
        <div className="ob2-cd-main">
          <h5>Dashboard</h5>
          <div className="ob2-cd-grid">{COURSES.map((c) => <div key={c}><em style={{ background: c }} /><span className="ob2-ghost" style={{ width: "70%" }} /><span className="ob2-ghost" style={{ width: "45%" }} /></div>)}</div>
        </div>
        <div className="ob2-cd-card">
          <p className="ob2-cd-brand"><Mark /> Docket</p>
          <b>{p >= 3 ? "Connected" : "Connect Docket to your Canvas?"}</b>
          <span className="ob2-ghost" style={{ width: "92%" }} /><span className="ob2-ghost" style={{ width: "74%" }} />
          <div className="ob2-cd-btns"><span className="ob2-cd-allow">Allow</span><span className="ob2-cd-no">Not now</span></div>
        </div>
        <div className="ob2-cd-back">
          <p><Mark /> Back in Docket</p>
          <div>{["6 classes", "42 assignments", "2 missing", "Grades"].map((t) => <span key={t}>{t}</span>)}</div>
        </div>
        <Cursor phase={p} step={step} />
      </div>
      {!compact && <Caption captions={CONSENT_CAPTIONS} on={step.caption} />}
    </figure>
  );
}

const TOKEN: readonly Phase[] = [
  { ms: 1200, cursor: [50, 60], caption: 0 },
  { ms: 1300, cursor: [76, 58], caption: 1, click: true },
  { ms: 1500, cursor: [60, 66], caption: 2, click: true },
  { ms: 1500, cursor: [52, 52], caption: 3, click: true },
  { ms: 2400, cursor: [56, 84], caption: 3 },
];
const TOKEN_CAPTIONS = ["Open Settings in Canvas", "Click + New Access Token", "Purpose: Docket, then Generate", "Copy it and paste it into Docket"];

export function TokenDemo({ host, className, compact }: { host: string; className?: string; compact?: boolean }) {
  const p = usePhases(TOKEN, 3);
  const step = TOKEN[p];
  return (
    <figure className={cn("m-0", className)} aria-label="Where to make a Canvas access key: open Settings in Canvas, click New Access Token, type Docket as the purpose, Generate, then copy the key and paste it into Docket.">
      <div className="ob2-demo ob2-td" data-phase={p} aria-hidden>
        <div className="ob2-demo-bar"><i /><i /><i /><span className="ob2-demo-url">{host}/profile/settings</span></div>
        <div className="ob2-demo-nav"><span data-on="">Account</span><span>Dashboard</span><span>Courses</span><span>Calendar</span><span>Inbox</span></div>
        <div className="ob2-cd-main">
          <h5>Settings</h5>
          <span className="ob2-ghost" style={{ width: "40%" }} /><span className="ob2-ghost" style={{ width: "55%" }} />
          <div className="ob2-td-section">
            <div><b>Approved Integrations</b><span className="ob2-td-new">+ New Access Token</span></div>
            <span className="ob2-ghost" style={{ width: "100%" }} /><span className="ob2-ghost" style={{ width: "100%" }} />
          </div>
        </div>
        <div className="ob2-td-modal">
          <p>New Access Token</p>
          <label>Purpose<span>Docket</span></label>
          <span className="ob2-td-gen">Generate Token</span>
        </div>
        <div className="ob2-td-token">
          <p>Token</p>
          <code>12345~Kx8fQ2mZ…pL4w</code>
        </div>
        <div className="ob2-demo-docket"><div className="ob2-demo-paste"><p>Paste your access key</p><div><b>✓</b><span className="min-w-0 truncate">12345~Kx8fQ2mZ…pL4w</span></div></div></div>
        <Cursor phase={p} step={step} />
      </div>
      {!compact && <Caption captions={TOKEN_CAPTIONS} on={step.caption} />}
    </figure>
  );
}

const BOOKMARK: readonly Phase[] = [
  { ms: 1300, cursor: [44, 58], caption: 0 },
  { ms: 1400, cursor: [8, 13], caption: 0 },
  { ms: 1300, cursor: [50, 60], caption: 1 },
  { ms: 1200, cursor: [8, 13], caption: 2, click: true },
  { ms: 1400, cursor: [70, 60], caption: 2, click: true },
  { ms: 2200, cursor: [60, 80], caption: 3 },
];
const BOOKMARK_CAPTIONS = ["Drag Connect Docket to your bookmarks bar", "Open your Canvas", "Click the bookmark, then Allow", "Back in Docket with everything"];

/** The bookmark way: drag the button up to the bookmarks bar, open Canvas,
 * click it there, Allow. */
export function BookmarkDemo({ host, className, compact }: { host: string; className?: string; compact?: boolean }) {
  const p = usePhases(BOOKMARK, 2);
  const step = BOOKMARK[p];
  return (
    <figure className={cn("m-0", className)} aria-label="How the bookmark works: drag the Connect Docket button up to your bookmarks bar, open your Canvas, click the bookmark there and choose Allow.">
      <div className="ob2-demo ob2-bd" data-phase={p} aria-hidden>
        <div className="ob2-demo-bar"><i /><i /><i /><span className="ob2-demo-url">{p >= 2 ? host : "docketplanner.me"}</span></div>
        <div className="ob2-bd-bar"><span className="ob2-bd-slot" /><span className="ob2-ghost" style={{ width: "9cqw" }} /><span className="ob2-ghost" style={{ width: "7cqw" }} /></div>
        <div className="ob2-bd-docket"><b>Connect your Canvas</b><span className="ob2-ghost" style={{ width: "40%" }} /><span className="ob2-ghost" style={{ width: "30%" }} /></div>
        <div className="ob2-bd-canvas">
          <div className="ob2-bd-nav" />
          <div className="ob2-cd-grid ob2-bd-grid">{COURSES.slice(0, 4).map((c) => <div key={c}><em style={{ background: c }} /><span className="ob2-ghost" style={{ width: "70%" }} /></div>)}</div>
        </div>
        <span className="ob2-bd-chip">☑️ Connect Docket</span>
        <div className="ob2-bd-card"><p className="ob2-cd-brand"><Mark /> Docket</p><b>{p >= 5 ? "Connected" : "Connect Docket to your Canvas?"}</b><div className="ob2-cd-btns"><span className="ob2-cd-allow">Allow</span><span className="ob2-cd-no">Not now</span></div></div>
        <Cursor phase={p} step={step} />
      </div>
      {!compact && <Caption captions={BOOKMARK_CAPTIONS} on={step.caption} />}
    </figure>
  );
}
