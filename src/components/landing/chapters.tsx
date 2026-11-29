"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { motion, useInView, useMotionTemplate, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import { ArrowRight, Bell, BookOpen, CalendarDays, Check, CheckCircle2, FileText, GraduationCap, ListChecks, Loader2, Mail, MessageSquare, Play, Search, Sparkles, Star, Target, Upload } from "@/components/icons";
import { HeroProductVideo } from "@/components/landing/hero-video";
import { FilmPoster, openFilm } from "@/components/landing/film-player";
import { useLandingMotion, useLandingSequence } from "@/components/landing/landing-motion";
import { ConnectDemo } from "@/components/onboarding/connect-demo";
import { DocketMark } from "@/components/logo";
import { cn } from "@/lib/utils";

/*
 * The landing page, in liquid glass. Soft colour drifts behind everything
 * and the things that float (nav, product window, tiles, notifications,
 * the FAQ list, the school finder) are panes of glass that catch it. One
 * night chapter in the middle shows the same glass in the dark. Every demo
 * is a real piece of Docket or a faithful miniature of one.
 */

/** Parts of a section rise in one after another the first time it's seen. */
function Rise({ children, className, delay = 0, onPointerMove }: { children: ReactNode; className?: string; delay?: number; onPointerMove?: (e: PointerEvent<HTMLDivElement>) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.15 });
  return <div ref={ref} onPointerMove={onPointerMove} className={cn("lp-rise", seen && "is-in", className)} style={{ "--rise-delay": `${delay}ms` } as CSSProperties}>{children}</div>;
}

