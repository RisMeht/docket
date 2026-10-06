"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { ArrowRight } from "@/components/icons";
import { AppMock } from "@/components/landing/app-mock";

const EASE = [0.22, 1, 0.36, 1] as const;
const WORDS = [
  { text: "in order", bg: "#efe7ff", fg: "#5b34b8" },
  { text: "on time", bg: "#e2f1ff", fg: "#0a5cad" },
  { text: "sorted", bg: "#e5f5e6", fg: "#2c6e33" },
  { text: "handled", bg: "#fff0dc", fg: "#9a5205" },
];

/**
 * Notion-style headline: one cycling word in a tinted capsule. Every word
 * sits in the same grid cell, so the capsule is always as wide as the
 * longest one (no jumping) and "all", the capsule and the period share
 * one baseline. Words slide up through the capsule at full strength.
 */
function Headline({ onWord }: { onWord: (i: number) => void }) {
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const timer = window.setInterval(() => setActive((v) => (v + 1) % WORDS.length), 2600);
    return () => window.clearInterval(timer);
  }, [reduce]);
  useEffect(() => onWord(active), [active, onWord]);
  const word = WORDS[active];
  return (
    <h1 className="mx-auto max-w-[1100px] text-[clamp(44px,8.4vw,104px)] font-semibold leading-[1] tracking-[-0.065em] text-[#101114]">
      <span className="block">Your schoolwork,</span>
      <span className="mt-[0.06em] block whitespace-nowrap">
        all{" "}
        <span
          className="relative inline-grid overflow-hidden rounded-[0.22em] px-[0.2em] pb-[0.06em] align-baseline transition-colors duration-500 ease-out"
          style={{ backgroundColor: word.bg }}
        >
          {WORDS.map((w, i) => (
            <span
              key={w.text}
              aria-hidden={i !== active}
              className="col-start-1 row-start-1 whitespace-nowrap text-center transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                color: w.fg,
                opacity: i === active ? 1 : 0,
                transform: i === active ? "translateY(0)" : (i - active + WORDS.length) % WORDS.length === 1 ? "translateY(105%)" : "translateY(-105%)",
              }}
            >
              {w.text}
            </span>
          ))}
        </span>
        .
      </span>
    </h1>
  );
}

export function LandingHero() {
  const reduce = useReducedMotion();
  // The cycling word lives in <Headline>, so changing it never re-renders
  // the hero. Re-rendering made framer re-measure the scroll stage and the
  // product window snapped to a new tilt ("teleported"). The glow color is
  // set straight on the element instead.
  const glow = useRef<HTMLDivElement>(null);
  const onWord = useCallback((i: number) => {
    glow.current?.style.setProperty("--hero-glow", WORDS[i].bg);
  }, []);
  const stage = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start end", "start 0.15"] });
  // Springs: if layout shifts and the scroll stage is re-measured, the tilt
  // glides to its new value instead of jumping.
  const smooth = { stiffness: 140, damping: 28, mass: 0.6 };
  const rotateX = useSpring(useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [10, 0]), smooth);
  const scale = useSpring(useTransform(scrollYProgress, [0, 1], reduce ? [1, 1] : [0.94, 1]), smooth);
  const y = useSpring(useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [12, 0]), smooth);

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
          <Headline onWord={onWord} />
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
        {/* A soft light behind the window in the headline word's color.
            Only its color changes (no blur animation), so it's cheap. */}
        <div
          aria-hidden
          className="hero-glow pointer-events-none absolute -inset-x-24 -top-24 bottom-1/3 -z-10"
          ref={glow}
          style={{ background: "radial-gradient(60% 55% at 50% 40%, var(--hero-glow, #efe7ff), transparent 70%)" }}
        />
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
