"use client";

import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw } from "@/components/icons";
import { cn } from "@/lib/utils";

/*
 * A 20-second "video" of generating a Canvas access token, drawn with
 * HTML/CSS instead of a real video file: crisp at any size, weighs nothing,
 * and always matches the step captions. A fake cursor moves between
 * elements (transform-only, so it stays smooth on phones).
 */

const STEPS = [
  { caption: "In Canvas, click Account, then Settings", ms: 3600 },
  { caption: "Scroll to Approved Integrations and click “+ New Access Token”", ms: 3600 },
  { caption: "Purpose: type “Docket”", ms: 3000 },
  { caption: "Expiration: leave it blank, or pick the latest date allowed. Then Generate Token", ms: 4600 },
  { caption: "Copy the token now. Canvas only shows it once", ms: 3400 },
  { caption: "Come back here and paste it", ms: 3200 },
] as const;

// Cursor targets per step, as % of the stage (x, y).
const CURSOR: [number, number][][] = [
  [[60, 60], [7, 24], [7, 24], [20, 32]],
  [[40, 30], [87, 26], [87, 26]],
  [[50, 50], [56, 45], [56, 45]],
  [[56, 45], [43, 57], [43, 57], [79, 66]],
  [[50, 50], [83, 57], [83, 57]],
  [[50, 50], [50, 53], [50, 53]],
];

/** The things people actually get stuck on, said plainly. */
const NOTES = [
  "No expiration date means the token keeps working until you delete it.",
  "Some schools make you pick a date. Choose the latest one Canvas allows, like the last day of school.",
  "When a token expires, Docket tells you and you make a new one the same way. Nothing is lost.",
  "Lost the token before pasting it? Delete it in Canvas and make a new one.",
];