/** Light follows the pointer across a pane of glass. */
function sheen(e: PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${e.clientX - r.left}px`);
  el.style.setProperty("--my", `${e.clientY - r.top}px`);
}

function SectionHead({ kicker, title, text, center, dark }: { kicker?: string; title: ReactNode; text?: ReactNode; center?: boolean; dark?: boolean }) {
  return (
    <div className={cn("lp-head", center && "is-center", dark && "is-dark")}>
      {kicker && <Rise><p className="lp-kicker">{kicker}</p></Rise>}
      <Rise delay={kicker ? 50 : 0}><h2 className="lp-h2">{title}</h2></Rise>
      {text && <Rise delay={110}><p className="lp-sub">{text}</p></Rise>}
    </div>
  );
}

/** The colour the glass bends. Sits behind the hero and the close. */
export function LandingAurora() {
  return <div className="lp-aurora" aria-hidden><span className="lp-blob lp-blob-1" /><span className="lp-blob lp-blob-2" /><span className="lp-blob lp-blob-3" /><span className="lp-blob lp-blob-4" /></div>;
}

/* Nav: one floating capsule of glass ------------------------------------- */

const SECTIONS = [["features", "Features"], ["connect", "How it works"], ["canvas", "Canvas"], ["faq", "FAQ"]] as const;

export function LandingTopNav() {
  const [scrolled, setScrolled] = useState(false);
  // Over the night chapter the capsule turns to dark glass so it stays readable.
  const [night, setNight] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    const on = () => {
      setScrolled(window.scrollY > 24);
      const dark = document.querySelector(".lp-dark")?.getBoundingClientRect();
      setNight(!!dark && dark.top < 40 && dark.bottom > 40);
      // The section crossing the middle of the screen is the one you're on.
      const mid = window.innerHeight / 2;
      const hit = SECTIONS.find(([id]) => { const r = document.getElementById(id)?.getBoundingClientRect(); return !!r && r.top < mid && r.bottom > mid; });
      setCurrent(hit?.[0] ?? null);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={cn("lp-nav", scrolled && "is-scrolled")}>
      <div className={cn("lp-nav-in lg", night && "lg-dark is-night")} onPointerMove={sheen}>
        <Link href="/" className="lp-wordmark" aria-label="Docket home"><DocketMark size={24} /> Docket</Link>
        <nav className="lp-nav-links" aria-label="Sections">
          {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={current === id ? "true" : undefined}>{label}</a>)}
        </nav>
        <div className="lp-nav-end">
          <Link href="/login" className="lp-nav-login">Log in</Link>
          <Link href="/signup" className="lp-btn lp-btn-blue lp-btn-sm">Get Docket</Link>
        </div>
      </div>
    </header>
  );
}

/* Hero: the capsule headline, then the real app in a pane of glass ------- */

const WORDS = [
  { text: "in order", bg: "rgb(214 232 255 / .85)", fg: "#1662ac", dot: "#1b76d0", glow: "rgb(30 100 200 / .35)" },
  { text: "on time", bg: "rgb(255 236 206 / .9)", fg: "#a35a00", dot: "#f59e0b", glow: "rgb(200 120 0 / .35)" },
  { text: "sorted", bg: "rgb(214 245 226 / .9)", fg: "#1b7a43", dot: "#22a35a", glow: "rgb(30 150 80 / .35)" },
  { text: "handled", bg: "rgb(253 222 236 / .9)", fg: "#b1286a", dot: "#e5488f", glow: "rgb(200 50 120 / .35)" },
];

function Headline() {
  const { ref, phase } = useLandingSequence([3400, 3400, 3400, 3400]);
  const w = WORDS[phase];
  // The capsule hugs the current word and slides to the next one's width.
  const words = useRef<(HTMLSpanElement | null)[]>([]);
  const [widths, setWidths] = useState<number[]>([]);
  useLayoutEffect(() => {
    const measure = () => setWidths(words.current.map((el) => el?.offsetWidth ?? 0));
    measure();
    void document.fonts?.ready.then(measure);
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  return (
    <div ref={ref}>
      <h1 className="lp-display" aria-label="Your schoolwork, all in order.">
        <span className="block">Your schoolwork,</span>
        <span className="block whitespace-nowrap">
          all{" "}
          <span className="lp-capsule" style={{ backgroundColor: w.bg, "--cap-shadow": w.glow } as CSSProperties} aria-hidden>
            <span className="lp-capsule-dot" style={{ backgroundColor: w.dot }} />
            <span className="lp-capsule-words" style={widths[phase] ? { width: widths[phase] } : undefined}>
              {WORDS.map((x, i) => <span key={x.text} ref={(el) => { words.current[i] = el; }} style={{ color: x.fg }} className={cn(i === phase && "is-on", (phase + WORDS.length - 1) % WORDS.length === i && "is-out")}>{x.text}</span>)}
            </span>
          </span>
          .
        </span>
      </h1>
    </div>
  );
}

export function LandingHeroSection() {
  const { enabled } = useLandingMotion();
  const stage = useRef<HTMLDivElement>(null);
  // Same move as the production page: the window starts on screen, tipped
  // back, and stands up flat as you scroll into it.
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start end", "start 0.2"] });
  const p = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.6 });
  const tilt = useTransform(p, [0, 1], [10, 0]);
  const scale = useTransform(p, [0, 1], [0.94, 1]);
  const transform = useMotionTemplate`perspective(2000px) rotateX(${tilt}deg) scale(${scale})`;
  return (
    <section id="top" className="lp-hero">
      <LandingAurora />
      <div className="lp-wrap relative text-center">
        <Rise><Headline /></Rise>
        <Rise delay={90}><p className="lp-lede">Assignments, grades and teacher updates from Canvas, in one calm planner that knows what to do next.</p></Rise>
        <Rise delay={160} className="lp-hero-ctas">
          <Link href="/signup" className="lp-btn lp-btn-blue">Get Docket free <ArrowRight className="size-4" /></Link>
          <button type="button" onClick={openFilm} className="lp-btn lp-btn-glass lg" onPointerMove={sheen}><Play className="size-4" weight="bold" /> Watch the film</button>
        </Rise>
        <Rise delay={220}><p className="lp-fine">Free for students. Works with any school that uses Canvas.</p></Rise>
      </div>
      <div id="film" ref={stage} className="lp-wrap lp-hero-stage lp-hero-arrive">
        <motion.div style={{ transform: enabled ? transform : "none", transformOrigin: "50% 0%" }} className="lp-window lg" onPointerMove={sheen}>
          <div className="lp-window-screen">
            <div className="lp-window-bar" aria-hidden><span /><span /><span /><em>docketplanner.me/today</em></div>
            <HeroProductVideo />
          </div>
        </motion.div>
        <div aria-hidden className="lp-hero-float lp-hero-float-a lg"><span className="lp-hf-dot" style={{ background: "linear-gradient(180deg,#34c77b,#1f9d5b)" }}><Check className="size-4" weight="bold" /></span><span><b>Turned in</b><small>Cell Respiration Lab · on Canvas</small></span></div>
        <div aria-hidden className="lp-hero-float lp-hero-float-b lg"><span className="lp-hf-dot" style={{ background: "linear-gradient(180deg,#8f7bff,#6a4dff)" }}><Sparkles className="size-4" weight="bold" /></span><span><b>Up next</b><small>Gatsby response, due tomorrow</small></span></div>
        <div aria-hidden className="lp-hero-float lp-hero-float-c lg"><span className="lp-hf-grade">94%</span><span><b>Grade posted</b><small>AP Biology · Lab 3</small></span></div>
      </div>
    </section>
  );
}

/* A band of classes drifting past, where other sites put logos. */
const CLASSES = [
  ["AP Biology", "#22a35a"], ["English 11", "#1b76d0"], ["Calculus BC", "#d9822b"], ["US History", "#8e4ec6"], ["Spanish IV", "#e5484d"],
  ["Chemistry", "#0ea5b7"], ["Robotics", "#5b616e"], ["Studio Art", "#e5488f"], ["Physics C", "#1662ac"], ["Debate", "#a35a00"],
] as const;
export function LandingClasses() {
  const row = CLASSES.map(([c, col]) => <span key={c} className="lp-class lg"><i style={{ background: col }} />{c}</span>);
  return (
    <section className="lp-classes" aria-label="Every class you take, in one place">
      <p>Every class you take, in one place</p>
      <div className="lp-classes-track" aria-hidden><div>{row}{row}</div></div>
    </section>
  );
}

/* Bento of live demos --------------------------------------------------- */

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const CLASS_COLORS = ["#1b76d0", "#e5484d", "#22a35a", "#d9822b", "#8e4ec6", "#0ea5b7"];
const SAMPLE = `AP Bio: Lab 4 write-up, due Friday
English: Gatsby ch. 9 response, due tomorrow
US History: Chapter 14 notes, due today
Calculus: Problem set 3.2, due Monday`;

interface Parsed { cls: string; title: string; offset: number; color: string }

/** "Class: title, due <day>" → a dated item. Lines that don't fit still
 * show up, under Someday, so nothing typed is ever lost. */
export function parseCanvasLines(text: string, today = new Date().getDay()): Parsed[] {
  const colors = new Map<string, string>();
  return text.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
    const m = line.match(/^([^:]{1,40}):\s*(.+?)(?:,?\s+due\s+(.+))?$/i);
    const cls = (m?.[1] ?? "Class").trim();
    const title = (m?.[2] ?? line).trim();
    const when = (m?.[3] ?? "").trim().toLowerCase();
    let offset = 99;
    if (/^(today|tonight)/.test(when)) offset = 0;
    else if (/^tomorrow/.test(when)) offset = 1;
    else {
      const day = DAY_NAMES.findIndex((d) => when.startsWith(d.slice(0, 3)));
      if (day >= 0) offset = ((day - today + 7) % 7) || 7;
    }
    if (!colors.has(cls.toLowerCase())) colors.set(cls.toLowerCase(), CLASS_COLORS[colors.size % CLASS_COLORS.length]);
    return { cls, title, offset, color: colors.get(cls.toLowerCase())! };
  }).sort((a, b) => a.offset - b.offset);
}

function dayLabel(offset: number) {
  if (offset === 0) return "Today";
  if (offset === 1) return "Tomorrow";
  if (offset === 99) return "Someday";
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString(undefined, { weekday: "long" });
}


function SorterTile() {
  const [text, setText] = useState(SAMPLE);
  const items = useMemo(() => parseCanvasLines(text), [text]);
  return (
    <div className="lp-sorter">
      <label className="lp-sorter-in lp-pane">
        <span className="lp-tag">Canvas</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} rows={5} aria-label="Type assignments like Canvas lists them" />
        <span className="lp-sorter-hint" aria-hidden>Live. Add a line to try it.</span>
      </label>
      <ul className="lp-sorter-out lp-pane" aria-live="polite">
        <span className="lp-tag lp-tag-blue">Docket</span>
        {items.map((item, i) => {
          const head = i === 0 || items[i - 1].offset !== item.offset;
          return (
            <li key={`${item.title}-${i}`}>
              {head && <p className="lp-mini-day">{dayLabel(item.offset)}</p>}
              <div className="lp-mini-row">
                <span className="lp-mini-box" /><span className="lp-mini-bar" style={{ background: item.color }} />
                <span className="min-w-0 flex-1"><b>{item.title}</b><small>{item.cls}</small></span>
                {item.offset === 0 && <em>Due today</em>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TurnInTile() {
  const { ref, phase } = useLandingSequence([1400, 1800, 3200]);
  return (
    <div ref={ref} className="w-full" role="img" aria-label="A file is sent to Canvas and confirmed as turned in.">
      <div className="lp-mini-card lp-pane">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 h-9 w-[3px] shrink-0 rounded-full bg-[#22a35a]" />
          <div className="min-w-0 flex-1"><b className="block text-[15px]">Cell Respiration Lab</b><small className="text-[12px] text-black/50">AP Biology · Due tomorrow · PDF</small></div>
        </div>
        <div className="mt-4 rounded-[14px] bg-black/[0.035] p-3.5">
          <div className="flex items-center gap-3">
            <FileText className="size-7 shrink-0 text-[#1a6fd8]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold">Lab_Report_Final.pdf</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/[0.07]"><span className="lp-progress block h-full origin-left rounded-full bg-[#1a6fd8]" data-phase={phase} /></div>
            </div>
          </div>
          <p className={cn("mt-3 flex items-center gap-1.5 text-[13px] font-semibold", phase === 2 ? "text-[#1b7a43]" : "text-black/55")}>
            {phase === 2 ? <CheckCircle2 className="size-4" /> : <Upload className="size-4" />}
            {["Ready to turn in", "Sending to Canvas…", "Turned in on Canvas"][phase]}
          </p>
        </div>
      </div>
    </div>
  );
}

const WHY = "Start here. It's due tomorrow and it's worth the most points this week.";
/** Up next: Docket picks what to start and says why, in one line. */
function NextTile() {
  const { ref, phase } = useLandingSequence([900, 3000, 2400]);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (phase !== 1) return;
    let i = 0;
    const t = setInterval(() => { i += 3; setN(Math.min(i, WHY.length)); if (i >= WHY.length) clearInterval(t); }, 36);
    return () => clearInterval(t);
  }, [phase]);
  const shown = phase === 0 ? 0 : phase === 1 ? n : WHY.length;
  return (
    <div ref={ref} className="lp-next-stack">
    <div className="lp-next lp-pane" aria-label={`Up next: Gatsby chapter 9 response. ${WHY}`}>
      <div className="lp-next-top"><span>Up next · English 11</span><span>Due tomorrow</span></div>
      <h4>Gatsby ch. 9 response</h4>
      <div className="lp-next-why"><Sparkles className="size-4" weight="bold" /><p>{WHY.slice(0, shown)}{phase === 1 && shown < WHY.length && <i className="lp-caret" />}</p></div>
      <div className="lp-next-go"><span className={cn(phase === 2 && "is-press")}>Start <ArrowRight className="size-3.5" /></span></div>
    </div>
    <div className="lp-then" aria-label="Then: Problem set 3.2, due Monday. Lab 4 write-up, due Friday.">
      <p>Then</p>
      <div><i style={{ background: "#d9822b" }} /><b>Problem set 3.2</b><small>Monday</small></div>
      <div style={{ animationDelay: "80ms" }}><i style={{ background: "#22a35a" }} /><b>Lab 4 write-up</b><small>Friday</small></div>
    </div>
    </div>
  );
}

function GradesTile() {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.4 });
  const rows = [{ c: "AP Biology", g: 94, col: "#22a35a", d: "+2 this week" }, { c: "English 11", g: 88, col: "#1b76d0", d: "" }, { c: "Calculus BC", g: 91, col: "#d9822b", d: "+1" }];
  return (
    <div ref={ref} className="lp-grades" aria-label="Grades: AP Biology 94%, English 11 88%, Calculus BC 91%.">
      {rows.map((r, i) => (
        <div key={r.c} className="lp-grade lp-pane">
          <svg viewBox="0 0 44 44" aria-hidden><circle cx="22" cy="22" r="18" /><circle cx="22" cy="22" r="18" pathLength={100} style={{ stroke: r.col, strokeDashoffset: seen ? 100 - r.g : 100, transitionDelay: `${i * 140}ms` }} /></svg>
          <span><b>{r.g}%</b><small>{r.c}</small></span>
          {r.d && <em>{r.d}</em>}
        </div>
      ))}
    </div>
  );
}

const ANSWER = "You have 3 things due tomorrow. Start with the Gatsby response, it's worth the most.";
function AskTile() {
  const { ref, phase } = useLandingSequence([900, 2600, 2800]);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (phase !== 1) return;
    let i = 0;
    const t = setInterval(() => { i += 3; setN(Math.min(i, ANSWER.length)); if (i >= ANSWER.length) clearInterval(t); }, 40);
    return () => { clearInterval(t); };
  }, [phase]);
  const shown = phase === 0 ? 0 : phase === 1 ? n : ANSWER.length;
  return (
    <div ref={ref} className="lp-ask" aria-label={`Ask Docket: What's due tomorrow? ${ANSWER}`}>
      <p className="lp-ask-q">What&apos;s due tomorrow?</p>
      <div className="lp-ask-a"><span className="lp-orb" aria-hidden /><p className="lp-pane">{ANSWER.slice(0, shown)}{phase === 1 && shown < ANSWER.length && <i className="lp-caret" />}</p></div>
    </div>
  );
}

