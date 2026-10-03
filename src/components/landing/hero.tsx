"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight } from "@/components/icons";
import { AppMock } from "@/components/landing/app-mock";

const EASE = [0.22, 1, 0.36, 1] as const;
const HEADLINE_STATES = [
  { text: "in sync", color: "#e4f3ff", dot: "#1689e8" },
  { text: "in view", color: "#e9f5e7", dot: "#438c4b" },
  { text: "in order", color: "#f2eaff", dot: "#8759d8" },
];

function Headline() {
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const timer = window.setInterval(() => setActive((value) => (value + 1) % HEADLINE_STATES.length), 2800);
    return () => window.clearInterval(timer);
  }, [reduce]);

  const state = HEADLINE_STATES[active];
  return (
    <h1 className="mx-auto max-w-[1100px] text-balance text-[clamp(45px,8.6vw,104px)] font-semibold leading-[0.94] tracking-[-0.072em] text-[#101114]">
      <span className="block">Your schoolwork</span>
      <span className="mt-1 flex flex-wrap items-center justify-center gap-x-3">
        <span>all</span>
        <span className="relative inline-flex min-h-[0.94em] min-w-[3.9em] items-center justify-center overflow-hidden rounded-full px-[0.23em] align-middle text-[0.78em] font-medium tracking-[-0.065em] transition-colors duration-500 sm:min-w-[4.1em]" style={{ backgroundColor: state.color }}>
          <span className="mr-[0.14em] size-[0.14em] shrink-0 rounded-full transition-colors duration-500" style={{ backgroundColor: state.dot }} />
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={state.text}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: EASE }}
              className="whitespace-nowrap"
            >
              {state.text}
            </motion.span>
          </AnimatePresence>
        </span>
        <span>.</span>
      </span>
    </h1>
  );
}

export function LandingHero() {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start end", "start 0.15"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [10, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], reduce ? [1, 1] : [0.94, 1]);
  const y = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [12, 0]);

  return (
    <section className="relative isolate overflow-hidden bg-white px-5 pb-12 pt-28 text-center sm:px-6 md:pt-36">
      <div className="relative mx-auto max-w-6xl">
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="mb-5 text-[13px] font-medium tracking-[-0.01em] text-[#25272a]/65"
        >
          A clearer way to keep up with school
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.04, ease: EASE }}>
          <Headline />
        </motion.div>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.14, ease: EASE }}
          className="mx-auto mt-5 max-w-[42rem] text-balance text-[16px] leading-[1.55] tracking-[-0.015em] text-[#30343a]/70 sm:text-[18px]"
        >
          Assignments, grades and teacher updates from Canvas, together in one simple planner.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.2, ease: EASE }}
          className="mt-6 flex flex-wrap items-center justify-center gap-2.5"
        >
          <Link href="/signup" className="group inline-flex h-11 items-center gap-2 rounded-[9px] bg-[#0875e1] px-5 text-[14px] font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,.12)] transition-[background-color,transform] duration-200 hover:bg-[#0069d4] active:scale-[0.98]">
            Get started free <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
          <Link href="/login" className="inline-flex h-11 items-center rounded-[9px] bg-[#eef6ff] px-5 text-[14px] font-semibold text-[#155da7] transition-colors hover:bg-[#e4f0ff]">
            Log in
          </Link>
        </motion.div>
      </div>

      <div ref={stage} className="relative mx-auto mt-12 max-w-[1180px] [perspective:1800px] md:mt-14">
        <motion.div
          style={{ rotateX, scale, y, transformOrigin: "50% 0%" }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.28, ease: EASE }}
          className="relative overflow-hidden rounded-t-[18px] border border-[#1b2631]/[0.09] bg-white p-1 shadow-[0_28px_75px_-45px_rgba(25,49,76,.35)] sm:rounded-t-[22px] sm:p-1.5"
        >
          <AppMock />
        </motion.div>
        <div className="grid grid-cols-2 border-x border-b border-[#1b2631]/[0.09] bg-white/95 px-4 py-4 text-[11px] font-medium tracking-[0.01em] text-[#34383d]/55 sm:grid-cols-4 sm:px-7 sm:py-[18px] sm:text-[12px]">
          {["Assignments", "Grades", "Calendar", "Teacher updates"].map((label, i) => (
            <div key={label} className={`flex items-center justify-center gap-2 ${i > 1 ? "mt-3 sm:mt-0" : ""}`}>
              <span className="size-1.5 rounded-full bg-[#1689e8]/70" />{label}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