export function CanvasTokenGuide({ className }: { className?: string }) {
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const points = CURSOR[step].length;
    const per = STEPS[step].ms / points;
    const id = setTimeout(() => {
      if (phase + 1 < points) setPhase(phase + 1);
      else {
        setStep((step + 1) % STEPS.length);
        setPhase(0);
      }
    }, per);
    return () => clearTimeout(id);
  }, [step, phase, playing]);

  const [cx, cy] = CURSOR[step][phase];
  const clicking = phase === CURSOR[step].length - 1 || (step === 0 && phase === 2);
  const go = (i: number) => {
    setStep(i);
    setPhase(0);
  };

  return (
    <div className={cn("overflow-hidden rounded-[14px] border border-border bg-surface shadow-[var(--shadow-sm)]", className)}>
      {/* Fake browser chrome */}
      <div className="flex items-center gap-1.5 border-b border-border bg-overlay-hover px-3 py-2">
        <span className="size-2 rounded-full bg-[#ff5f57]" />
        <span className="size-2 rounded-full bg-[#febc2e]" />
        <span className="size-2 rounded-full bg-[#28c840]" />
        <span className="ml-2 min-w-0 flex-1 truncate rounded-md bg-background px-2 py-0.5 text-[11px] text-foreground-subtle">
          {step === 5 ? "docketplanner.me" : "yourschool.instructure.com/profile/settings"}
        </span>
      </div>

      <div className="relative aspect-[16/10] overflow-hidden bg-white text-[#2d3b45] [container-type:size]" aria-hidden="true">
        {step < 5 ? <CanvasMock step={step} phase={phase} /> : <DocketMock phase={phase} />}

        {/* Where to click in this step: a pulsing ring on the target. */}
        {step < 5 && (
          <span
            key={`ring-${step}`}
            className="guide-target pointer-events-none absolute z-10 size-[9cqw] rounded-full border-[3px] border-[#1b76d0]"
            style={{
              left: `${CURSOR[step][CURSOR[step].length - 1][0]}cqw`,
              top: `${CURSOR[step][CURSOR[step].length - 1][1]}cqh`,
              translate: "-50% -50%",
            }}
          />
        )}
        <span className="absolute left-2 top-2 z-30 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white">
          Step {step + 1} of {STEPS.length}
        </span>

        {/* Cursor */}
        <div
          className="pointer-events-none absolute left-0 top-0 z-20"
          style={{
            transform: `translate(${cx}cqw, ${cy}cqh)`,
            left: 0,
            top: 0,
            transition: "transform 700ms cubic-bezier(0.45, 0, 0.2, 1)",
          }}
        >
          <svg width="16" height="20" viewBox="0 0 16 20" className="drop-shadow-[0_2px_2px_rgba(0,0,0,0.35)]">
            <path d="M1 1 L1 16 L5 12 L8 19 L11 17.6 L8 11 L14 11 Z" fill="#111" stroke="#fff" strokeWidth="1.3" strokeLinejoin="round" />
          </svg>
          {clicking && <span key={`${step}-${phase}`} className="guide-click absolute -left-2 -top-2 size-5 rounded-full border-2 border-[#1b76d0]" />}
        </div>
      </div>

      {/* Caption + controls */}
      <div className="flex items-center gap-2.5 border-t border-border px-3 py-2.5">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-[13px] font-semibold text-accent-foreground">
          {step + 1}
        </span>
        <p key={step} className="guide-caption min-w-0 flex-1 text-[15px] font-semibold leading-snug text-foreground">
          {STEPS[step].caption}
        </p>
        <button
          type="button"
          onClick={() => (step === STEPS.length - 1 && !playing ? go(0) : setPlaying(!playing))}
          aria-label={playing ? "Pause" : "Play"}
          className="flex size-7 shrink-0 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover"
        >
          {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </button>
        <button type="button" onClick={() => go(0)} aria-label="Restart" className="flex size-7 shrink-0 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover">
          <RotateCcw className="size-3.5" />
        </button>
      </div>
      <ol className="flex flex-col gap-1 border-t border-border px-3 py-2.5">
        {STEPS.map((st, i) => (
          <li key={i}>
            <button
              type="button"
              onClick={() => go(i)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-left text-[13px] transition-colors",
                i === step ? "bg-accent-soft font-semibold text-foreground" : i < step ? "text-foreground-muted" : "text-foreground-subtle hover:text-foreground-muted"
              )}
            >
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                  i < step ? "bg-success text-white" : i === step ? "bg-accent text-accent-foreground" : "bg-overlay-hover text-foreground-muted"
                )}
              >
                {i < step ? "✓" : i + 1}
              </span>
              {st.caption}
            </button>
          </li>
        ))}
      </ol>
      <div className="mx-3 mb-2.5 rounded-[10px] bg-overlay-hover px-3 py-2.5">
        <p className="mb-1 text-[12px] font-semibold text-foreground">Good to know</p>
        <ul className="flex flex-col gap-1 text-[12px] leading-snug text-foreground-muted">
          {NOTES.map((n) => (
            <li key={n} className="flex gap-2">
              <span className="mt-[0.5em] size-1 shrink-0 rounded-full bg-foreground-subtle" />
              {n}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex gap-1 px-3 pb-2.5">
        {STEPS.map((_, i) => (
          <button key={i} type="button" onClick={() => go(i)} aria-label={`Step ${i + 1}`} className="h-1 flex-1 overflow-hidden rounded-full bg-overlay-hover-strong">
            <span
              key={`${i}-${step}-${playing}`}
              className={cn("block h-full rounded-full bg-accent", i < step ? "w-full" : i > step ? "w-0" : playing ? "guide-progress" : "w-1/2")}
              style={i === step && playing ? { animationDuration: `${STEPS[i].ms}ms` } : undefined}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

function CanvasMock({ step, phase }: { step: number; phase: number }) {
  const accountOpen = step === 0 && phase >= 2;
  const onSettings = step > 0 || (step === 0 && phase >= 3);
  const scrolled = step >= 1 && (step > 1 || phase >= 1);
  const modal = step === 2 || step === 3;
  const typed = step === 3 || (step === 2 && phase >= 1);
  const pickingDate = step === 3 && phase >= 1 && phase < 3;
  const generating = step === 3 && phase >= 3;
  const tokenShown = step === 4;
  const copied = step === 4 && phase >= 2;

  return (
    <div className="absolute inset-0 flex text-[1.6cqw]" style={{ containerType: "size" }}>
      {/* Canvas global nav */}
      <div className="relative z-20 flex w-[13%] shrink-0 flex-col items-center gap-[3cqh] bg-[#394b58] pt-[4cqh] text-white">
        <div className="size-[6cqw] rounded-full bg-[#e66000]" />
        {["Account", "Dashboard", "Courses", "Calendar"].map((l, i) => (
          <div key={l} className={cn("flex flex-col items-center gap-[0.8cqh] rounded px-[1cqw] py-[0.6cqh]", i === 0 && step === 0 && phase >= 1 && "bg-white/15")}>
            <div className="size-[3.4cqw] rounded-full border-2 border-white/80" />
            <span className="text-[1.3cqw]">{l}</span>
          </div>
        ))}
      </div>

      {/* Account tray */}
      <div
        className="absolute left-[13%] top-0 z-10 h-full w-[30%] border-r border-[#c7cdd1] bg-white p-[3cqw] shadow-lg transition-[transform,opacity] duration-500"
        style={{ transform: accountOpen && !onSettings ? "translateX(0)" : "translateX(-110%)", opacity: accountOpen && !onSettings ? 1 : 0 }}
      >
        <div className="mb-[3cqh] size-[8cqw] rounded-full bg-[#c7cdd1]" />
        {["Profile", "Settings", "Notifications", "Files"].map((l) => (
          <p key={l} className={cn("py-[1.2cqh] text-[1.9cqw] text-[#0374b5]", l === "Settings" && "font-semibold underline")}>
            {l}
          </p>
        ))}
      </div>

      {/* Page */}
      <div className="relative flex-1 overflow-hidden">
        <div className="transition-transform duration-700 ease-in-out" style={{ transform: scrolled ? "translateY(-45%)" : "translateY(0)" }}>
          <div className="p-[3cqw]">
            <p className="mb-[2cqh] text-[2.6cqw] font-semibold">{onSettings ? "Settings" : "Dashboard"}</p>
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="mb-[1.6cqh] flex gap-[2cqw]">
                <div className="h-[2.2cqh] w-[22%] rounded bg-[#e8eaec]" />
                <div className="h-[2.2cqh] flex-1 rounded bg-[#f2f3f4]" />
              </div>
            ))}
            {onSettings && (
              <>
                <p className="mb-[1.5cqh] mt-[4cqh] text-[2.2cqw] font-semibold">Approved Integrations</p>
                <div className="mb-[2cqh] h-[8cqh] rounded border border-[#e8eaec] bg-[#fafbfc]" />
                <div className="flex justify-end">
                  <span className={cn("rounded bg-[#0374b5] px-[1.6cqw] py-[1cqh] text-[1.7cqw] font-semibold text-white transition-transform", step === 1 && phase >= 1 && "scale-95")}>
                    + New Access Token
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {(modal || tokenShown) && (
          <div className="guide-pop absolute inset-0 z-10 flex items-center justify-center bg-black/35">
            <div className="w-[78%] rounded-md bg-white p-[3cqw] shadow-2xl">
              <p className="mb-[2cqh] text-[2.2cqw] font-semibold">{tokenShown ? "Access Token Details" : "New Access Token"}</p>
              {modal ? (
                <>
                  <p className="mb-[0.8cqh] text-[1.5cqw] text-[#6b7780]">Purpose *</p>
                  <div className={cn("mb-[2.4cqh] h-[6cqh] rounded border-2 px-[1.2cqw] text-[1.9cqw] leading-[5.4cqh]", step === 2 ? "border-[#0374b5]" : "border-[#c7cdd1]")}>
                    <span className={typed ? (step === 2 ? "guide-type" : "") : "opacity-0"}>Docket</span>
                  </div>
                  <div className="mb-[3cqh] flex gap-[1.5cqw]">
                    <div className="flex-[3]">
                      <p className="mb-[0.8cqh] text-[1.5cqw] text-[#6b7780]">Expiration date</p>
                      <div className={cn("h-[6cqh] rounded border-2 px-[1.2cqw] text-[1.7cqw] leading-[5.4cqh] text-[#8b969e]", pickingDate ? "border-[#0374b5]" : "border-[#c7cdd1]")}>
                        {pickingDate ? "Blank = never expires" : "Optional"}
                      </div>
                    </div>
                    <div className="flex-[2]">
                      <p className="mb-[0.8cqh] text-[1.5cqw] text-[#6b7780]">Expiration time</p>
                      <div className="h-[6cqh] rounded border-2 border-[#c7cdd1]" />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <span className={cn("rounded bg-[#0374b5] px-[1.6cqw] py-[1cqh] text-[1.7cqw] font-semibold text-white transition-transform", generating && "scale-95")}>
                      Generate Token
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <p className="mb-[1.6cqh] rounded bg-[#fff6e5] px-[1.2cqw] py-[1cqh] text-[1.5cqw] text-[#8a5300]">Copy this now. You won&apos;t be able to see it again.</p>
                  <p className="mb-[0.8cqh] text-[1.5cqw] text-[#6b7780]">Token</p>
                  <div className="flex items-center gap-[1cqw] rounded bg-[#f2f3f4] px-[1.2cqw] py-[1.2cqh]">
                    <span className="min-w-0 flex-1 truncate font-mono text-[1.6cqw]">7~Gx4Yq29aLpK3mZrT8vBnW1cD6fH0jE5uS</span>
                    <span className={cn("rounded px-[1cqw] py-[0.5cqh] text-[1.4cqw] font-semibold", copied ? "bg-[#0b874b] text-white" : "bg-[#0374b5] text-white")}>
                      {copied ? "Copied!" : "Copy"}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DocketMock({ phase }: { phase: number }) {
  const pasted = phase >= 2;
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[#f7f7f5] text-[1.6cqw]" style={{ containerType: "size" }}>
      <div className="w-[70%] rounded-[1.6cqw] bg-white p-[3.5cqw] shadow-xl">
        <p className="text-[2.6cqw] font-semibold text-[#1f1e1b]">Continue with Canvas</p>
        <p className="mb-[1cqh] mt-[3cqh] text-[1.6cqw] font-semibold text-[#6b6a67]">Paste your token</p>
        <div className={cn("flex h-[7cqh] items-center rounded-[1cqw] border-2 px-[1.4cqw] text-[1.9cqw] transition-colors", pasted ? "border-[#16a34a]" : "border-[#1b76d0]")}>
          {pasted ? <span className="guide-type tracking-widest text-[#1f1e1b]">••••••••••••••••••</span> : <span className="text-[#9b9a97]">Paste token…</span>}
        </div>
        <div className={cn("mt-[3cqh] rounded-[1cqw] py-[1.4cqh] text-center text-[1.8cqw] font-semibold text-white transition-colors", pasted ? "bg-[#16a34a]" : "bg-[#1b76d0]")}>
          {pasted ? "✓ Connected" : "Connect"}
        </div>
      </div>
    </div>
  );
}