function Tile({ title, text, children, className, delay, icon, tint }: { title: string; text: string; children: ReactNode; className?: string; delay?: number; icon: ReactNode; tint: string }) {
  return (
    <Rise delay={delay} className={cn("lp-tile lg", className)} onPointerMove={sheen}>
      <div className="lp-tile-copy"><span className="lp-icon" style={{ "--tint": tint } as CSSProperties} aria-hidden>{icon}</span><h3>{title}</h3><p>{text}</p></div>
      <div className="lp-tile-demo">{children}</div>
    </Rise>
  );
}

export function LandingBento() {
  return (
    <section id="features" className="lp-section lp-mesh">
      <div className="lp-wrap">
        <SectionHead kicker="What it does" title="Canvas, finally clear." text="Docket reads every class and lays out your week. Try it: edit a line on the left and watch it sort." />
        <div className="lp-bento">
          <Tile className="lp-span-4" tint="#1a6fd8" icon={<ListChecks weight="bold" />} title="Sorted by when it's due" text="Every class in one list, grouped by day. Type like Canvas, read like Docket."><SorterTile /></Tile>
          <Tile className="lp-span-2" delay={80} tint="#7a5cff" icon={<Target weight="bold" />} title="Knows what's next" text="One pick at the top of Today, and why it comes first."><NextTile /></Tile>
          <Tile className="lp-span-2" tint="#22a35a" icon={<Upload weight="bold" />} title="Turn it in from here" text="Files, text and links go straight to Canvas, with a receipt."><TurnInTile /></Tile>
          <Tile className="lp-span-2" delay={80} tint="#f08a1c" icon={<GraduationCap weight="bold" />} title="Grades that make sense" text="Every class's grade the moment it's posted, and what moved it."><GradesTile /></Tile>
          <Tile className="lp-span-2" delay={160} tint="#e5488f" icon={<Sparkles weight="bold" />} title="Ask Docket" text="Plain questions, straight answers about your own work."><AskTile /></Tile>
        </div>
      </div>
    </section>
  );
}

