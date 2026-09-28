"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, AlertTriangle, Circle, CheckCircle2, Upload, Flame, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StaticScene } from "@/components/scene-background";

const ROTATING_WORDS = [
  { word: "organized", dot: "var(--accent)" },
  { word: "on track", dot: "var(--success)" },
  { word: "handled", dot: "var(--warning)" },
  { word: "under control", dot: "#8b5cf6" },
];

const PILL_TEXT = "whitespace-nowrap text-[0.78em] font-medium tracking-[-0.02em]";

/** Notion-style inline pill: soft tint, solid dot, dark high-contrast word.
 * Widths are measured from hidden copies of every word, and the pill
 * transitions its width between them, so it always hugs the word. */
function RotatingWord() {
  const [{ i, prev }, setState] = useState<{ i: number; prev: number | null }>({ i: 0, prev: null });
  const [widths, setWidths] = useState<number[]>([]);
  const measureRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const id = setInterval(() => setState((s) => ({ i: (s.i + 1) % ROTATING_WORDS.length, prev: s.i })), 2600);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const el = measureRef.current;
    if (!el) return;
    const measure = () => setWidths([...el.children].map((c) => (c as HTMLElement).offsetWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, []);

  return (
    <span className="relative inline-flex items-center align-[0.08em]">
      <span ref={measureRef} aria-hidden="true" className="invisible absolute left-0 top-0 flex flex-col items-start">
        {ROTATING_WORDS.map((w) => (
          <span key={w.word} className={cn(PILL_TEXT, "inline-flex items-center gap-[0.3em] px-[0.42em]")}>
            <span className="size-[0.32em] shrink-0" />
            {w.word}
          </span>
        ))}
      </span>
      <span
        className="hero-pill relative inline-flex h-[1.08em] items-center overflow-hidden rounded-full"
        style={{ width: widths[i] ? widths[i] : undefined }}
      >
        <span className="grid">
          {[prev, i].map((idx, slot) =>
            idx == null ? null : (
              <span
                key={`${idx}-${slot}-${i}`}
                aria-hidden={slot === 0}
                className={cn(
                  PILL_TEXT,
                  "col-start-1 row-start-1 inline-flex items-center gap-[0.3em] px-[0.42em] text-foreground",
                  slot === 0 ? "pill-word-out" : prev != null && "pill-word-in"
                )}
              >
                <span className="size-[0.32em] shrink-0 rounded-full" style={{ background: ROTATING_WORDS[idx].dot }} />
                {ROTATING_WORDS[idx].word}
              </span>
            )
          )}
        </span>
      </span>
      <span>.</span>
    </span>
  );
}

/** Floating glass widgets from the app, drifting around the headline on
 * wide screens — the page's personality, and a preview of the product. */
function HeroOrnaments() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 hidden h-[760px] xl:block" aria-hidden="true">
      <div className="hero-float glass absolute left-[6%] top-[150px] w-56 -rotate-6 rounded-2xl p-3.5 text-left shadow-[var(--shadow-lg)]" style={{ animationDelay: "-1s" }}>
        <div className="flex items-center gap-2 text-[11px] font-semibold text-danger">
          <Flame className="size-3.5" /> Due today
        </div>
        <p className="mt-1.5 text-[13.5px] font-semibold text-foreground">Lab Report 3</p>
        <p className="text-[11.5px] text-foreground-muted">PHYS 140 · 11:59 PM</p>
      </div>

      <div className="hero-float glass absolute left-[13%] top-[420px] flex w-[76px] rotate-3 flex-col items-center rounded-2xl py-2.5 shadow-[var(--shadow-lg)]" style={{ animationDelay: "-3s" }}>
        <span className="text-[11px] font-bold uppercase tracking-wider text-danger">Tue</span>
        <span className="text-[30px] font-bold leading-none tracking-tight text-foreground">29</span>
      </div>

      <div className="hero-float glass absolute right-[7%] top-[140px] flex items-center gap-2.5 rounded-2xl px-3.5 py-3 rotate-6 shadow-[var(--shadow-lg)]" style={{ animationDelay: "-2s" }}>
        <span className="flex size-9 items-center justify-center rounded-xl bg-[#8b5cf6] text-white">
          <GraduationCap className="size-5" />
        </span>
        <div className="text-left">
          <p className="text-[13.5px] font-semibold text-foreground">A · 96%</p>
          <p className="text-[11.5px] text-foreground-muted">Calculus BC</p>
        </div>
      </div>

      <div className="hero-float glass absolute right-[11%] top-[410px] flex items-center gap-2.5 rounded-full py-2 pl-2 pr-4 -rotate-3 shadow-[var(--shadow-lg)]" style={{ animationDelay: "-4.5s" }}>
        <span className="flex size-7 items-center justify-center rounded-full bg-[#16a34a] text-white">
          <CheckCircle2 className="size-4" />
        </span>
        <p className="text-[13px] font-semibold text-foreground">Submitted to Canvas</p>
      </div>
    </div>
  );
}

