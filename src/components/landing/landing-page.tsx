"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { DateTime } from "luxon";
import { DocketWordmark } from "@/components/logo";
import { ArrowRight, Check, Flag } from "@/components/icons";
import { parseTask } from "@/lib/parse-task";
import { cn } from "@/lib/utils";
import { FAQ } from "@/components/landing/faq";

/*
 * The landing page as a split stage: the left half reads like a calm column,
 * the right half holds real screenshots of Docket that change as each part
 * of the app is described. Class colours (the stripe on every Docket row)
 * are the page's one ornament.
 */

const EASE = [0.23, 1, 0.32, 1] as const;
const CLASS_COLORS = ["#34d399", "#4c7eff", "#f5a524", "#f2777a", "#22b8cf"];

const WORDS = [
  { text: "sorted", bg: "#e5f5e6", fg: "#2c6e33" },
  { text: "on time", bg: "#e2f1ff", fg: "#0a5cad" },
  { text: "handled", bg: "#fff0dc", fg: "#9a5205" },
  { text: "in order", bg: "#ffe9e7", fg: "#a3302a" },
];

const CHAPTERS = [
  {
    id: "today",
    img: "/landing/today.jpg",
    alt: "Docket's Today page: a greeting, what's due this week sorted by day, the next assignment with time left, and missing work on the side.",
    title: "Today, sorted.",
    body: "Open Docket and the week is already laid out: what's due, by day, from every class.",
    points: ["Missing work sits on top, where you can't miss it", "Up next shows the soonest thing and how long you have", "Check something off and the list keeps up", "Your own tasks live beside your assignments"],
  },
  {
    id: "turn-in",
    img: "/landing/turn-in.jpg",
    alt: "An assignment open in Docket with its instructions on the left and a Turn it in panel on the right.",
    title: "Turn it in here.",
    body: "Every assignment opens in one window: the instructions, the due date and a place to hand it in.",
    points: ["Upload files, a link or typed work", "Photos of a worksheet become one PDF", "Drafts save as you type", "It goes straight to Canvas"],
  },
  {
    id: "grades",
    img: "/landing/grades.jpg",
    alt: "Docket's Grades page showing each class's current grade and recent scores.",
    title: "Know where you stand.",
    body: "Every class's grade in one place, weighted the way your teacher weights it.",
    points: ["Try a what-if score before the test", "See rubric feedback next to the score", "Work out what you need on the final"],
  },
  {
    id: "inbox",
    img: "/landing/inbox.jpg",
    alt: "Docket's Inbox with teacher announcements and messages, unread ones marked, and one announcement open.",
    title: "Hear from teachers first.",
    body: "Announcements, messages and comments on your work arrive in one Inbox, newest first.",
    points: ["Unread posts are marked, so nothing slips by", "Reply to a teacher without opening Canvas", "A heads-up on your phone when something new lands"],
  },
  {
    id: "yours",
    img: "/landing/today-forest.jpg",
    alt: "Docket's Today page set over an illustrated forest scene.",
    title: "Make it yours.",
    body: "Pick a scene to work in, from a forest at dawn to deep space, or keep it plain.",
    points: ["Light and dark, on every scene", "Streaks and a weekly league, if you want them", "Works on your phone and installs like an app"],
  },
];

/* ------------------------------------------------------------------ bits */

/** Parts of a section rise in one after another as it arrives. */
function Rise({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.7, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/** The class-colour stripe from every Docket row, as a band. */
function Stripe({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("flex h-14 gap-[10px] overflow-hidden", className)}>
      {Array.from({ length: 110 }, (_, i) => (
        <span key={i} className="block h-full w-[6px] shrink-0 rounded-full" style={{ background: CLASS_COLORS[i % CLASS_COLORS.length] }} />
      ))}
    </div>
  );
}

function CyclingWord() {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((v) => (v + 1) % WORDS.length), 2600);
    return () => clearInterval(t);
  }, [reduce]);
  return (
    <span className="relative inline-grid overflow-hidden rounded-[0.18em] px-[0.16em] align-baseline transition-colors duration-500" style={{ backgroundColor: WORDS[i].bg }}>
      {WORDS.map((w, k) => (
        <span
          key={w.text}
          aria-hidden={k !== i}
          className="col-start-1 row-start-1 whitespace-nowrap transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]"
          style={{ color: w.fg, opacity: k === i ? 1 : 0, transform: k === i ? "translateY(0)" : (k - i + WORDS.length) % WORDS.length === 1 ? "translateY(100%)" : "translateY(-100%)" }}
        >
          {w.text}
        </span>
      ))}
    </span>
  );
}