/* Night chapter: a statement that lights up, then the same glass in the dark */

const STATEMENT = "Docket does the busywork. It reads Canvas for you, sorts every class by what's due and tells you what changed, so you can just do the work.";

function Word({ word, i, n, progress }: { word: string; i: number; n: number; progress: MotionValue<number> }) {
  const opacity = useTransform(progress, [i / n, (i + 1) / n], [0.22, 1]);
  return <motion.span style={{ opacity }}>{word} </motion.span>;
}

function Statement() {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const words = STATEMENT.split(" ");
  return <p ref={ref} className="lp-statement">{words.map((w, i) => <Word key={i} word={w} i={i} n={words.length} progress={scrollYProgress} />)}</p>;
}

function PaletteTile() {
  const { ref, phase } = useLandingSequence([700, 1500, 2600]);
  const typed = ["", "calc", "calc"][phase];
  return (
    <div ref={ref} className="lp-dk-palette" aria-hidden>
      <div className="lp-dk-input"><Search className="size-4 opacity-60" /><span>{typed || <span className="opacity-40">Search everything</span>}{phase === 1 && <i className="lp-caret" />}</span><kbd>⌘K</kbd></div>
      <ul>
        {[["Calculus BC", "Class"], ["Problem set 3.2", "Due Monday"], ["Unit 3 test review", "Material"]].map(([a, b], i) => (
          <li key={a} className={cn(phase > 0 && "is-shown", phase === 2 && i === 1 && "is-active")} style={{ transitionDelay: `${i * 60}ms` }}><b>{a}</b><small>{b}</small></li>
        ))}
      </ul>
    </div>
  );
}