const VALUE_PROPS = ["Free, no catch", "2-minute setup", "No credit card"];

export function LandingHero() {
  return (
    <section className="relative isolate overflow-hidden px-5 pb-24 pt-16 sm:px-6 md:pt-24">
      <div className="hero-dots pointer-events-none absolute inset-x-0 top-0 -z-10 h-[820px]" aria-hidden="true" />
      <HeroOrnaments />
      {/* Purely decorative — independent of the signed-in scene preference,
          this is what gives the marketing page its own liquid-glass depth
          before anyone's connected anything to blur. */}


      <div className="relative mx-auto max-w-6xl text-center">
        <div
          className="animate-hero-fade-up mx-auto mb-8 inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3.5 py-1.5 text-[13px] font-medium text-foreground-muted shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        >
          <Sparkles className="size-3 text-accent" /> Built for students who use Canvas every day
        </div>
        <h1
          className="animate-hero-fade-up text-[clamp(42px,9vw,88px)] font-bold leading-[1.02] tracking-[-0.045em] text-foreground"
          style={{ animationDelay: "80ms" }}
        >
          {/* Two fixed lines, not one reflowing one — "Your Canvas,
              actually" never moves regardless of which word (or how wide
              its pill) is showing below it. */}
          <span className="block lg:whitespace-nowrap">Your Canvas, actually</span>
          <span className="block">
            <RotatingWord />
          </span>
        </h1>
        <p
          className="animate-hero-fade-up mx-auto mt-7 max-w-xl text-balance text-[17px] leading-relaxed text-foreground-muted md:text-[19px]"
          style={{ animationDelay: "160ms" }}
        >
          Docket connects to Canvas and turns your assignments into a calm, intelligent planner —
          accurate due dates, real priorities, and a workload you can actually see coming.
        </p>
        <div
          className="animate-hero-fade-up mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"
          style={{ animationDelay: "240ms" }}
        >
          <Button size="lg" asChild>
            <Link href="/signup">
              Get started free <ArrowRight />
            </Link>
          </Button>
          <Button size="lg" variant="secondary" asChild>
            <Link href="/login">Log in</Link>
          </Button>
        </div>
        <div
          className="animate-hero-fade-up mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-[13px] font-medium text-foreground-muted"
          style={{ animationDelay: "320ms" }}
        >
          {VALUE_PROPS.map((v) => (
            <span key={v} className="flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-success" /> {v}
            </span>
          ))}
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.7, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
        data-scene="ocean"
        className="relative isolate mx-auto mt-16 max-w-5xl overflow-hidden rounded-[28px] px-4 pb-10 pt-12 shadow-[0_30px_80px_-30px_rgba(15,40,60,0.45)] ring-1 ring-black/5 sm:px-10 md:mt-20 md:px-16 md:pb-16 md:pt-20"
      >
        <StaticScene scene="ocean" />
        <div className="relative mx-auto max-w-4xl">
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
        </div>
      </motion.div>
    </section>
  );
}