function PrimaryButton({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("group inline-flex h-12 items-center gap-2 rounded-full bg-[#101114] px-6 text-[17px] font-semibold text-white transition-[background-color,scale] duration-150 hover:bg-black active:scale-[0.97]", className)}
    >
      {children}
      <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
    </Link>
  );
}

/* ------------------------------------------------------------------ stage */

/** The right half: one screenshot at a time, crossfading as chapters pass.
 * The picture sits on a flat field and runs off its right and bottom edges,
 * like the app continuing past the frame. */
function Stage({ active }: { active: number }) {
  const reduce = useReducedMotion();
  return (
    <div className="relative h-full w-full overflow-hidden rounded-[18px] bg-[#dfe7f2]">
      {CHAPTERS.map((c, i) => (
        <motion.div
          key={c.id}
          className="absolute left-[9%] top-[9%] w-[178%]"
          initial={false}
          animate={{ opacity: i === active ? 1 : 0, scale: i === active ? 1 : 1.015 }}
          transition={{ duration: reduce ? 0 : 0.9, ease: EASE }}
          aria-hidden={i !== active}
        >
          <Image src={c.img} alt={c.alt} width={2560} height={1640} sizes="75vw" priority={i === 0} className="h-auto w-full rounded-tl-[14px]" />
        </motion.div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------- live demo */

const EXAMPLES = ["bio lab report due friday 5pm high priority", "study for calc test thursday 7pm", "email mr hale about the essay tomorrow"];

/** Type a task the way you'd say it; Docket's own parser (the one behind
 * New task) turns it into a row as you type. */
function SortIt() {
  const [text, setText] = useState(EXAMPLES[0]);
  // The parsed date depends on today, so it's only worked out in the browser.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const now = mounted ? (DateTime.now() as DateTime<true>) : null;
  const parsed = now ? parseTask(text, now) : null;
  const due = parsed?.due;
  const when = due ? `${due.hasSame(now!, "day") ? "Today" : due.hasSame(now!.plus({ days: 1 }), "day") ? "Tomorrow" : due.toFormat("ccc, LLL d")}${parsed?.hasTime ? ` · ${due.toFormat("h:mm a")}` : ""}` : "No due date";
  const flag = parsed?.priority ? { high: "#e03e3e", medium: "#d9730d", low: "#4c7eff" }[parsed.priority] : null;

  return (
    <section aria-labelledby="sort-heading" className="mt-[14svh] grid md:grid-cols-2">
      <div className="relative flex min-h-[62svh] flex-col bg-[#101114] px-5 pb-12 pt-[12svh] text-white sm:px-10 md:min-h-[80svh] md:pt-[14svh]">
        <h2 id="sort-heading" className="mb-10 text-[clamp(44px,5.6vw,88px)] font-semibold leading-none tracking-[-0.035em]">
          Say it.
        </h2>

        <label htmlFor="sort-input" className="text-[17px] text-white/70">
          Type a task the way you&apos;d say it.
        </label>
        <textarea
          id="sort-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          spellCheck={false}
          className="mt-4 max-w-[34ch] resize-none bg-transparent text-[clamp(24px,2.4vw,32px)] font-medium leading-snug text-white caret-[#34d399] outline-none placeholder:text-white/40"
          placeholder="essay outline due tomorrow"
        />
        <div className="mt-6 flex flex-wrap gap-2">
          {EXAMPLES.map((e) => (
            <button key={e} type="button" onClick={() => setText(e)} className="rounded-full bg-white/10 px-3.5 py-1.5 text-[14px] text-white/85 transition-[background-color,scale] duration-150 hover:bg-white/15 active:scale-[0.97]">
              {e}
            </button>
          ))}
        </div>
      </div>
      <div className="relative flex min-h-[62svh] flex-col bg-[#f2f4f7] px-5 pb-12 pt-[12svh] sm:px-10 md:min-h-[80svh] md:pt-[14svh]">
        <p aria-hidden className="mb-10 hidden text-[clamp(44px,5.6vw,88px)] md:block font-semibold leading-none tracking-[-0.035em] text-[#101114]">
          Sorted.
        </p>
        <p className="text-[17px] text-[#4b5058]">What Docket makes of it:</p>
        {/* A real Docket row, at true size. */}
        <div data-ui className="mt-4 w-full max-w-[480px] rounded-[16px] bg-white p-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.05),0_8px_24px_-12px_rgba(15,23,42,0.18)]">
          <div className="flex items-center gap-3 rounded-[12px] px-3 py-3">
            <span className="h-9 w-[3px] shrink-0 rounded-full bg-[#34d399]" />
            <span className="size-5 shrink-0 rounded-full border-[1.5px] border-black/25" />
            <span className="min-w-0 flex-1">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={parsed?.title ?? ""} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="block truncate text-[15px] font-medium text-[#101114]">
                  {parsed?.title || "Your task"}
                </motion.span>
              </AnimatePresence>
              <span className="block text-[13px] text-[#5f6368]">{when}</span>
            </span>
            {flag && <Flag className="size-4 shrink-0" style={{ color: flag, fill: flag }} />}
          </div>
        </div>
        <ul className="mt-6 max-w-[42ch] space-y-2 text-[17px] text-[#101114]">
          <li className="flex gap-2.5">
            <Check className="mt-1 size-4 shrink-0 text-[#2f9e5b]" weight="bold" /> The date and time come out of the words.
          </li>
          <li className="flex gap-2.5">
            <Check className="mt-1 size-4 shrink-0 text-[#2f9e5b]" weight="bold" /> &ldquo;High priority&rdquo; becomes a flag.
          </li>
          <li className="flex gap-2.5">
            <Check className="mt-1 size-4 shrink-0 text-[#2f9e5b]" weight="bold" /> It lands on the right day in your week.
          </li>
        </ul>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- the page */

export function LandingPage() {
  const [active, setActive] = useState(0);
  const chapterRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
      },
      { rootMargin: "-45% 0px -45% 0px" }
    );
    chapterRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="min-h-dvh overflow-x-clip bg-[#f6f7f9] text-[#101114] antialiased">
      {/* A plain bar: the name, two links, one action. */}
      <header className="sticky top-0 z-40 bg-[#f6f7f9]/90 backdrop-blur-md">
        <div className="flex h-16 items-center justify-between px-5 sm:px-6">
          <Link href="/" aria-label="Docket home">
            <DocketWordmark size={28} />
          </Link>
          <nav className="flex items-center gap-1 text-[17px]">
            <a href="#how" className="hidden rounded-full px-3.5 py-2 text-[#4b5058] transition-colors hover:text-[#101114] sm:block">
              How it works
            </a>
            <a href="#faq" className="hidden rounded-full px-3.5 py-2 text-[#4b5058] transition-colors hover:text-[#101114] sm:block">
              Questions
            </a>
            <Link href="/login" className="rounded-full px-3.5 py-2 text-[#4b5058] transition-colors hover:text-[#101114]">
              Log in
            </Link>
            <Link href="/signup" className="ml-1 rounded-full bg-[#101114] px-4 py-2 font-semibold text-white transition-[background-color,scale] duration-150 hover:bg-black active:scale-[0.97]">
              Sign up free
            </Link>
          </nav>
        </div>
      </header>

      {/* The split stage. */}
      <div className="grid grid-cols-1 gap-3 px-3 lg:grid-cols-2">
        {/* Phone: the app first, the card overlapping its foot. */}
        <div className="relative h-[52svh] min-w-0 overflow-hidden rounded-[18px] bg-[#dfe7f2] lg:hidden">
          <Image src="/landing/today-phone.jpg" alt="Docket's Today page on a phone." width={780} height={1688} priority sizes="100vw" className="absolute left-1/2 top-6 w-[72%] -translate-x-1/2 rounded-[22px]" />
        </div>

        <div className="relative z-10 -mt-6 min-w-0 lg:mt-0">
          {/* The hero card. */}
          <section className="flex flex-col overflow-hidden rounded-[18px] bg-white lg:min-h-[calc(100svh-76px)]">
            <Stripe />
            <div className="flex flex-1 flex-col justify-center px-6 pb-10 pt-12 sm:px-12 lg:px-16 lg:py-14">
              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: EASE }}
                className="text-[clamp(34px,4.3vw,68px)] font-semibold leading-[1.04] tracking-[-0.04em]"
              >
                Your schoolwork,
                <br />
                all <CyclingWord />.
              </motion.h1>
              <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.1 }} className="mt-8 max-w-[34ch] text-[19px] leading-[1.5] text-[#2c3036]">
                Docket brings your Canvas assignments, grades and teacher messages into one planner that sorts itself. Free, and made by a student.
              </motion.p>
              <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.18 }} className="mt-9 flex flex-wrap items-center gap-5">
                <PrimaryButton href="/signup">Make my planner</PrimaryButton>
                <Link href="/login" className="text-[17px] font-medium text-[#101114] underline-offset-4 hover:underline">
                  I have an account
                </Link>
              </motion.div>
            </div>
            <nav aria-label="On this page" className="flex flex-wrap gap-x-6 gap-y-2 px-6 pb-7 text-[14px] sm:px-12 lg:px-16">
              {CHAPTERS.slice(0, 4).map((c) => (
                <a key={c.id} href={`#${c.id}`} className="text-[#4b5058] transition-colors hover:text-[#101114]">
                  {c.title.replace(/\.$/, "")}
                </a>
              ))}
            </nav>
          </section>

          {/* The reading column: one chapter per part of the app. */}
          <div className="px-3 sm:px-9 lg:px-13">
            {CHAPTERS.map((c, i) => (
              <section
                key={c.id}
                id={c.id}
                data-index={i}
                ref={(el) => {
                  chapterRefs.current[i] = el;
                }}
                className="scroll-mt-24 py-[7svh] lg:min-h-[78svh] lg:py-[16svh]"
              >
                <Rise>
                  <h2 className="text-[clamp(32px,3.2vw,44px)] font-semibold leading-[1.05] tracking-[-0.03em]">{c.title}</h2>
                </Rise>
                <Rise delay={0.07}>
                  <p className="mt-5 max-w-[40ch] text-[19px] leading-[1.5] text-[#2c3036]">{c.body}</p>
                </Rise>
                {/* On a phone the picture comes with its chapter. */}
                <Rise delay={0.12} className="lg:hidden">
                  <div className="relative mt-7 aspect-[4/3] overflow-hidden rounded-[18px] bg-[#dfe7f2]">
                    <Image src={c.img} alt={c.alt} width={2560} height={1640} sizes="100vw" className="absolute left-[7%] top-[9%] w-[190%] max-w-none rounded-tl-[12px]" />
                  </div>
                </Rise>
                <Rise delay={0.14}>
                  <ul className="mt-7 max-w-[42ch] space-y-3 text-[17px] leading-[1.45]">
                    {c.points.map((p, k) => (
                      <li key={p} className="flex gap-3">
                        <span aria-hidden className="mt-[3px] h-[18px] w-[3px] shrink-0 rounded-full" style={{ background: CLASS_COLORS[(i + k) % CLASS_COLORS.length] }} />
                        {p}
                      </li>
                    ))}
                  </ul>
                </Rise>
              </section>
            ))}
          </div>
        </div>

        {/* The stage stays put while the column scrolls. */}
        <div className="hidden min-w-0 lg:block">
          <div className="sticky top-[76px] h-[calc(100svh-88px)]">
            <Stage active={active} />
          </div>
        </div>
      </div>

      <SortIt />

      {/* How it works, printed as a slip. */}
      <section id="how" className="scroll-mt-16 bg-[#dfe7f2] px-5 py-[16svh] sm:px-10">
        <div className="mx-auto grid max-w-[1240px] items-start gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Rise>
              <h2 className="text-[clamp(44px,5.6vw,88px)] font-semibold leading-[1.02] tracking-[-0.035em]">Ready before the bell.</h2>
            </Rise>
            <Rise delay={0.07}>
              <p className="mt-6 max-w-[30ch] text-[19px] leading-[1.5] text-[#2c3036]">Connect Canvas once. From then on Docket keeps up on its own, and you never set it up again.</p>
            </Rise>
          </div>
          <Rise delay={0.1} className="lg:col-span-6 lg:col-start-7">
            <div className="max-w-[480px] lg:mx-auto bg-white px-7 pb-12 pt-8 text-[16px] tabular-nums [clip-path:polygon(0_0,100%_0,100%_calc(100%-12px),96%_100%,92%_calc(100%-12px),88%_100%,84%_calc(100%-12px),80%_100%,76%_calc(100%-12px),72%_100%,68%_calc(100%-12px),64%_100%,60%_calc(100%-12px),56%_100%,52%_calc(100%-12px),48%_100%,44%_calc(100%-12px),40%_100%,36%_calc(100%-12px),32%_100%,28%_calc(100%-12px),24%_100%,20%_calc(100%-12px),16%_100%,12%_calc(100%-12px),8%_100%,4%_calc(100%-12px),0_100%)]">
              <SlipGroup title="Tonight" rows={[["Sign up with Google or email", "20 sec"], ["Type your school's Canvas address", "15 sec"], ["Make a Canvas access token, Docket shows you where", "1 min"]]} />
              <SlipGroup title="Then, on its own" rows={[["Classes, due dates and grades arrive", "seconds"], ["New work and teacher posts keep arriving", "all term"]]} />
              <div className="mt-8 flex h-11 items-center justify-between bg-[#101114] px-4 font-semibold text-white">
                <span>Your whole week, sorted</span>
                <span>about 2 min</span>
              </div>
            </div>
          </Rise>
        </div>
      </section>

      {/* A letter from the person who made it. */}
      <section className="px-6 py-[20svh]">
        <Rise className="mx-auto max-w-[540px]">
          <div className="flex items-center gap-3">
            <span aria-hidden className="flex size-11 items-center justify-center rounded-full bg-[#101114] text-[17px] font-semibold text-white">R</span>
            <h2 className="text-[19px] font-semibold">Why Docket exists</h2>
          </div>
          <div className="mt-7 space-y-5 text-[17px] leading-[1.6] text-[#101114]">
            <p>I made Docket because Canvas spreads every class across a dozen pages, and I kept missing things that were posted somewhere I didn&apos;t think to check.</p>
            <p>So Docket puts all of it in one list, sorted by when it&apos;s due, with the stuff that&apos;s late right at the top. I use it every day.</p>
            <p>
              It&apos;s free, there are no ads, and <span className="bg-[#e5f5e6] px-1">your data is never sold</span>. You can delete everything in one tap.
            </p>
            <p>If something&apos;s broken or missing, tell me. I read everything.</p>
          </div>
          <p className="mt-8 text-[19px] italic text-[#101114]">Rishaan</p>
          <p className="text-[14px] text-[#4b5058]">Student, and the person who builds Docket</p>
        </Rise>
      </section>

      {/* Questions, set as reading text. */}
      <section id="faq" className="scroll-mt-16 bg-white px-5 py-[16svh] sm:px-10">
        <div className="mx-auto grid max-w-[1240px] gap-10 md:grid-cols-12">
          <Rise className="md:col-span-3">
            <h2 className="text-[clamp(32px,3.2vw,44px)] font-semibold tracking-[-0.025em]">Questions</h2>
          </Rise>
          <Rise delay={0.07} className="md:col-span-8 md:col-start-5">
            <div className="gap-14 text-[17px] leading-[1.55] md:columns-2">
              {FAQ.map((f) => (
                <p key={f.q} className="mb-5 break-inside-avoid">
                  <span className="font-semibold">{f.q}</span> <span className="text-[#2c3036]">{f.a}</span>
                </p>
              ))}
            </div>
          </Rise>
        </div>
      </section>

      <StartTonight />

      {/* One quiet line. */}
      <footer className="grid gap-2 px-5 pb-8 pt-[20svh] text-[14px] text-[#4b5058] sm:grid-cols-[1fr_auto_1fr] sm:items-baseline sm:px-6">
        <span>Docket, a free planner for Canvas</span>
        <span className="flex gap-6">
          <Link href="/privacy" className="text-[#101114] hover:underline">
            Privacy
          </Link>
          <Link href="/terms" className="text-[#101114] hover:underline">
            Terms
          </Link>
          <Link href="/login" className="text-[#101114] hover:underline">
            Log in
          </Link>
        </span>
        <span className="sm:text-right">© 2026 · Not affiliated with Instructure</span>
      </footer>
    </div>
  );
}