const UPDATES = [
  { who: "Ms. Rivera", what: "posted the essay rubric", tint: "#1b76d0" },
  { who: "Due date moved", what: "Problem Set 7 is now Friday", tint: "#f59e0b" },
  { who: "Grade posted", what: "Lab 3 · 18/20", tint: "#22a35a" },
];
function UpdatesTile() {
  // One arrives, then the next, they rest together, then clear for the loop.
  const { ref, phase } = useLandingSequence([1100, 1100, 2800, 500]);
  return (
    <div ref={ref} className={cn("lp-dk-updates", phase === 3 && "is-clearing")} aria-hidden>
      {UPDATES.map((u, i) => (
        <div key={u.who} className={cn("lp-dk-note", (i <= phase || phase === 3) && "is-shown")}>
          <span className="lp-dk-dot" style={{ background: u.tint }}><Bell className="size-3.5" weight="bold" /></span>
          <span className="min-w-0"><b>{u.who}</b><small>{u.what}</small></span>
        </div>
      ))}
    </div>
  );
}

const SCENES = ["bloom", "silk", "alpenglow", "tide"];
function SceneTile() {
  const { ref, phase } = useLandingSequence([2400, 2400, 2400, 2400]);
  return (
    <div ref={ref} className="lp-dk-scene" aria-hidden>
      {SCENES.map((s, i) => <Image key={s} src={`/themes/${s}-light.webp`} alt="" fill sizes="(max-width: 900px) 90vw, 30vw" className={cn("lp-dk-scene-img", i === phase && "is-on")} />)}
      <div className="lp-dk-glass lg"><b>Good morning, Maya</b><small>12 due this week · 4 done</small></div>
    </div>
  );
}

