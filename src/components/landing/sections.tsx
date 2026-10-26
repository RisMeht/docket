"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { ArrowRight, BookOpen, CalendarDays, CalendarRange, Mail, Apple, Plus, Sun, Moon, Check } from "@/components/icons";
import Image from "next/image";
import { sceneAsset } from "@/lib/theme-scenes";
import { DeskScene, QuestionBubbles, Sparkle, SpotEyes, SpotPencil, SpotPlug } from "@/components/landing/art";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Rises into view once, as it scrolls in. */
export function Reveal({ children, className, delay = 0, style }: { children: React.ReactNode; className?: string; delay?: number; style?: React.CSSProperties }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      style={style}
      initial={reduce ? false : { opacity: 0.82, transform: "translateY(10px)" }}
      whileInView={{ opacity: 1, transform: "translateY(0)" }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.8, delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const INTEGRATIONS = [
  { icon: BookOpen, label: "Canvas" },
  { icon: CalendarDays, label: "Google Calendar" },
  { icon: Mail, label: "Outlook" },
  { icon: Apple, label: "Apple Calendar" },
  { icon: CalendarRange, label: "Any iCal link" },
];

export function LandingIntegrations() {
  return (
    <section className="px-5 pb-28 pt-6 sm:px-6">
      <p className="text-center text-[13px] font-medium text-[#1d1d1f]/45">Works with Canvas and the calendars you already use</p>
      <div className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center justify-center gap-x-10 gap-y-4">
        {INTEGRATIONS.map(({ icon: Icon, label }) => (
          <span key={label} className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-[#1d1d1f]/40 transition-colors hover:text-[#1d1d1f]/80">
            <Icon className="size-5" />
            {label}
          </span>
        ))}
      </div>
    </section>
  );
}

/* ---------- Statement: words light up as you scroll (Apple style) ---------- */

const STATEMENT =
  "Canvas has everything your teachers post. It just hides it across a dozen pages. Docket puts it in one list, in order, so you always know what's next.";

function Word({ word, progress, range }: { word: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.3, 1]);
  const reduce = useReducedMotion();
  return (
    <motion.span style={{ opacity: reduce ? 1 : opacity }} className="inline-block">
      {word}&nbsp;
    </motion.span>
  );
}

export function LandingStatement() {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const words = STATEMENT.split(" ");
  return (
    <section className="px-5 pb-32 sm:px-6">
      <p ref={ref} className="landing-statement mx-auto max-w-4xl text-balance text-[clamp(28px,4.6vw,52px)] font-semibold leading-[1.12] tracking-[-0.035em] text-[#1d1d1f]">
        {words.map((w, i) => (
          <Word key={i} word={w} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} />
        ))}
      </p>
    </section>
  );
}

/* ---------- Steps ---------- */

const STEPS = [
  { title: "Connect Canvas", body: "Find your school, then follow its connection option. A captioned video and clear steps help you along." },
  { title: "See what's due", body: "Every class lands in one list, sorted by day, with missing work up top." },
  { title: "Do the work", body: "Turn things in to Canvas from Docket and check them off as you go." },
];

export function LandingSteps() {
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-28 px-5 pb-32 sm:px-6">
      <Reveal className="mb-14 max-w-2xl">
        <h2 className="text-balance text-[clamp(36px,5.4vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1d1d1f]">
          A clearer start with Canvas.
        </h2>
      </Reveal>
      <div className="grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => {
          const Spot = [SpotPlug, SpotEyes, SpotPencil][i];
          return (
          <Reveal key={s.title} delay={i * 0.08} className="group rounded-[24px] bg-[#f6f5f4] p-8 md:p-10">
            <Spot className="mb-6 size-20 transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] [@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-0.5" />
            <h3 className="text-[22px] font-semibold tracking-[-0.025em] text-[#1d1d1f]">{s.title}</h3>
            <p className="mt-2 text-[16px] leading-relaxed text-[#1d1d1f]/70">{s.body}</p>
          </Reveal>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Themes: Docket's living scenes drifting past ---------- */

const SCENE_TILES = [
  { id: "ocean", label: "Coast" },
  { id: "cedar", label: "Cedar" },
  { id: "sakura", label: "Blossom" },
  { id: "space", label: "Deep Space" },
  { id: "forest", label: "Woodland" },
  { id: "sunset", label: "Dusk" },
  { id: "aurora", label: "Aurora" },
  { id: "paper", label: "Paper" },
  { id: "observatory", label: "Observatory" },
] as const;

export function LandingThemes() {
  const [selected, setSelected] = useState<(typeof SCENE_TILES)[number]>(SCENE_TILES[0]);
  const [dark, setDark] = useState(false);
  return (
    <section id="themes" className="mx-auto max-w-6xl scroll-mt-28 px-5 pb-28 sm:px-6">
      <Reveal className="mb-9 flex items-end justify-between gap-8">
        <div className="max-w-2xl">
          <h2 className="text-balance text-[clamp(36px,5.4vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1d1d1f]">A workspace that feels like yours.</h2>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-[#1d1d1f]/70">A quiet desk, a forest or a little space to think. Pick a scene below and see it in light or dark.</p>
        </div>
        <DeskScene aria-hidden className="hidden w-44 shrink-0 lg:block" />
      </Reveal>
      <div data-ui className="overflow-hidden rounded-[28px] bg-[#f1f3f5]">
        <div className="relative isolate flex min-h-[360px] flex-col justify-between gap-8 overflow-hidden p-5 sm:min-h-[420px] sm:p-8">
          <Image key={`${selected.id}-${dark}`} src={sceneAsset(selected.id, dark ? "dark" : "light")} alt={`${selected.label} in ${dark ? "dark" : "light"} mode`} fill sizes="(min-width: 1152px) 1100px, 100vw" className="-z-10 object-cover" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="rounded-full bg-white/90 px-4 py-2 text-[14px] font-semibold text-[#1d1d1f]">{selected.label}</p>
            <div className="flex rounded-full bg-white/90 p-1 text-[#1d1d1f]" role="group" aria-label="Preview brightness">
              {[false, true].map(value => <button key={String(value)} onClick={() => setDark(value)} aria-pressed={dark === value} className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-[13px] font-semibold ${dark === value ? "bg-[#1d1d1f] text-white" : "text-[#1d1d1f]/65"}`}>{value ? <Moon className="size-4" /> : <Sun className="size-4" />}{value ? "Dark" : "Light"}</button>)}
            </div>
          </div>
          <div className={`mx-auto w-full max-w-lg rounded-[24px] p-5 shadow-[0_20px_50px_-25px_rgba(0,0,0,.4)] ring-1 ring-white/30 backdrop-blur-xl sm:p-6 ${dark ? "bg-[#171d26]/90 text-white" : "bg-white/90 text-[#1d1d1f]"}`}>
            <p className="text-[13px] opacity-65">Your space to focus</p>
            <p className="mt-1 text-[26px] font-semibold leading-tight tracking-[-.03em] sm:text-[30px]">A little clearer, every day.</p>
            <div className="mt-5 space-y-3">
              {["Finish the history reflection", "Read a chapter, then take a break"].map((title, i) => <div key={title} className="flex items-center gap-3 text-[14px]"><span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-full ${i === 0 ? "bg-[#287c50] text-white" : "border border-current opacity-50"}`}>{i === 0 && <Check className="size-3.5" />}</span><span className={i === 0 ? "opacity-55 line-through" : ""}>{title}</span></div>)}
            </div>
          </div>
          <p className="self-end rounded-full bg-black/55 px-3 py-1 text-[12px] text-white">Sample preview</p>
        </div>
        <div className="flex gap-3 overflow-x-auto p-4 sm:p-5" role="group" aria-label="Choose a theme preview">
          {SCENE_TILES.map(tile => <button key={tile.id} onClick={() => setSelected(tile)} aria-pressed={selected.id === tile.id} className={`min-w-[112px] shrink-0 rounded-[16px] p-1.5 text-left outline-offset-2 transition-colors sm:min-w-[128px] ${selected.id === tile.id ? "bg-[#1d1d1f] text-white" : "text-[#1d1d1f] hover:bg-black/5"}`}>
            <span className="relative block h-16 overflow-hidden rounded-[11px] sm:h-20"><Image src={sceneAsset(tile.id, dark ? "dark" : "light")} alt="" fill sizes="128px" className="object-cover" /></span>
            <span className="mt-1.5 flex min-h-8 items-center justify-between gap-2 px-1 text-[13px] font-semibold">{tile.label}{selected.id === tile.id && <Check className="size-3.5" />}</span>
          </button>)}
        </div>
      </div>
      <p className="mt-4 text-[14px] leading-relaxed text-[#1d1d1f]/65">Inside Docket, adjust the glass, colour, spacing and motion, or use your own photo. Your preview here won’t change your account.</p>
    </section>
  );
}

/* ---------- FAQ with smooth open/close ---------- */

export function LandingFaq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="mx-auto grid max-w-6xl scroll-mt-28 gap-10 px-5 pb-32 sm:px-6 md:grid-cols-[1fr_1.4fr]">
      <Reveal>
        <h2 className="text-[clamp(36px,5.4vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1d1d1f]">Questions</h2>
        <QuestionBubbles className="mt-10 hidden w-[240px] md:block" />
      </Reveal>
      <div className="divide-y divide-black/[0.08] border-y border-black/[0.08]">
        {items.map((f, i) => {
          const on = open === i;
          return (
            <div key={f.q}>
              <button onClick={() => setOpen(on ? null : i)} className="flex w-full items-center justify-between gap-6 py-6 text-left" aria-expanded={on}>
                <span className="text-[18px] font-semibold tracking-[-0.015em] text-[#1d1d1f]">{f.q}</span>
                <motion.span animate={{ rotate: on ? 45 : 0 }} transition={{ duration: 0.35, ease: EASE }} className="flex size-8 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-[#1d1d1f]">
                  <Plus className="size-4" />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {on && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.4, ease: EASE }}
                    className="overflow-hidden"
                  >
                    <p className="max-w-xl pb-6 text-[16px] leading-relaxed text-[#1d1d1f]/60">{f.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Closing: a dark, full-width call to action ---------- */

export function LandingCta() {
  return (
    <section className="px-3 pb-3 sm:px-4 sm:pb-4">
      <div className="relative isolate overflow-hidden rounded-[32px] bg-[#f6f5f4] px-6 pb-0 pt-24 text-center md:pt-28">
        <Reveal>
          <h2 className="mx-auto max-w-4xl text-balance text-[clamp(44px,7vw,96px)] font-semibold leading-[0.98] tracking-[-0.045em] text-[#101114]">
            Make room for tomorrow.
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-balance text-[18px] leading-relaxed text-[#101114]/70">
            Free for students. Bring your classes, find your next step, and make a little room for the rest of your day.
          </p>
          <div className="mt-10 flex justify-center">
            <Link
              href="/signup"
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#101114] pl-6 pr-5 text-[16px] font-semibold text-white transition-[background-color,scale] duration-150 hover:bg-black active:scale-[0.97]"
            >
              Get started, it&apos;s free
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </Reveal>
        {/* Tonight, at the desk. */}
        <Reveal delay={0.15} className="relative mx-auto mt-14 max-w-[560px]">
          <DeskScene className="w-full" />
          <Sparkle className="absolute -left-6 top-6 w-8" />
          <Sparkle className="absolute right-4 top-0 w-5" color="#4c7eff" />
        </Reveal>
      </div>
    </section>
  );
}
