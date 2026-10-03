"use client";

import { useRef } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";
import { ArrowRight, CheckCircle2, GraduationCap, Upload } from "@/components/icons";
import { AppMock } from "@/components/landing/app-mock";

const EASE = [0.22, 1, 0.36, 1] as const;
const LINES = [["Everything", "due,"], ["in", "one", "place."]];

/** Each word rises out of a soft blur, one after another (Apple keynote style). */
function Headline() {
  let n = 0;
  return (
    <h1 className="text-balance text-[clamp(42px,min(7.6vw,10.5vh),100px)] font-semibold leading-[0.95] tracking-[-0.055em] text-[#1d1d1f]">
      {LINES.map((line, li) => (
        <span key={li} className="block">
          {line.map((w) => {
            const i = n++;
            return (
              <motion.span
                key={w + i}
                initial={{ opacity: 0, y: "0.35em", filter: "blur(12px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 0.9, delay: 0.1 + i * 0.08, ease: EASE }}
                className={li === 1 ? "inline-block bg-[linear-gradient(100deg,#1b76d0,#7b55e0_55%,#e04f78)] bg-clip-text pr-[0.04em] text-transparent" : "inline-block"}
              >
                {w}
                {" "}
              </motion.span>
            );
          })}
        </span>
      ))}
    </h1>
  );
}

/** A floating card that drifts with its own parallax speed. */
function Chip({ children, className, speed, delay }: { children: React.ReactNode; className: string; speed: ReturnType<typeof useTransform<number, number>>; delay: number }) {
  return (
    <motion.div
      style={{ y: speed }}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, duration: 0.7, ease: EASE }}
      className={`absolute z-20 hidden items-center gap-2.5 rounded-2xl border border-white/80 bg-white/80 px-3.5 py-2.5 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.35)] backdrop-blur-xl md:flex ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function LandingHero() {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  // The product shot starts tipped back and lifts flat as it scrolls into
  // view, like a laptop lid opening.
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start end", "start 0.15"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [16, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], reduce ? [1, 1] : [0.86, 1]);
  const y = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [16, 0]);
  const fast = useTransform(scrollYProgress, [0, 1], [90, -10]);
  const slow = useTransform(scrollYProgress, [0, 1], [40, 0]);

  return (
    <section className="relative isolate overflow-hidden px-5 pb-20 pt-28 sm:px-6 md:pt-[min(8rem,15vh)]">
      {/* Slow-moving colour field behind everything (Stripe-like mesh). */}
      <div className="landing-aurora pointer-events-none absolute inset-x-0 top-0 -z-10 h-[1100px]" aria-hidden="true">
        <span className="aurora-a" />
        <span className="aurora-b" />
        <span className="aurora-c" />
      </div>
      <div className="landing-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-[900px]" aria-hidden="true" />

      <div className="relative mx-auto max-w-6xl text-center">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-black/[0.06] bg-white/70 py-1 pl-1.5 pr-3.5 text-[13px] font-medium text-[#1d1d1f]/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)] backdrop-blur"
        >
          <span className="rounded-full bg-[#1d1d1f] px-2 py-0.5 text-[11px] font-semibold text-white">New</span>
          Teacher comments now land in your Inbox
        </motion.p>
        <Headline />
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.55, ease: EASE }}
          className="mx-auto mt-5 max-w-[34rem] text-balance text-[17px] leading-relaxed text-[#1d1d1f]/60 md:text-[19px]"
        >
          Docket pulls your assignments, grades and teacher comments out of Canvas, so you always know what&apos;s next.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.7, ease: EASE }}
          className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row"
        >
          <Link
            href="/signup"
            className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#1d1d1f] pl-6 pr-5 text-[15.5px] font-semibold text-white shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)] transition-[transform,background-color] duration-200 hover:bg-black active:scale-[0.97]"
          >
            Get started, it&apos;s free
            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
          <Link href="/login" className="inline-flex h-12 items-center rounded-full px-5 text-[15.5px] font-semibold text-[#1d1d1f] transition-colors hover:bg-black/[0.05]">
            Log in
          </Link>
        </motion.div>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.9 }}
          className="mt-4 text-[13px] text-[#1d1d1f]/45"
        >
          Free · Works with any school on Canvas · Made by a student
        </motion.p>
      </div>

      <div ref={stage} className="relative mx-auto mt-10 max-w-6xl [perspective:1800px] md:mt-9">
        <motion.div
          style={{ rotateX, scale, y, transformOrigin: "50% 0%" }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.5 }}
          className="relative rounded-[26px] bg-white/40 p-1.5 shadow-[0_60px_120px_-40px_rgba(15,40,80,0.45)] ring-1 ring-black/[0.06]"
        >
          <AppMock />
        </motion.div>
        <Chip speed={fast} delay={1.1} className="-left-10 top-[58%] -rotate-3">
          <span className="flex size-8 items-center justify-center rounded-xl bg-[#16a34a] text-white">
            <CheckCircle2 className="size-4" weight="bold" />
          </span>
          <span className="text-left">
            <span className="block text-[13px] font-semibold text-[#1d1d1f]">Submitted to Canvas</span>
            <span className="block text-[11px] text-black/45">Problem Set 7 · just now</span>
          </span>
        </Chip>
        <Chip speed={slow} delay={1.25} className="-right-4 top-[10%] rotate-3">
          <span className="flex size-8 items-center justify-center rounded-xl bg-[#7b55e0] text-white">
            <GraduationCap className="size-4" weight="bold" />
          </span>
          <span className="text-left">
            <span className="block text-[13px] font-semibold text-[#1d1d1f]">A · 96%</span>
            <span className="block text-[11px] text-black/45">Calculus BC</span>
          </span>
        </Chip>
        <Chip speed={fast} delay={1.4} className="-right-6 bottom-[12%] -rotate-2">
          <span className="flex size-8 items-center justify-center rounded-xl bg-[#1b76d0] text-white">
            <Upload className="size-4" weight="bold" />
          </span>
          <span className="text-left">
            <span className="block text-[13px] font-semibold text-[#1d1d1f]">Lab_Report.pdf</span>
            <span className="mt-1 block h-1 w-28 overflow-hidden rounded-full bg-black/[0.07]">
              <span className="landing-upload-bar block h-full rounded-full bg-[#1b76d0]" />
            </span>
          </span>
        </Chip>
      </div>
    </section>
  );
}
