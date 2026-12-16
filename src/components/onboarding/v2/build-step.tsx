"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, Flag, Heart, Moon, Star, Sun, Sunrise, Sunset, TrendingUp, type LucideIcon } from "@/components/icons";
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

/** Icon and a short line under each answer card. Labels live in first-plan.ts. */
const CHOICE_LOOK: Record<string, { icon: LucideIcon; hint: string; tint: string }> = {
  afternoon: { icon: Sunset, hint: "Right after the bell", tint: "#f59e0b" },
  evening: { icon: Moon, hint: "After dinner", tint: "#6366f1" },
  late: { icon: Star, hint: "When it's quiet", tint: "#8b5cf6" },
  morning: { icon: Sunrise, hint: "Before school", tint: "#f97316" },
  "on-time": { icon: Flag, hint: "Every due date, on time", tint: "#1b76d0" },
  grades: { icon: TrendingUp, hint: "Raise a few scores", tint: "#16a34a" },
  calm: { icon: Heart, hint: "A calmer week", tint: "#e11d48" },
  ahead: { icon: Sun, hint: "Finish early", tint: "#eab308" },
};

export type BuildPhase = "reading" | "assembling" | "ready";

export function BuildPanel({ phase, classes, assignments, importing, study, goal, onStudy, onGoal, onPreview, plan, planBusy, onContinue }: {
  phase: BuildPhase;
  classes: number;
  assignments: number;
  /** "Importing your classes: 4 of 7" while the first import runs. */
  importing?: string | null;
  study: StudyTime | null | "skip";
  goal: Goal | null | "skip";
  onStudy: (v: StudyTime | "skip") => void;
  onGoal: (v: Goal | "skip") => void;
  /** The answer being pointed at or picked, so the preview can react. */
  onPreview?: (id: string | null) => void;
  plan: string | null;
  planBusy: boolean;
  onContinue: () => void;
}) {
  const reduce = useReducedMotion();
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
    onPreview?.(id === "skip" ? null : id);
    setTimeout(() => {
      setChosen(null);
      onPreview?.(null);
      if (asking === "study") onStudy(id as StudyTime | "skip");
      else onGoal(id as Goal | "skip");
    }, id === "skip" ? 0 : 420);
  };

  return (
    <div className="flex min-h-0 flex-col gap-[clamp(14px,2.6vh,22px)]">
      <div className="ob2-rise">
        <p className="ob2-count" aria-live="polite">
          {phase === "reading" && !classes ? <span className="ob2-status text-[15px]"><span className="ob2-spin" /> Reading your Canvas…</span>
            : phase === "ready" && !classes && !assignments ? <>Nothing due yet</>
            : <>{c.toLocaleString()} class{c === 1 ? "" : "es"} <span className="text-foreground-subtle">·</span> {a.toLocaleString()} assignment{a === 1 ? "" : "s"}</>}
        </p>
        <p className="mt-1 text-[13px] text-foreground-muted">{importing ? importing : phase === "ready" ? (!classes && !assignments ? "Docket checks Canvas again on its own." : "All in. Your week is sorted by due date.") : "Sorting everything by due date…"}</p>
      </div>

      {asking && (
        <fieldset key={asking} className="ob2-step ob2-ask min-w-0">
          <legend className="ob2-ask-title">
            {asking === "study" ? <>When do you like to <em>study</em>?</> : <>What&apos;s your <em>goal</em> this semester?</>}
          </legend>
          <p className="ob2-ask-sub">{asking === "study" ? (phase === "ready" ? "Docket plans your week around it." : "While your Canvas loads. Docket plans your week around it.") : "Your first plan leans this way."}</p>
          <div className="ob2-choices" onPointerLeave={() => { if (!chosen) onPreview?.(null); }}>
            {(asking === "study" ? STUDY_TIMES : GOALS).map((o, i) => {
              const look = CHOICE_LOOK[o.id];
              const Icon = look?.icon ?? Check;
              const on = chosen === o.id;
              return (
                <motion.button
                  key={o.id}
                  type="button"
                  aria-pressed={on}
                  className="ob2-choice"
                  style={{ "--tint": look?.tint ?? "var(--accent)" } as CSSProperties}
                  initial={reduce ? false : { opacity: 0, y: 10, scale: 0.97 }}
                  animate={on && !reduce ? { opacity: 1, y: 0, scale: [1, 0.96, 1.03, 1] } : { opacity: 1, y: 0, scale: 1 }}
                  transition={on ? { duration: 0.42, ease: [0.34, 1.36, 0.64, 1] } : { type: "spring", stiffness: 420, damping: 30, delay: reduce ? 0 : i * 0.045 }}
                  whileTap={reduce ? undefined : { scale: 0.97 }}
                  onPointerEnter={() => { if (!chosen) onPreview?.(o.id); }}
                  onFocus={() => { if (!chosen) onPreview?.(o.id); }}
                  onClick={() => answer(o.id)}
                >
                  <span className="ob2-choice-icon"><Icon className="size-[22px]" weight={on ? "bold" : undefined} /></span>
                  <span className="ob2-choice-label">{o.label}</span>
                  <span className="ob2-choice-hint">{look?.hint}</span>
                  <span className="ob2-choice-check" aria-hidden><Check className="size-3.5" weight="bold" /></span>
                </motion.button>
              );
            })}
          </div>
          <button type="button" className="ob2-link ob2-ask-skip" onClick={() => answer("skip")}>Skip for now</button>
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
