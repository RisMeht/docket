"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BookOpen, Check, CheckCircle2, Search } from "@/components/icons";
import { CALM_EASE } from "@/lib/motion";
import { useLandingMotion, useLandingSequence } from "@/components/landing/landing-motion";
import { Reveal } from "@/components/landing/reveal";
import { SpotPlug, SpotEyes, SpotPencil } from "@/components/landing/art";

const STEPS = [
  { title: "Connect Canvas", body: "Find your school. Follow its connection options, with a video if you need help.", art: SpotPlug },
  { title: "Find your next step", body: "See your classes, due dates and missing work together.", art: SpotEyes },
  { title: "Finish, then switch off", body: "Turn in supported work from Docket, then check it off.", art: SpotPencil },
];

/** Keep the picture's height steady, without crossfading two sets of text. */
function StoryPanels({ phase, children }: { phase: number; children: ReactNode[] }) {
  const { enabled } = useLandingMotion();
  return <div className="grid p-5 sm:p-7">
    {children.map((content, index) => <div key={index} aria-hidden className="invisible col-start-1 row-start-1 min-w-0">{content}</div>)}
    <AnimatePresence initial={false} mode="wait">
      <motion.div key={phase}
        initial={enabled ? { opacity: 0, transform: "translateY(4px)" } : false}
        animate={{ opacity: 1, transform: "translateY(0)" }}
        exit={{ opacity: 0, transform: enabled ? "translateY(-2px)" : "translateY(0)", transition: { duration: enabled ? .18 : 0, ease: CALM_EASE } }}
        transition={{ duration: enabled ? .34 : 0, ease: CALM_EASE }}
        className="col-start-1 row-start-1 min-w-0 text-[#1d1d1f]"
      >{children[phase]}</motion.div>
    </AnimatePresence>
  </div>;
}

/** One quiet, automatic product story, with all three instructions readable. */
export function LandingSteps() {
  const { ref, phase, reduced } = useLandingSequence([3600, 3600, 5000]);
  const shown = reduced ? 2 : phase;
  return <section id="how" className="mx-auto max-w-6xl scroll-mt-28 px-5 pb-28 sm:px-6 md:pb-32">
    <Reveal className="mb-10 max-w-2xl">
      <h2 className="text-balance text-[clamp(36px,5.4vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1d1d1f]">A clearer start with Canvas.</h2>
      <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-[#1d1d1f]/75">Less finding your way around. More knowing what to do next.</p>
    </Reveal>
    <div ref={ref} className="grid items-center gap-8 rounded-[32px] bg-[#f2f3f5] p-5 sm:p-8 lg:grid-cols-[1fr_1.1fr] lg:gap-12 lg:p-10">
      <div className="space-y-7">
        {STEPS.map(({title,body,art:Art},i) => <div key={title} className="flex items-start gap-3 sm:gap-4">
          <Art className="size-12 shrink-0 sm:size-16" />
          <div className="min-w-0"><h3 className="text-[20px] font-semibold leading-tight tracking-[-.025em] text-[#1d1d1f]">{title}</h3><p className="mt-2 max-w-md text-[15px] leading-relaxed text-[#1d1d1f]/75">{body}</p><div aria-hidden className="mt-3 h-1 w-20 overflow-hidden rounded-full bg-black/5"><motion.span initial={false} animate={{transform: shown === i ? "scaleX(1)" : "scaleX(0)"}} transition={{duration: .6,ease:CALM_EASE}} className="block h-full origin-left rounded-full bg-[#397bc5]" /></div></div>
        </div>)}
      </div>
      <div data-ui role="img" aria-label="Automatic example: choose your school, see classes together, then find and finish the next assignment." className="min-w-0 overflow-hidden rounded-[24px] bg-white shadow-[0_20px_60px_-35px_rgba(25,49,76,.3)]">
        <div aria-hidden className="flex items-center gap-1.5 border-b border-black/5 px-5 py-4"><span className="size-2 rounded-full bg-black/15" /><span className="size-2 rounded-full bg-black/10" /><span className="size-2 rounded-full bg-black/5" /><span className="ml-auto text-[12px] font-medium text-black/50">Docket · Your school day</span></div>
        <StoryPanels phase={shown}>
          {[
            <div key="connect"><span className="inline-flex size-11 items-center justify-center rounded-2xl bg-[#edf3fd] text-[#397bc5]"><BookOpen className="size-5" /></span><p className="mt-5 text-[24px] font-semibold leading-tight tracking-tight">Let’s find your school.</p><p className="mt-2 text-[14px] leading-relaxed text-black/65">Start with its name or Canvas address.</p><div className="mt-6 flex items-center gap-2 rounded-2xl bg-[#f4f5f7] px-4 py-4 text-[14px] text-black/55"><Search className="size-4 shrink-0" />Your school</div><div className="mt-3 flex items-center justify-between rounded-2xl bg-[#397bc5] px-4 py-3 text-[14px] font-semibold text-white">See connection options <ArrowRight className="size-4" /></div></div>,
            <div key="classes"><span className="inline-flex size-11 items-center justify-center rounded-2xl bg-[#eaf4ee] text-[#287c50]"><CheckCircle2 className="size-5" /></span><p className="mt-5 text-[24px] font-semibold leading-tight tracking-tight">Your classes, together.</p><p className="mt-2 text-[14px] leading-relaxed text-black/65">A little less searching. A clearer view of your day.</p><div className="mt-5 space-y-2">{[["AP Biology","#34b787"],["Calculus","#4c7eff"],["English","#dfab46"]].map(([name,color])=><div key={name} className="flex items-center gap-3 rounded-2xl bg-[#f5f6f8] px-4 py-3 text-[14px] font-medium"><span className="size-2 rounded-full" style={{background:color}} />{name}<Check className="ml-auto size-4 text-[#287c50]" /></div>)}</div></div>,
            <div key="finish"><p className="text-[13px] font-medium text-black/55">Today</p><p className="mt-2 text-[26px] font-semibold leading-tight tracking-tight">One thing at a time.</p><div className="mt-6 rounded-[20px] bg-[#f1f5fb] p-5"><p className="text-[12px] font-semibold text-[#397bc5]">AP Biology</p><p className="mt-2 text-[20px] font-semibold leading-tight tracking-tight">Cell Respiration Lab</p><p className="mt-2 text-[13px] text-black/60">Due tomorrow · 4:00 PM</p><div className="mt-5 flex items-center gap-2 rounded-full bg-[#e3f0e8] px-3 py-2 text-[13px] font-semibold text-[#287c50]"><CheckCircle2 className="size-4 shrink-0" />Turned in on Canvas</div></div><p className="mt-5 text-[14px] leading-relaxed text-black/65">You’ve made room for what comes next.</p></div>,
          ]}
        </StoryPanels>
        <p className="px-5 pb-5 text-[11px] leading-relaxed text-black/55 sm:px-7">Illustrative preview. Your school’s connection options may vary.</p>
      </div>
    </div>
  </section>;
}
