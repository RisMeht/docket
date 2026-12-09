"use client";

import type { CSSProperties, ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LivingOrb } from "@/components/agent/living-orb";
import { AskMark } from "@/components/ui/ask-mark";
import { GOALS, STUDY_TIMES, type Goal, type StudyTime } from "@/lib/first-plan";
import { useTyped } from "@/components/onboarding/v2/build-step";

/*
 * The feel layer for onboarding: a soft light with a few drifting specks
 * behind everything, and the Building stage (the Docket AI orb thinking,
 * your answers landing as chips, then the first plan typing in). Only
 * transform and opacity animate; the CSS stops it all for reduced motion
 * and on lite-performance devices.
 */

const SPECKS = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  top: `${(i * 53 + 7) % 100}%`,
  size: 3 + (i % 4),
  dur: `${9 + (i % 5) * 2.3}s`,
  delay: `${-(i * 1.7)}s`,
}));

export function OnboardingLight() {
  return (
    <div className="ob2-light" aria-hidden>
      <span className="ob2-light-a" />
      <span className="ob2-light-b" />
      {SPECKS.map((p, i) => (
        <i key={i} style={{ left: p.left, top: p.top, width: p.size, height: p.size, animationDuration: p.dur, animationDelay: p.delay } as CSSProperties} />
      ))}
    </div>
  );
}

const labelOf = (list: readonly { id: string; label: string }[], id: string | null) => list.find((o) => o.id === id)?.label ?? null;

/** The right side while Docket builds: the orb above the week, thinking
 * until the classes are in and the plan is written. */
export function BuildStage({ thinking, study, goal, preview = null, plan, ready, children }: {
  thinking: boolean;
  /** The answer being pointed at on the left: shown as a faint chip. */
  preview?: string | null;
  study: StudyTime | null | "skip";
  goal: Goal | null | "skip";
  plan: string | null;
  ready: boolean;
  children: ReactNode;
}) {
  const typed = useTyped(plan);
  const chips = [labelOf(STUDY_TIMES, study === "skip" ? null : study), labelOf(GOALS, goal === "skip" ? null : goal)].filter(Boolean) as string[];
  const ghost = preview ? labelOf([...STUDY_TIMES, ...GOALS], preview) : null;
  const ghostShown = ghost && !chips.includes(ghost) ? ghost : null;
  return (
    <div className="ob2-buildstage">
      <div className="ob2-orb-wrap" data-thinking={thinking ? "" : undefined}>
        <span className="ob2-orb-halo" />
        <LivingOrb state={thinking ? "thinking" : "idle"} className="size-14" />
        <span className="ob2-orb-label">{!ready ? "Reading your Canvas" : thinking ? "Writing your first plan" : plan ? "Your plan is ready" : "Sorting your week"}</span>
      </div>
      <div className="relative">{children}</div>
      <AnimatePresence initial={false}>
        {(chips.length > 0 || plan || ghostShown) && (
          <motion.div key="note" className="ob2-card ob2-note" initial={{ opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 320, damping: 30 }}>
            <p className="ob2-note-head"><AskMark className="size-3.5" /> Your first plan</p>
            <div className="ob2-note-chips">
              <AnimatePresence initial={false}>
                {chips.map((c) => (
                  <motion.span key={c} layout initial={{ opacity: 0, scale: 0.7, y: -8 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 500, damping: 26 }}>{c}</motion.span>
                ))}
                {ghostShown && (
                  <motion.span key={`ghost-${ghostShown}`} layout className="is-ghost" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.12 } }} transition={{ type: "spring", stiffness: 520, damping: 30 }}>{ghostShown}</motion.span>
                )}
              </AnimatePresence>
            </div>
            <p className="ob2-note-text">{plan ? <>{typed}{typed.length < plan.length && <span className="ob2-caret" />}</> : <span className="opacity-55">{ghostShown ? `Planning around “${ghostShown.toLowerCase()}”…` : "Tap your answers on the left…"}</span>}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
