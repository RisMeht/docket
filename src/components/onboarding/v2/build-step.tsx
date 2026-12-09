"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check } from "@/components/icons";
import { AskMark } from "@/components/ui/ask-mark";
import { GOALS, STUDY_TIMES, type Goal, type StudyTime } from "@/lib/first-plan";

/** A number that counts up to its value (text only, nothing reflows). */
export function useCountUp(target: number, ms = 900): number {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (reduce) { from.current = target; return; }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const eased = 1 - Math.pow(1 - k, 3);
      const v = Math.round(a + (target - a) * eased);
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, reduce]);
  return reduce ? target : shown;
}

/** Text that types itself out, like it's being written. */
export function useTyped(text: string | null, cps = 42): string {
  const reduce = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!text || reduce) return;
    let i = 0;
    // Long plans type faster, so none takes more than about 3 seconds.
    const step = Math.max(1, Math.ceil(text.length / (cps * 3)));
    const timer = setInterval(() => {
      // A few characters a tick, a little faster after a space.
      i = Math.min(text.length, i + step + (text[i] === " " ? 1 : 0));
      setN(i);
      if (i >= text.length) clearInterval(timer);
    }, 1000 / cps);
    return () => { clearInterval(timer); setN(0); };
  }, [text, cps, reduce]);
  if (!text) return "";
  return reduce ? text : text.slice(0, n);
}

export type BuildPhase = "reading" | "assembling" | "ready";

export function BuildPanel({ phase, classes, assignments, study, goal, onStudy, onGoal, plan, planBusy, onContinue }: {
  phase: BuildPhase;
  classes: number;
  assignments: number;
  study: StudyTime | null | "skip";
  goal: Goal | null | "skip";
  onStudy: (v: StudyTime | "skip") => void;
  onGoal: (v: Goal | "skip") => void;
  plan: string | null;
  planBusy: boolean;
  onContinue: () => void;
}) {
  const c = useCountUp(classes);
  const a = useCountUp(assignments, 1200);
  const typed = useTyped(plan);
  const typing = !!plan && typed.length < plan.length;
  const asking = study === null ? "study" : goal === null ? "goal" : null;
  // A tapped answer lights up for a beat before the next question.
  const [chosen, setChosen] = useState<string | null>(null);
  const answer = (id: string) => {
    if (chosen) return;
    setChosen(id);
    setTimeout(() => {
      setChosen(null);
      if (asking === "study") onStudy(id as StudyTime | "skip");
      else onGoal(id as Goal | "skip");
    }, id === "skip" ? 0 : 260);
  };

  return (
    <div className="flex min-h-0 flex-col gap-[clamp(14px,2.6vh,22px)]">
      <div className="ob2-rise">
        <p className="ob2-count" aria-live="polite">
          {phase === "reading" && !classes ? <span className="ob2-status text-[15px]"><span className="ob2-spin" /> Reading your Canvas…</span>
            : phase === "ready" && !classes && !assignments ? <>Nothing due yet</>
            : <>{c.toLocaleString()} class{c === 1 ? "" : "es"} <span className="text-foreground-subtle">·</span> {a.toLocaleString()} assignment{a === 1 ? "" : "s"}</>}
        </p>
        <p className="mt-1 text-[13px] text-foreground-muted">{phase === "ready" ? (!classes && !assignments ? "Docket checks Canvas again on its own." : "All in. Your week is sorted by due date.") : "Sorting everything by due date…"}</p>
      </div>

      {asking && (
        <fieldset key={asking} className="ob2-step min-w-0">
          <legend className="mb-2.5 text-[15px] font-semibold text-foreground">{asking === "study" ? (phase === "ready" ? "Quick question: when do you like to study?" : "While that loads: when do you like to study?") : "What's your goal this semester?"}</legend>
          <div className="ob2-chips">
            {(asking === "study" ? STUDY_TIMES : GOALS).map((o) => (
              <button key={o.id} type="button" aria-pressed={chosen === o.id} className="ob2-chip" onClick={() => answer(o.id)}>{o.label}</button>
            ))}
          </div>
          <button type="button" className="ob2-link mt-1.5 -ml-2" onClick={() => answer("skip")}>Skip</button>
        </fieldset>
      )}

      {!asking && (
        <div className="ob2-plan ob2-rise" aria-live="polite">
          <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-accent"><AskMark className="size-3.5" /> Your first plan</p>
          <p>
            {plan ? <>{typed}{typing && <span className="ob2-caret" />}</>
              : <span className="ob2-status"><span className="ob2-spin" /> {phase === "ready" || planBusy ? "Writing your first plan…" : phase === "assembling" ? "Bringing in your assignments…" : "Waiting for your classes…"}</span>}
          </p>
        </div>
      )}

      {!asking && (
        <motion.button layoutId="ob2-cta" layout="position" transition={{ type: "spring", stiffness: 380, damping: 36, mass: 0.9 }} type="button" onClick={onContinue} disabled={!plan || typing} className="glass-tint ob2-cta">
          {plan && !typing ? <>See my planner <ArrowRight className="size-4" /></> : <><Check className="size-4" /> Almost there</>}
        </motion.button>
      )}
    </div>
  );
}
