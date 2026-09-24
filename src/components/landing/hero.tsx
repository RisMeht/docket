"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Sparkles, AlertTriangle, Circle, CheckCircle2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
};

const ROTATING_WORDS = [
  { word: "organized", dot: "var(--accent)", bg: "var(--accent-soft)", fg: "var(--accent)" },
  { word: "on track", dot: "var(--success)", bg: "var(--success-soft)", fg: "var(--success)" },
  { word: "handled", dot: "var(--warning)", bg: "var(--warning-soft)", fg: "var(--warning)" },
  { word: "under control", dot: "#a78bfa", bg: "rgba(167, 139, 250, 0.14)", fg: "#a78bfa" },
];

function RotatingWord() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % ROTATING_WORDS.length), 2600);
    return () => clearInterval(id);
  }, []);
  const current = ROTATING_WORDS[i];
  return (
    <motion.span
      layout
      transition={{ layout: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } }}
      className="relative inline-flex h-[1.05em] items-center overflow-hidden rounded-[0.3em] align-middle"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={current.word}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -18 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="inline-flex items-center gap-2.5 whitespace-nowrap rounded-[0.3em] px-4 py-[0.1em] shadow-[0_1px_0_rgba(255,255,255,0.4)_inset]"
          style={{ background: current.bg, color: current.fg }}
        >
          <span className="size-[0.4em] shrink-0 rounded-full" style={{ background: current.dot }} />
          {current.word}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
}

const VALUE_PROPS = ["Free, no catch", "2-minute setup", "No credit card"];

export function LandingHero() {
  return (
    <section className="relative overflow-hidden px-6 pb-24 pt-20 md:pt-28">
      {/* Purely decorative — independent of the signed-in scene preference,
          this is what gives the marketing page its own liquid-glass depth
          before anyone's connected anything to blur. */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div
          className="absolute -left-32 -top-32 size-[32rem] rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--accent-soft), transparent 70%)" }}
        />
        <div
          className="absolute -right-24 top-40 size-[26rem] rounded-full opacity-30 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--success-soft), transparent 70%)" }}
        />
      </div>

      <motion.div
        initial="hidden"
        animate="show"
        transition={{ staggerChildren: 0.08 }}
        className="mx-auto max-w-4xl text-center"
      >
        <motion.div
          variants={fadeUp}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="glass relative mx-auto mb-8 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium text-foreground-muted"
        >
          <Sparkles className="size-3 text-accent" /> Built for students who use Canvas every day
        </motion.div>
        <motion.h1
          variants={fadeUp}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="text-balance text-[52px] font-semibold leading-[1.02] tracking-tight text-foreground md:text-[84px]"
        >
          Your Canvas, actually <RotatingWord />.
        </motion.h1>
        <motion.p
          variants={fadeUp}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto mt-7 max-w-xl text-balance text-[19px] leading-relaxed text-foreground-muted"
        >
          Docket connects to Canvas and turns your assignments into a calm, intelligent planner —
          accurate due dates, real priorities, and a workload you can actually see coming.
        </motion.p>
        <motion.div
          variants={fadeUp}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="mt-9 flex items-center justify-center gap-3"
        >
          <Button size="lg" asChild>
            <Link href="/signup">
              Get started free <ArrowRight />
            </Link>
          </Button>
          <Button size="lg" variant="secondary" asChild>
            <Link href="/login">Log in</Link>
          </Button>
        </motion.div>
        <motion.div
          variants={fadeUp}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-[13px] text-foreground-subtle"
        >
          {VALUE_PROPS.map((v) => (
            <span key={v} className="flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-success" /> {v}
            </span>
          ))}
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.7, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="relative mx-auto mt-16 max-w-4xl"
      >
        <div className="glass relative overflow-hidden rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)]">
          <div className="flex items-center gap-1.5 border-b border-border/60 px-4 py-3">
            <span className="size-2.5 rounded-full bg-overlay-hover-strong" />
            <span className="size-2.5 rounded-full bg-overlay-hover-strong" />
            <span className="size-2.5 rounded-full bg-overlay-hover-strong" />
          </div>
          <div className="grid grid-cols-1 gap-px bg-border/60 md:grid-cols-[220px_1fr]">
            <div className="hidden flex-col gap-1 bg-background-elevated/70 p-4 md:flex">
              {["Today", "Upcoming", "Calendar", "Courses", "Analytics"].map((label, i) => (
                <motion.div
                  key={label}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.6 + i * 0.06, duration: 0.3 }}
                  className={`rounded-md px-2.5 py-1.5 text-[13px] ${i === 0 ? "bg-accent-soft text-accent" : "text-foreground-subtle"}`}
                >
                  {label}
                </motion.div>
              ))}
            </div>
            <div className="flex flex-col gap-3 bg-background/70 p-6">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7, duration: 0.35 }}
                className="mb-1 flex items-center gap-2 rounded-[var(--radius-md)] border border-danger/20 bg-danger-soft/40 px-3 py-2.5"
              >
                <AlertTriangle className="size-4 text-danger" />
                <span className="text-[13px] text-foreground">CS 101 · Problem Set 4 is missing</span>
              </motion.div>
              {[
                { icon: Circle, name: "Reading Response — Ch. 9", course: "ENG 210", tag: "Due today" },
                { icon: CheckCircle2, name: "Lab Report 3", course: "PHYS 140", tag: "Completed", done: true },
                { icon: Circle, name: "Group Project Proposal", course: "BUS 310", tag: "Upcoming" },
              ].map((item, i) => (
                <motion.div
                  key={item.name}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.8 + i * 0.08, duration: 0.35 }}
                  className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2"
                >
                  <item.icon className={`size-4 ${item.done ? "text-success" : "text-foreground-subtle"}`} />
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-[13px] ${item.done ? "text-foreground-subtle line-through" : "text-foreground"}`}>
                      {item.name}
                    </p>
                    <p className="text-[11px] text-foreground-subtle">{item.course}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-overlay-hover px-2 py-0.5 text-[10px] text-foreground-muted">
                    {item.tag}
                  </span>
                </motion.div>
              ))}
            </div>
          </div>
        </div>

        {/* A floating callout card, same idea as Notion's — points at a
            real capability (direct Canvas submission) instead of being
            purely decorative. */}
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 1.1, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="glass absolute -bottom-6 -right-4 hidden items-center gap-2.5 rounded-[var(--radius-lg)] px-4 py-3 shadow-[var(--shadow-lg)] sm:flex md:-right-10"
        >
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-white">
            <Upload className="size-3.5" />
          </div>
          <div className="text-left">
            <p className="text-[12.5px] font-medium text-foreground">Submitted to Canvas</p>
            <p className="text-[11px] text-foreground-subtle">Problem Set 4 · just now</p>
          </div>
        </motion.div>
      </motion.div>
    </section>
  );
}
