"use client";

import { useRef } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";
import { ArrowRight, CheckCircle2, GraduationCap, Upload } from "@/components/icons";
import { AppMock } from "@/components/landing/app-mock";

const EASE = [0.22, 1, 0.36, 1] as const;
/** Large editorial type with one quiet color accent, then straight to the product. */
function Headline() {
  return (
    <h1 className="mx-auto max-w-[1050px] text-balance text-[clamp(44px,min(7.4vw,10.2vh),104px)] font-semibold leading-[0.96] tracking-[-0.065em] text-[#151719]">
      <motion.span initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.72, delay: 0.08, ease: EASE }} className="block">Everything due,</motion.span>
      <motion.span initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.72, delay: 0.16, ease: EASE }} className="mt-1 block">
        <span>in </span><span className="landing-headline-accent">one place.</span>
      </motion.span>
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
          className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-[#202124]/[0.08] bg-white/80 py-1 pl-1.5 pr-3.5 text-[12.5px] font-medium text-[#202124]/70 shadow-[0_2px_8px_rgba(28,40,55,0.055)] backdrop-blur"
        >
          <span className="rounded-full bg-[#e5f2ff] px-2 py-0.5 text-[10.5px] font-semibold text-[#1769aa]">Made for Canvas</span>
          A simpler view of your classes and assignments
        </motion.p>
        <Headline />
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3, ease: EASE }}
          className="mx-auto mt-6 max-w-[35rem] text-balance text-[16.5px] leading-[1.55] text-[#3e4247]/70 md:text-[18px]"
        >
          Docket pulls your assignments, grades and teacher comments out of Canvas, so you always know what&apos;s next.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.38, ease: EASE }}
          className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row"
        >
          <Link
            href="/signup"
            className="group inline-flex h-12 items-center gap-2 rounded-[14px] bg-[#2383e2] pl-5 pr-4 text-[15px] font-semibold text-white shadow-[0_3px_10px_-4px_rgba(35,131,226,0.5)] transition-[transform,background-color,box-shadow] duration-200 hover:bg-[#1876d1] hover:shadow-[0_6px_18px_-7px_rgba(35,131,226,0.55)] active:scale-[0.98]"
          >
            Get started, it&apos;s free
            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
          <Link href="/login" className="inline-flex h-12 items-center rounded-[14px] border border-[#202124]/[0.12] bg-white/75 px-5 text-[15px] font-semibold text-[#202124] shadow-[0_1px_2px_rgba(0,0,0,0.035)] transition-[background-color,transform] hover:bg-white active:scale-[0.98]">
            Log in
          </Link>
        </motion.div>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.9 }}
          className="mt-4 text-[12px] font-medium tracking-[0.01em] text-[#454a50]/50"
        >
          Free · Works with any school on Canvas · Made by a student
        </motion.p>
      </div>

      <div ref={stage} className="relative mx-auto mt-11 max-w-6xl [perspective:1800px] md:mt-10">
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