/* Canvas on one side, Docket on the other, and everything flowing across. */
const FLOW = [
  { label: "Assignments", Icon: BookOpen },
  { label: "Grades", Icon: GraduationCap },
  { label: "Announcements", Icon: MessageSquare },
  { label: "Messages", Icon: Mail },
  { label: "Due dates", Icon: CalendarDays },
  { label: "Files", Icon: FileText },
];
function SyncBeam() {
  return (
    <div className="lp-sync" aria-label="Docket brings assignments, grades, announcements, messages, due dates and files over from Canvas.">
      <div className="lp-sync-node"><span className="lp-sync-canvas lg lg-dark"><GraduationCap className="size-8" weight="bold" /></span><b>Your school&apos;s Canvas</b></div>
      <div className="lp-sync-track" aria-hidden>
        <span className="lp-sync-line" />
        <span className="lp-sync-pulse" />
        {FLOW.map(({ label, Icon }, i) => <span key={label} className="lp-sync-chip" style={{ "--i": i } as CSSProperties}><Icon className="size-3.5" />{label}</span>)}
      </div>
      <div className="lp-sync-node"><span className="lp-sync-docket lg lg-dark"><DocketMark size={44} /></span><b>Docket</b></div>
    </div>
  );
}

function Keycaps() {
  const { ref, phase } = useLandingSequence([1400, 260, 900]);
  return (
    <div ref={ref} className="lp-keys" aria-hidden>
      <kbd className={cn("lg lg-dark", phase >= 1 && "is-down")}>⌘</kbd>
      <kbd className={cn("lg lg-dark", phase === 1 && "is-down")}>K</kbd>
    </div>
  );
}

