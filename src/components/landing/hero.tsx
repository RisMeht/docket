"use client";

import { useRef } from "react";
import Link from "next/link";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import { CALM_EASE } from "@/lib/motion";
import { useLandingMotion, useLandingSequence } from "@/components/landing/landing-motion";
import { ArrowRight } from "@/components/icons";
import Image from "next/image";
import { HandWithCheck, PaperPlane, Sparkle, StudentPeek } from "@/components/landing/art";

const EASE = CALM_EASE;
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
function Headline() {
  const { ref, phase: active } = useLandingSequence([3800, 3800, 3800, 3800]);
  const word = WORDS[active];
  return (
    <div ref={ref}><h1 aria-label="Your schoolwork, all in order." className="mx-auto max-w-[1100px] text-[clamp(36px,9.8vw,96px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#101114]">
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
    </h1></div>
  );
}

export function LandingHero() {
  const { enabled } = useLandingMotion();
  const stage = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start end", "start 0.15"] });
  // Springs: if layout shifts and the scroll stage is re-measured, the tilt
  // glides to its new value instead of jumping.
  const smooth = { stiffness: 140, damping: 28, mass: 0.6 };
  const rotateX = useSpring(useTransform(scrollYProgress, [0, 1], !enabled ? [0, 0] : [4, 0]), smooth);
  const scale = useSpring(useTransform(scrollYProgress, [0, 1], !enabled ? [1, 1] : [0.985, 1]), smooth);
  const y = useSpring(useTransform(scrollYProgress, [0, 1], [0, 0]), smooth);

  return (
    <section id="top" className="relative isolate overflow-hidden bg-white px-5 pb-20 pt-28 text-center sm:px-6 md:pt-36">
      <div className="relative mx-auto max-w-6xl">
        {/* Doodles around the headline. */}
        <motion.div aria-hidden initial={enabled ? { opacity: 0, transform: "translate(-12px, 6px)" } : false} animate={{ opacity: 1, transform: "translate(0, 0)" }} transition={{ duration: 1, delay: 0.5, ease: EASE }} className="pointer-events-none absolute -top-10 right-[2%] hidden lg:block">
          <PaperPlane className="w-[170px]" />
        </motion.div>
        <motion.div aria-hidden initial={enabled ? { opacity: 0, transform: "scale(.97)" } : false} animate={{ opacity: 1, transform: "scale(1)" }} transition={{ duration: 0.6, delay: 0.7, ease: EASE }} className="pointer-events-none absolute left-[6%] top-6 hidden lg:block">
          <Sparkle className="w-9" />
        </motion.div>
        <motion.div aria-hidden initial={enabled ? { opacity: 0, transform: "scale(.97)" } : false} animate={{ opacity: 1, transform: "scale(1)" }} transition={{ duration: 0.6, delay: 0.85, ease: EASE }} className="pointer-events-none absolute bottom-24 left-[12%] hidden lg:block">
          <Sparkle className="w-5" color="#4c7eff" />
        </motion.div>
        <motion.div initial={enabled ? { opacity: 0, transform: "translateY(12px)" } : false} animate={{ opacity: 1, transform: "translateY(0)" }} transition={{ duration: 0.7, delay: 0.04, ease: EASE }}>
          <Headline />
        </motion.div>
        <motion.p
          initial={enabled ? { opacity: 0, transform: "translateY(8px)" } : false}
          animate={{ opacity: 1, transform: "translateY(0)" }}
          transition={{ duration: 0.6, delay: 0.14, ease: EASE }}
          className="mx-auto mt-6 max-w-[36rem] text-balance text-[17px] leading-[1.5] text-[#30343a]/75 sm:text-[19px]"
        >
          Assignments, grades and teacher updates from Canvas, together in one simple planner.
        </motion.p>
        <motion.div
          initial={enabled ? { opacity: 0, transform: "translateY(6px)" } : false}
          animate={{ opacity: 1, transform: "translateY(0)" }}
          transition={{ duration: 0.55, delay: 0.2, ease: EASE }}
          className="mt-6 flex flex-wrap items-center justify-center gap-2.5"
        >
          <Link href="/signup" className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#101114] px-6 text-[15px] font-semibold text-white transition-[background-color,scale] duration-150 hover:bg-black active:scale-[0.97]">
            Make my planner <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
          <a href="#features" className="inline-flex h-12 items-center rounded-full px-5 text-[15px] font-semibold text-[#101114]/75 transition-colors hover:text-[#101114]">
            Explore Docket
          </a>
        </motion.div>
        <p className="mt-4 text-[13px] text-[#30343a]/65">Free to use. Made by a student, for students.</p>
      </div>

      <div ref={stage} className="relative mx-auto mt-14 max-w-[1080px] [perspective:1800px] md:mt-16">
        <motion.div
          style={{ rotateX, scale, y, transformOrigin: "50% 0%" }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.75, delay: 0.28, ease: EASE }}
          className="relative mx-auto w-[82%] overflow-hidden rounded-[24px] bg-white shadow-[0_0_0_1px_rgba(16,17,20,0.08),0_30px_80px_-40px_rgba(25,49,76,0.45)] sm:w-full sm:rounded-[18px]"
        >
          {/* A real screenshot of Docket's Today page. */}
          <Image src="/landing/today.jpg" alt="Docket's Today page: a greeting, what's due this week by day, the next assignment with time left, and messages from teachers." width={2560} height={1640} priority sizes="(min-width: 1080px) 1080px, 100vw" className="hidden h-auto w-full sm:block" />
          <Image src="/landing/today-phone.jpg" alt="Docket's Today page on a phone." width={780} height={1688} priority sizes="70vw" className="block h-auto w-full sm:hidden" />
        </motion.div>
        {/* The characters, leaning on the window (a smaller pair on phones). */}
        <div aria-hidden className="pointer-events-none absolute -left-1 top-[10%] w-[72px] sm:hidden">
          <StudentPeek className="w-full" />
        </div>
        <div aria-hidden className="pointer-events-none absolute -right-1 top-[46%] w-[62px] sm:hidden">
          <HandWithCheck className="w-full" />
        </div>
        <motion.div aria-hidden initial={enabled ? { opacity: 0, transform: "translateX(-16px)" } : false} animate={{ opacity: 1, transform: "translateX(0)" }} transition={{ duration: 0.9, delay: 0.6, ease: EASE }} className="pointer-events-none absolute -left-[150px] top-[4%] hidden xl:block">
          <StudentPeek className="w-[190px]" />
        </motion.div>
        <motion.div aria-hidden initial={enabled ? { opacity: 0, transform: "translateY(16px)" } : false} animate={{ opacity: 1, transform: "translateY(0)" }} transition={{ duration: 0.9, delay: 0.75, ease: EASE }} className="pointer-events-none absolute -right-[110px] top-[22%] hidden xl:block">
          <HandWithCheck className="w-[150px]" />
        </motion.div>
      </div>
    </section>
  );
}
