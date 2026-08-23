"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, AlertTriangle, Circle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
};

export function LandingHero() {
  return (
    <section className="relative overflow-hidden px-6 pb-20 pt-16 md:pt-24">
      <div
        className="pointer-events-none absolute inset-0 -z-10 opacity-70"
        style={{
          background: "radial-gradient(700px circle at 50% -10%, rgba(76,126,255,0.18), transparent 60%)",
        }}
      />
      <motion.div
        initial="hidden"
        animate="show"
        transition={{ staggerChildren: 0.08 }}
        className="mx-auto max-w-3xl text-center"
      >
        <motion.div
          variants={fadeUp}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto mb-6 inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3 py-1 text-[12px] text-foreground-muted"
        >
          <Sparkles className="size-3 text-accent" /> Built for students who use Canvas every day
        </motion.div>
        <motion.h1
          variants={fadeUp}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="text-balance text-[40px] font-semibold leading-[1.1] tracking-tight md:text-[56px]"
        >
          Your Canvas, <span className="text-accent">actually organized.</span>
        </motion.h1>
        <motion.p
          variants={fadeUp}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto mt-5 max-w-xl text-balance text-[17px] leading-relaxed text-foreground-muted"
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
            <span className="size-2.5 rounded-full bg-white/10" />
            <span className="size-2.5 rounded-full bg-white/10" />
            <span className="size-2.5 rounded-full bg-white/10" />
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
                  <span className="shrink-0 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-foreground-muted">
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
