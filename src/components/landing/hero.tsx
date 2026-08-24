"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Sparkles, AlertTriangle, Circle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
};

const ROTATING_WORDS = [
  { word: "organized", dot: "var(--accent)", bg: "var(--accent-soft)", fg: "var(--accent)" },
  { word: "on track", dot: "var(--success)", bg: "var(--success-soft)", fg: "var(--success)" },
  { word: "handled", dot: "var(--warning)", bg: "var(--warning-soft)", fg: "var(--warning)" },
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
      className="relative inline-flex h-[1.15em] items-center overflow-hidden rounded-2xl align-middle"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={current.word}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -14 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-2xl px-3 py-[0.15em] md:px-4"
          style={{ background: current.bg, color: current.fg }}
        >
          <span className="size-2.5 shrink-0 rounded-full" style={{ background: current.dot }} />
          {current.word}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
}

export function LandingHero() {
  return (
    <section className="relative overflow-hidden px-6 pb-20 pt-16 md:pt-24">
      <motion.div
        initial="hidden"
        animate="show"
        transition={{ staggerChildren: 0.08 }}
        className="mx-auto max-w-4xl text-center"
      >
        <motion.div
          variants={fadeUp}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto mb-7 inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-1 text-[12px] font-medium text-foreground-muted"
        >
          <Sparkles className="size-3 text-accent" /> Built for students who use Canvas every day
        </motion.div>
        <motion.h1
          variants={fadeUp}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="text-balance text-[44px] font-semibold leading-[1.05] tracking-tight text-foreground md:text-[68px]"
        >
          Your Canvas, actually <RotatingWord />.
        </motion.h1>
        <motion.p
          variants={fadeUp}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto mt-6 max-w-xl text-balance text-[18px] leading-relaxed text-foreground-muted"
        >
          Docket connects to Canvas and turns your assignments into a calm, intelligent planner —
          accurate due dates, real priorities, and a workload you can actually see coming.
        </motion.p>
        <motion.div
          variants={fadeUp}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="mt-8 flex items-center justify-center gap-3"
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
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.7, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto mt-16 max-w-4xl"
      >
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border-strong bg-surface shadow-[var(--shadow-lg)]">
          <div className="flex items-center gap-1.5 border-b border-border px-4 py-3">
            <span className="size-2.5 rounded-full bg-overlay-hover-strong" />
            <span className="size-2.5 rounded-full bg-overlay-hover-strong" />
            <span className="size-2.5 rounded-full bg-overlay-hover-strong" />
          </div>
          <div className="grid grid-cols-1 gap-px bg-border md:grid-cols-[220px_1fr]">
            <div className="hidden flex-col gap-1 bg-background-elevated p-4 md:flex">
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
            <div className="flex flex-col gap-3 bg-background p-6">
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
      </motion.div>
    </section>
  );
}
