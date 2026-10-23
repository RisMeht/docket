"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { ArrowRight, BookOpen, CalendarDays, CalendarRange, Mail, Apple, Plus } from "@/components/icons";
import { StaticScene } from "@/components/scene-background";
import { DeskScene, QuestionBubbles, Sparkle, SpotEyes, SpotPencil, SpotPlug } from "@/components/landing/art";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Rises into view once, as it scrolls in. */
export function Reveal({ children, className, delay = 0, style }: { children: React.ReactNode; className?: string; delay?: number; style?: React.CSSProperties }) {
  return (
    <motion.div
      style={style}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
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
  const opacity = useTransform(progress, range, [0.14, 1]);
  return (
    <motion.span style={{ opacity }} className="inline-block">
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
      <p ref={ref} className="mx-auto max-w-4xl text-balance text-[clamp(28px,4.6vw,52px)] font-semibold leading-[1.12] tracking-[-0.035em] text-[#1d1d1f]">
        {words.map((w, i) => (
          <Word key={i} word={w} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} />
        ))}
      </p>
    </section>
  );
}

/* ---------- Steps ---------- */

const STEPS = [
  { title: "Connect Canvas", body: "Type your school's name, paste an access token. Docket shows you exactly where to get it." },
  { title: "See what's due", body: "Every class lands in one list, sorted by day, with missing work up top." },
  { title: "Do the work", body: "Turn things in to Canvas from Docket and check them off as you go." },
];

export function LandingSteps() {
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-28 px-5 pb-32 sm:px-6">
      <Reveal className="mb-14 max-w-2xl">
        <h2 className="text-balance text-[clamp(36px,5.4vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1d1d1f]">
          Set up in about two minutes.
        </h2>
      </Reveal>
      <div className="grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => {
          const Spot = [SpotPlug, SpotEyes, SpotPencil][i];
          return (
          <Reveal key={s.title} delay={i * 0.08} className="group rounded-[24px] bg-[#f6f5f4] p-8 md:p-10">
            <Spot className="mb-6 size-20 transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:-translate-y-1 group-hover:rotate-[-4deg]" />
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
  { id: "dragon", label: "Ember" },
  { id: "sakura", label: "Blossom" },
  { id: "space", label: "Deep Space" },
  { id: "forest", label: "Woodland" },
  { id: "sunset", label: "Dusk" },
  { id: "aurora", label: "Aurora" },
  { id: "dino", label: "Mesozoic" },
  { id: "beach", label: "Sol" },
] as const;

export function LandingThemes() {
  const tiles = [...SCENE_TILES, ...SCENE_TILES];
  return (
    <section id="themes" className="scroll-mt-28 overflow-hidden pb-32">
      <Reveal className="mx-auto mb-12 max-w-6xl px-5 sm:px-6">
        <h2 className="max-w-2xl text-balance text-[clamp(36px,5.4vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1d1d1f]">
          A workspace that feels like yours.
        </h2>
        <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-[#1d1d1f]/60">
          Choose an atmosphere, tune its colour and motion, or make a background from a photo. The same glass surfaces adapt to light and dark.
        </p>
      </Reveal>
      <div className="landing-marquee flex w-max gap-5 px-5">
        {tiles.map((t, i) => (
          <div
            key={`${t.id}-${i}`}
            data-scene={t.id}
            className="relative isolate h-[240px] w-[340px] shrink-0 overflow-hidden rounded-[22px] shadow-[0_24px_60px_-30px_rgba(15,23,42,0.46)] ring-1 ring-black/[0.08] sm:h-[280px] sm:w-[400px]"
          >
            <StaticScene scene={t.id} />
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 to-transparent" />
            <span className="absolute bottom-4 left-4 rounded-full border border-white/35 bg-black/20 px-3.5 py-1.5 text-[13px] font-semibold text-white shadow-sm backdrop-blur-xl">
              {t.label}
            </span>
          </div>
        ))}
      </div>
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
            Try it with your own classes.
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-balance text-[18px] leading-relaxed text-[#101114]/70">
            Free, and set up before your next class starts. You have <TonightClock /> until 11:59 tonight.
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

/** Time left until 11:59 PM where the visitor is: the deadline every
 * student knows. Blank until it mounts so the server and browser agree. */
function TonightClock() {
  const [left, setLeft] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const due = new Date(now);
      due.setHours(23, 59, 0, 0);
      if (due <= now) due.setDate(due.getDate() + 1);
      const s = Math.floor((due.getTime() - now.getTime()) / 1000);
      const p = (n: number) => String(n).padStart(2, "0");
      setLeft(`${Math.floor(s / 3600)}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  return <span className="font-semibold tabular-nums text-[#101114]">{left ?? "a few hours"}</span>;
}
