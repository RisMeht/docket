"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { Plus, ArrowRight, BookOpen, CalendarDays, CalendarRange, Mail, Apple } from "@/components/icons";
import { useLandingMotion } from "@/components/landing/landing-motion";
import { Reveal } from "@/components/landing/reveal";
import { DeskScene, QuestionBubbles, Sparkle, SpotEyes, SpotPencil, SpotPlug } from "@/components/landing/art";

import { CALM_EASE } from "@/lib/motion";

const INTEGRATIONS = [
  { icon: BookOpen, label: "Canvas" },
  { icon: CalendarDays, label: "Google Calendar" },
  { icon: Mail, label: "Outlook" },
  { icon: Apple, label: "Apple Calendar" },
  { icon: CalendarRange, label: "Any iCal link" },
];

export function LandingIntegrations() {
  return (
    <section className="px-5 pb-28 pt-6 sm:px-6">
      <p className="text-center text-[13px] font-medium text-[#1d1d1f]/45">Works with Canvas and the calendars you already use</p>
      <div className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center justify-center gap-x-10 gap-y-4">
        {INTEGRATIONS.map(({ icon: Icon, label }) => (
          <span key={label} className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-[#1d1d1f]/40 transition-colors hover:text-[#1d1d1f]/80">
            <Icon className="size-5" />
            {label}
          </span>
        ))}
      </div>
    </section>
  );
}

/* ---------- Statement: words light up as you scroll (Apple style) ---------- */

const STATEMENT =
  "Canvas has everything your teachers post. It just hides it across a dozen pages. Docket puts it in one list, in order, so you always know what's next.";

function Word({ word, progress, range }: { word: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.3, 1]);
  const reduce = useReducedMotion();
  const { enabled } = useLandingMotion();
  return (
    <motion.span style={{ opacity: reduce || !enabled ? 1 : opacity }} className="inline-block">
      {word}&nbsp;
    </motion.span>
  );
}

export function LandingStatement() {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const words = STATEMENT.split(" ");
  return (
    <section className="px-5 pb-32 sm:px-6">
      <p ref={ref} className="landing-statement mx-auto max-w-4xl text-balance text-[clamp(28px,4.6vw,52px)] font-semibold leading-[1.12] tracking-[-0.035em] text-[#1d1d1f]">
        {words.map((w, i) => (
          <Word key={i} word={w} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} />
        ))}
      </p>
    </section>
  );
}

/* ---------- Steps ---------- */

const STEPS = [
  { title: "Connect Canvas", body: "Find your school, then follow its connection option. A captioned video and clear steps help you along." },
  { title: "See what's due", body: "Every class lands in one list, sorted by day, with missing work up top." },
  { title: "Do the work", body: "Turn things in to Canvas from Docket and check them off as you go." },
];

export function LandingSteps() {
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-28 px-5 pb-32 sm:px-6">
      <Reveal className="mb-14 max-w-2xl">
        <h2 className="text-balance text-[clamp(36px,5.4vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1d1d1f]">
          A clearer start with Canvas.
        </h2>
      </Reveal>
      <div className="grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => {
          const Spot = [SpotPlug, SpotEyes, SpotPencil][i];
          return (
          <Reveal key={s.title} delay={i * 0.08} className="group rounded-[24px] bg-[#f6f5f4] p-8 md:p-10">
            <Spot className="mb-6 size-20" />
            <h3 className="text-[22px] font-semibold tracking-[-0.025em] text-[#1d1d1f]">{s.title}</h3>
            <p className="mt-2 text-[16px] leading-relaxed text-[#1d1d1f]/70">{s.body}</p>
          </Reveal>
          );
        })}
      </div>
    </section>
  );
}

export { LandingThemes } from "@/components/landing/theme-story";

export function LandingFaq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="mx-auto grid max-w-6xl scroll-mt-28 gap-10 px-5 pb-32 sm:px-6 md:grid-cols-[1fr_1.4fr]">
      <Reveal>
        <h2 className="text-[clamp(36px,5.4vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1d1d1f]">Questions</h2>
        <QuestionBubbles className="mt-10 hidden w-[240px] md:block" />
      </Reveal>
      <div className="divide-y divide-black/[0.08] border-y border-black/[0.08]">
        {items.map((f, i) => {
          const on = open === i;
          return (
            <div key={f.q}>
              <button onClick={() => setOpen(on ? null : i)} className="flex w-full items-center justify-between gap-6 py-6 text-left" aria-expanded={on} aria-controls={`faq-answer-${i}`} id={`faq-question-${i}`}>
                <span className="text-[18px] font-semibold tracking-[-0.015em] text-[#1d1d1f]">{f.q}</span>
                <motion.span animate={{ transform: on ? "rotate(45deg)" : "rotate(0deg)" }} transition={{ duration: 0.35, ease: CALM_EASE }} className="flex size-8 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-[#1d1d1f]">
                  <Plus className="size-4" />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {on && (
                  <motion.div
                    id={`faq-answer-${i}`} role="region" aria-labelledby={`faq-question-${i}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.4, ease: CALM_EASE }}
                    className="overflow-hidden"
                  >
                    <p className="max-w-xl pb-6 text-[16px] leading-relaxed text-[#1d1d1f]/60">{f.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Closing: a dark, full-width call to action ---------- */

export function LandingCta() {
  return (
    <section className="px-3 pb-3 sm:px-4 sm:pb-4">
      <div className="relative isolate overflow-hidden rounded-[32px] bg-[#f6f5f4] px-6 pb-0 pt-24 text-center md:pt-28">
        <Reveal>
          <h2 className="mx-auto max-w-4xl text-balance text-[clamp(44px,7vw,96px)] font-semibold leading-[0.98] tracking-[-0.045em] text-[#101114]">
            Make room for tomorrow.
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-balance text-[18px] leading-relaxed text-[#101114]/70">
            Free for students. Bring your classes, find your next step, and make a little room for the rest of your day.
          </p>
          <div className="mt-10 flex justify-center">
            <Link
              href="/signup"
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#101114] pl-6 pr-5 text-[16px] font-semibold text-white transition-[background-color,scale] duration-150 hover:bg-black active:scale-[0.97]"
            >
              Get started, it&apos;s free
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </Reveal>
        {/* Tonight, at the desk. */}
        <Reveal delay={0.15} className="relative mx-auto mt-14 max-w-[560px]">
          <DeskScene className="w-full" />
          <Sparkle className="absolute -left-6 top-6 w-8" />
          <Sparkle className="absolute right-4 top-0 w-5" color="#4c7eff" />
        </Reveal>
      </div>
    </section>
  );
}