function SlipGroup({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <div className="mt-7 first:mt-0">
      <p className="font-semibold">{title}</p>
      <ul className="mt-3 space-y-2.5">
        {rows.map(([what, time]) => (
          <li key={what} className="flex items-baseline gap-2">
            <span>{what}</span>
            <span aria-hidden className="min-w-6 flex-1 translate-y-[-3px] self-end border-b-[3px] border-dotted border-[#101114]/30" />
            <span className="shrink-0 text-[#4b5058]">{time}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The close: Docket's first step, already open. */
function StartTonight() {
  const [school, setSchool] = useState("canvas.school.edu");
  const [how, setHow] = useState<"google" | "email">("google");
  const href = how === "google" ? "/api/auth/google" : `/signup?school=${encodeURIComponent(school.trim())}`;
  return (
    <section aria-labelledby="start-heading" className="grid min-h-[90svh] gap-10 bg-[#0875e1] px-5 py-12 text-white sm:px-10 md:grid-cols-12 md:items-center">
      <div className="md:col-span-5">
        <Rise>
          <h2 id="start-heading" className="text-[clamp(44px,5.6vw,88px)] font-semibold leading-[0.92] tracking-[-0.045em]">
            Start
            <br />
            tonight.
          </h2>
        </Rise>
        <Rise delay={0.07}>
          <p className="mt-6 max-w-[34ch] text-[17px] leading-[1.5] text-white/90">Make your account, connect Canvas, and your week shows up in about two minutes.</p>
        </Rise>
      </div>
      <Rise delay={0.1} className="md:col-span-5 md:col-start-7">
        {/* Docket's own connect step, at true size. */}
        <div data-ui className="mx-auto w-full max-w-[440px] rounded-[20px] bg-white p-6 text-[#101114] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)]">
          <p className="text-[20px] font-semibold tracking-[-0.02em]">Connect your school</p>
          <label htmlFor="school" className="mt-5 block text-[14px] font-medium text-[#4b5058]">
            Your school&apos;s Canvas address
          </label>
          <input
            id="school"
            value={school}
            onChange={(e) => setSchool(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-[12px] bg-[#f2f4f7] px-3.5 text-[16px] outline-none ring-[#0875e1] focus:ring-2"
          />
          <div role="radiogroup" aria-label="How to sign up" className="mt-4 grid grid-cols-2 rounded-full bg-[#f2f4f7] p-1 text-[14px] font-medium">
            {(["google", "email"] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={how === k}
                onClick={() => setHow(k)}
                // taste-skill-ignore: the selected option inside the data-ui dialog
                className={cn("h-9 rounded-full transition-[background-color,color] duration-200", how === k ? "bg-white text-[#101114] shadow-[0_1px_3px_rgba(15,23,42,0.12)]" : "text-[#4b5058]")}
              >
                {k === "google" ? "With Google" : "With email"}
              </button>
            ))}
          </div>
          <Link href={href} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#101114] text-[17px] font-semibold text-white transition-[background-color,scale] duration-150 hover:bg-black active:scale-[0.98]">
            Make my planner <ArrowRight className="size-4" />
          </Link>
        </div>
      </Rise>
    </section>
  );
}