export function LandingDark() {
  return (
    <section className="lp-dark">
      <div className="lp-wrap">
        <Statement />
        <Rise className="mt-20"><div className="lp-film-frame lg lg-dark"><FilmPoster /></div></Rise>
        <Rise className="mt-24"><SyncBeam /></Rise>
        <Rise className="lp-keys-row"><Keycaps /><div><h3>Press ⌘K anywhere.</h3><p>Jump to any class, assignment, file or page. Or just ask a question.</p></div></Rise>
        <div className="lp-dk-grid">
          <Rise className="lp-dk-tile lg lg-dark" onPointerMove={sheen}><PaletteTile /><h3>Find anything with ⌘K</h3><p>Classes, assignments, files and pages, in one search.</p></Rise>
          <Rise delay={80} className="lp-dk-tile lg lg-dark" onPointerMove={sheen}><UpdatesTile /><h3>Know what changed</h3><p>Teacher posts, new grades and moved due dates, as they happen.</p></Rise>
          <Rise delay={160} className="lp-dk-tile lg lg-dark" onPointerMove={sheen}><SceneTile /><h3>Make it yours</h3><p>Painted scenes behind clear glass, in light or dark.</p></Rise>
        </div>
      </div>
    </section>
  );
}

/* Connect: the real onboarding demo, on one pane of glass --------------- */

export function LandingConnect() {
  return (
    <section id="connect" className="lp-section lp-mesh">
      <div className="lp-wrap">
        <Rise className="lp-connect-card lg" onPointerMove={sheen}>
          <div>
            <SectionHead kicker="Setup" title="Connected in three clicks." text="No codes to copy and no password to share. Drag one button to your bookmarks bar, open Canvas and click it. Docket does the rest." />
            <div className="mt-8"><Link href="/signup" className="lp-btn lp-btn-blue">Connect my Canvas <ArrowRight className="size-4" /></Link></div>
            <p className="lp-fine">On a phone or a locked-down school laptop? A guided setup with video takes about a minute.</p>
          </div>
          <ConnectDemo school="yourschool" />
        </Rise>
      </div>
    </section>
  );
}

/* All of Canvas: a list, and the real screen opens for whichever you point at */

const COVERED = [
  { title: "Assignments and due dates", image: "/landing/today-glass.jpg", w: 1520, h: 1330, alt: "Docket's Today view with this week's assignments grouped by day." },
  { title: "Your week on a calendar", image: "/landing/calendar-week.jpg", w: 2280, h: 1300, alt: "Docket's calendar showing a week of classes and due dates." },
  { title: "Grades and feedback", image: "/landing/grades.jpg", w: 2560, h: 1640, alt: "Docket's grades page with every class's current grade." },
  { title: "Announcements and messages", image: "/landing/inbox.jpg", w: 2560, h: 1640, alt: "Docket's inbox with teacher announcements and messages." },
  { title: "Turning work in", image: "/landing/turn-in.jpg", w: 2560, h: 1640, alt: "Docket's turn-in window sending a file to Canvas." },
  { title: "On your phone, too", image: "/landing/today-phone.jpg", w: 780, h: 1688, alt: "Docket's Today view on a phone." },
];

const DWELL = 4200;
export function LandingCovered() {
  const [active, setActive] = useState(0);
  const [held, setHeld] = useState(false);
  const { enabled } = useLandingMotion();
  const list = useRef<HTMLUListElement>(null);
  const inView = useInView(list, { amount: 0.5 });
  // Walks through the screens on its own, like a product page, until you
  // point at one; then it waits on that one.
  const playing = enabled && inView && !held;
  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => setActive((a) => (a + 1) % COVERED.length), DWELL);
    return () => window.clearTimeout(t);
  }, [playing, active]);
  return (
    <section id="canvas" className="lp-section">
      <div className="lp-wrap lp-covered">
        <div>
          <SectionHead kicker="Everything" title="All of Canvas. None of the clutter." />
          <ul ref={list} className={cn("lp-covered-list", playing && "is-playing")} style={{ "--dwell": `${DWELL}ms` } as CSSProperties} onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}>
            {COVERED.map((c, i) => (
              <li key={c.title}><button type="button" aria-pressed={i === active} onMouseEnter={() => setActive(i)} onFocus={() => { setActive(i); setHeld(true); }} onBlur={() => setHeld(false)} onClick={() => setActive(i)}>{c.title}<ArrowRight className="size-5" /><span className="lp-covered-bar" aria-hidden><i key={`${active}-${playing}`} /></span></button></li>
            ))}
          </ul>
        </div>
        <div className="lp-covered-frame lg" onPointerMove={sheen}>
          <div className="lp-covered-shot">
            {COVERED.map((c, i) => (
              <figure key={c.title} className={cn("lp-shutter", c.h > c.w && "is-tall", i === active && "is-on", !enabled && "is-still")} aria-hidden={i !== active}>
                <Image src={c.image} alt={c.alt} width={c.w} height={c.h} sizes="(max-width: 900px) 92vw, 54vw" loading="lazy" />
              </figure>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* Questions: one grouped list ------------------------------------------- */

export function LandingQuestions({ items }: { items: { q: string; a: string }[] }) {
  return (
    <section id="faq" className="lp-section lp-mesh">
      <div className="lp-wrap lp-faq">
        <SectionHead kicker="FAQ" title="Questions, answered." />
        <Rise className="lp-faq-list lg">
          {items.map((f, i) => (
            <details key={f.q} name="faq" className="lp-qa" open={i === 0}>
              <summary>{f.q}<span aria-hidden className="lp-plus" /></summary>
              <p>{f.a}</p>
            </details>
          ))}
        </Rise>
      </div>
    </section>
  );
}

/* Closing: the colour again, with a live school finder in glass ---------- */

interface Hit { name: string; domain: string; verified: boolean | null }

export function LandingClose() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<{ q: string; list: Hit[] } | null>(null);
  const [picked, setPicked] = useState<Hit | null>(null);
  const query = q.trim();
  const loading = query.length >= 2 && hits?.q !== query && !picked;
  useEffect(() => {
    if (query.length < 2 || picked) return;
    const c = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/canvas/schools?q=${encodeURIComponent(query)}`, { signal: c.signal }).then((r) => r.json())
        .then((d) => setHits({ q: query, list: (d.results ?? []).filter((h: Hit) => h.verified !== false).slice(0, 3) }))
        .catch(() => { if (!c.signal.aborted) setHits({ q: query, list: [] }); });
    }, 300);
    return () => { clearTimeout(t); c.abort(); };
  }, [query, picked]);

  function start() {
    try { if (picked) localStorage.setItem("docket-school", picked.domain); } catch { /* fine */ }
    router.push("/signup");
  }

  return (
    <section className="lp-close">
      <LandingAurora />
      <div className="lp-wrap lp-close-in">
        <Rise><span className="lp-close-mark lg"><DocketMark size={60} /></span></Rise>
        <Rise delay={60}><h2 className="lp-h2 mt-8">Start this week.</h2></Rise>
        <Rise delay={120}><p className="lp-sub mx-auto">Find your school, make an account, click once on Canvas.</p></Rise>
        <Rise delay={180} className="lp-finder lg" onPointerMove={sheen}>
          <div className="lp-finder-field">
            <Search className="lp-finder-icon size-[18px]" />
            <input value={picked ? picked.name : q} onChange={(e) => { setPicked(null); setQ(e.target.value); }} placeholder="Find your school" aria-label="School name" autoComplete="off" />
            <button type="button" onClick={start} className="lp-btn lp-btn-blue lp-btn-sm lp-finder-go">{picked ? "Start" : "Get Docket free"} <ArrowRight className="size-4" /></button>
          </div>
          <div className="lp-finder-results" aria-live="polite">
            {picked ? <p className="flex items-center justify-center gap-2 font-semibold text-[#1b7a43]"><Check className="size-4" weight="bold" /> Docket works with {picked.domain}</p>
              : loading ? <p className="flex items-center justify-center gap-2 text-black/50"><Loader2 className="size-4 animate-spin" /> Looking…</p>
              : hits && hits.q === query ? (hits.list.length ? <ul>{hits.list.map((h) => <li key={h.domain}><button type="button" onClick={() => setPicked(h)}><b>{h.name}</b><span>{h.domain}</span></button></li>)}</ul>
                : <p className="text-black/50">No match yet. You can paste your Canvas link after signing up.</p>)
              : <p className="flex items-center justify-center gap-2 text-black/50"><Star className="size-4" /> Free, and made by a student.</p>}
          </div>
        </Rise>
      </div>
    </section>
  );
}
