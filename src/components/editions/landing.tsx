"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useScroll, useTransform, useSpring, type MotionValue } from "framer-motion";
import { DocketWordmark } from "@/components/logo";
import { ArrowRight, Check, Upload } from "@/components/icons";
import { cn } from "@/lib/utils";

const EASE = [0.23, 1, 0.32, 1] as const;

const CONTENTS = [
  { id: "today", label: "Today" },
  { id: "midnight", label: "11:59" },
  { id: "submit", label: "Submit" },
  { id: "grades", label: "Grades" },
  { id: "inbox", label: "Inbox" },
  { id: "streak", label: "Streak" },
  { id: "questions", label: "Questions" },
];
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

/* ---------------------------------------------------------------- bits */

/** Seconds until the next 11:59 PM where the visitor is. */
function useToMidnight() {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const due = new Date(now);
      due.setHours(23, 59, 0, 0);
      if (due <= now) due.setDate(due.getDate() + 1);
      setLeft(Math.floor((due.getTime() - now.getTime()) / 1000));
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  return left;
}

function hms(s: number | null) {
  if (s === null) return "--:--:--";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

/** A headline whose lines rise out of a mask, one after another. */
function Rise({ lines, className, delay = 0 }: { lines: ReactNode[]; className?: string; delay?: number }) {
  return (
    <span className={className}>
      {lines.map((l, i) => (
        <span key={i} className="block overflow-hidden pb-[0.08em]">
          <motion.span
            className="block"
            initial={{ y: "105%" }}
            animate={{ y: "0%" }}
            transition={{ duration: 0.9, ease: EASE, delay: delay + i * 0.09 }}
          >
            {l}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** Fades and lifts into place the first time it scrolls into view. */
function InView({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.75, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/** A piece of the real app, floating at its own depth as you scroll. */
function Float({ children, className, depth, progress }: { children: ReactNode; className?: string; depth: number; progress: MotionValue<number> }) {
  const raw = useTransform(progress, [0, 1], [0, -depth]);
  const y = useSpring(raw, { stiffness: 120, damping: 24, mass: 0.6 });
  return (
    <motion.div style={{ y }} className={cn("absolute", className)}>
      {children}
    </motion.div>
  );
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-[22px] border border-black/[0.07] bg-[#fcfbf8] shadow-[inset_0_1px_0_#fff,0_1px_2px_rgba(40,28,16,0.05),0_24px_50px_-26px_rgba(60,38,18,0.35)]", className)}>{children}</div>;
}

function Row({ title, meta, color, done }: { title: string; meta: string; color: string; done?: boolean }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="h-8 w-[3px] shrink-0 rounded-full" style={{ background: color }} />
      <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border-[1.5px]", done ? "border-[#2c8a52] bg-[#2c8a52] text-white" : "border-black/25")}>{done && <Check className="size-3" weight="bold" />}</span>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-[14px] font-semibold text-[#161513]", done && "text-[#161513]/45 line-through")}>{title}</span>
        <span className="ed-mono block truncate text-[11.5px] text-[#5c5850]">{meta}</span>
      </span>
    </div>
  );
}

function Pill({ left, title }: { left: number | null; title: string }) {
  return (
    <div className="flex h-[66px] w-[min(340px,calc(100vw-56px))] overflow-hidden rounded-full shadow-[0_22px_44px_-18px_rgba(120,40,14,0.55)]">
      <div className="flex min-w-0 flex-1 flex-col justify-center bg-[#f7845f] pl-6 text-[#1a0e09]">
        <span className="ed-mono flex items-center gap-2 text-[18px] font-bold leading-none">
          <span className="ed-pill-live size-2 rounded-full bg-[#1a0e09]" />
          {hms(left)}
        </span>
        <span className="mt-1 truncate pr-3 text-[12px] font-semibold opacity-80">{title}</span>
      </div>
      <div className="grid w-[66px] place-items-center bg-[#161513] text-white">
        <ArrowRight className="size-5" weight="bold" />
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- page */

export function EditionsLanding({ faq }: { faq: { q: string; a: string }[] }) {
  const left = useToMidnight();
  const hero = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const [active, setActive] = useState("today");

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" }
    );
    CONTENTS.forEach((c) => {
      const el = document.getElementById(c.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  return (
    <div className="ed-landing relative min-h-dvh text-[#161513]">
      {/* Masthead */}
      <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-[#ece9e2]/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-5 sm:px-8">
          <Link href="/" aria-label="Docket home" className="flex items-baseline gap-3">
            <DocketWordmark size={26} />
            <span className="ed-mono hidden text-[11.5px] uppercase tracking-[0.12em] text-[#7d786e] sm:inline">The Term Edition</span>
          </Link>
          <nav className="flex items-center gap-1.5">
            <Link href="/login" className="rounded-full px-4 py-2 text-[14px] font-medium text-[#161513]/75 transition-colors hover:text-[#161513]">
              Log in
            </Link>
            <Link href="/signup" className="ed-press rounded-full bg-[#161513] px-4 py-2 text-[14px] font-semibold text-[#fcfbf8]">
              Start free
            </Link>
          </nav>
        </div>
      </header>

      {/* Contents, like the front of a printed edition */}
      <aside className="fixed left-6 top-1/2 z-30 hidden -translate-y-1/2 xl:block">
        <p className="ed-mono mb-3 text-[11px] uppercase tracking-[0.14em] text-[#7d786e]">Contents</p>
        <ol className="flex w-[170px] flex-col">
          {CONTENTS.map((c, i) => (
            <li key={c.id}>
              <a href={`#${c.id}`} data-active={active === c.id || undefined} className="ed-index-row !px-0">
                <span>{c.label}</span>
                <span className="ed-leader" aria-hidden />
                <span className="ed-numeral">{ROMAN[i]}</span>
              </a>
            </li>
          ))}
        </ol>
      </aside>

      <main className="mx-auto max-w-[1240px] px-5 sm:px-8 xl:pl-[220px]">
        {/* Hero */}
        <section ref={hero} className="relative grid min-h-[calc(100dvh-64px)] items-center gap-10 pb-16 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pt-6">
          <div>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} className="ed-mono text-[12px] uppercase tracking-[0.14em] text-[#5c5850]">
              A free planner for Canvas
            </motion.p>
            <h1 className="ed-serif mt-5 text-[clamp(56px,8.4vw,112px)] leading-[0.92] tracking-[-0.03em]">
              <Rise lines={["Everything", <>that&apos;s <em className="text-[#e2542f]">due,</em></>, "on one page."]} delay={0.1} />
            </h1>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.55 }}
              className="mt-7 max-w-[30rem] text-[18px] leading-relaxed text-[#5c5850]"
            >
              Docket pulls your assignments, grades and teacher messages out of Canvas and sets them out like a timetable. Check things off, turn work in, and see what&apos;s next at a glance.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.68 }} className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/signup" className="ed-press flex h-[52px] items-center gap-2 rounded-full bg-[#161513] pl-6 pr-5 text-[15.5px] font-semibold text-[#fcfbf8]">
                Start your edition <ArrowRight className="size-4" weight="bold" />
              </Link>
              <Link href="/login" className="ed-press flex h-[52px] items-center rounded-full border border-black/10 bg-[#fcfbf8] px-6 text-[15.5px] font-semibold">
                Log in
              </Link>
            </motion.div>
          </div>

          {/* Floating pieces of the real app */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2, delay: 0.3 }} className="relative h-[440px] sm:h-[520px] max-lg:mx-auto max-lg:w-full max-lg:max-w-[520px]">
            <Float progress={scrollYProgress} depth={60} className="left-0 top-4 w-[min(420px,100%)]">
              <Card className="overflow-hidden">
                <div className="flex items-baseline justify-between border-b border-black/[0.06] px-4 py-3">
                  <span className="ed-serif text-[24px]">Tomorrow</span>
                  <span className="ed-mono text-[11.5px] text-[#7d786e]">3 due</span>
                </div>
                <Row title="Problem Set 7" meta="CALC BC · 11:59 PM" color="#4c7eff" />
                <Row title="Cell Respiration Lab" meta="AP BIO · 11:59 PM" color="#34d399" />
                <Row title="Reading Response, Ch. 9" meta="ENG 210 · 8:00 AM" color="#f5a524" done />
              </Card>
            </Float>
            <Float progress={scrollYProgress} depth={150} className="right-0 top-[230px] w-[230px]">
              <Card className="p-4">
                <p className="ed-mono text-[11px] uppercase tracking-[0.12em] text-[#7d786e]">Graded</p>
                <p className="mt-1 text-[14px] font-semibold">Unit 2 Test</p>
                <p className="ed-serif mt-1 text-[54px] leading-none">
                  94<span className="text-[26px] text-[#7d786e]">%</span>
                </p>
                <p className="mt-2 text-[12.5px] text-[#5c5850]">&ldquo;Great work on the proofs.&rdquo;</p>
              </Card>
            </Float>
            <Float progress={scrollYProgress} depth={240} className="bottom-6 left-0 sm:left-[6%]">
              <Pill left={left} title="CALC BC · Problem Set 7" />
            </Float>
          </motion.div>
        </section>

        {/* I. Today */}
        <Chapter id="today" n="I" kicker="Today" title={<>See the week <em>before</em> it sees you.</>} body="Everything due this week, sorted by day. What's missing sits on the side where you can't miss it, and anything you star stays pinned.">
          <InView className="grid gap-4 sm:grid-cols-[1.2fr_1fr]">
            <Card className="overflow-hidden">
              <div className="flex items-baseline justify-between px-5 pt-5">
                <span className="ed-serif text-[34px] leading-none">
                  Good <em className="text-[#e2542f]">morning</em>, Maya
                </span>
              </div>
              <p className="ed-mono px-5 pb-3 pt-2 text-[12px] text-[#5c5850]">4 due this week · 1 missing · 6 done</p>
              <Row title="Problem Set 7" meta="CALC BC · TODAY 11:59 PM" color="#4c7eff" />
              <Row title="Essay outline" meta="ENG 11 · WED 8:00 AM" color="#f5a524" />
              <Row title="Vocab quiz" meta="SPANISH IV · FRI" color="#a78bfa" />
            </Card>
            <Card className="p-5">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-[#d23a2c]">
                <span className="size-2 rounded-full bg-[#d23a2c]" /> Needs attention
              </p>
              <p className="mt-3 text-[15px] font-semibold">Unit 2 Quiz Corrections</p>
              <p className="ed-mono text-[12px] text-[#5c5850]">CALC BC · 2 DAYS LATE</p>
              <div className="mt-5 h-px bg-black/[0.07]" />
              <p className="mt-4 text-[13px] text-[#5c5850]">Turn it in right here, or mark it done if your teacher took it on paper.</p>
            </Card>
          </InView>
        </Chapter>

        {/* II. 11:59 */}
        <section id="midnight" className="relative py-24 sm:py-32">
          <InView>
            <p className="ed-mono text-[12px] uppercase tracking-[0.14em] text-[#7d786e]">II · 11:59</p>
            <p className="ed-mono mt-6 text-[clamp(64px,13vw,184px)] font-semibold leading-none tracking-[-0.06em] text-[#161513]">{hms(left)}</p>
            <h2 className="ed-serif mt-6 max-w-[16ch] text-[clamp(38px,5vw,64px)] leading-[1] tracking-[-0.025em]">
              Almost everything is due at <em className="text-[#e2542f]">11:59.</em> Docket counts down so you don&apos;t have to.
            </h2>
            <p className="mt-6 max-w-[34rem] text-[17px] leading-relaxed text-[#5c5850]">That&apos;s how long you have until 11:59 tonight. Docket keeps the next thing due in a little pill at the bottom of your screen, with the shape of the next four weeks beside it.</p>
          </InView>
        </section>

        {/* III. Submit */}
        <Chapter id="submit" n="III" kicker="Submit" title={<>Turn it in <em>without</em> opening Canvas.</>} body="Upload files, photos of your worksheet, a link or typed text. Photos become one PDF, big images shrink to fit, and drafts save as you go.">
          <InView>
            <Card className="max-w-[560px] p-5">
              <p className="text-[15px] font-semibold">Cell Respiration Lab</p>
              <p className="ed-mono text-[12px] text-[#5c5850]">AP BIO · FILE UPLOAD · PDF, DOCX</p>
              <div className="mt-5 flex items-center gap-3 rounded-[16px] border border-dashed border-black/15 px-4 py-4">
                <Upload className="size-5 text-[#e2542f]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold">lab-report.pdf</span>
                  <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-black/[0.07]">
                    <motion.span className="block h-full rounded-full bg-[#e2542f]" initial={{ width: "8%" }} whileInView={{ width: "100%" }} viewport={{ once: true }} transition={{ duration: 2.2, ease: EASE, delay: 0.3 }} />
                  </span>
                </span>
              </div>
              <div className="mt-4 flex justify-end">
                <span className="rounded-full bg-[#161513] px-5 py-2.5 text-[14px] font-semibold text-[#fcfbf8]">Turn in</span>
              </div>
            </Card>
          </InView>
        </Chapter>

        {/* IV. Grades */}
        <Chapter id="grades" n="IV" kicker="Grades" title={<>Know where you <em>stand.</em></>} body="Every class, weighted the way your teacher weights it. Try a what-if score, see rubric feedback, and work out what you need on the final.">
          <InView className="grid gap-3 sm:grid-cols-3">
            {[
              ["Calculus BC", "A", "95.2"],
              ["AP Biology", "A-", "91.8"],
              ["English 11", "B+", "88.4"],
            ].map(([c, g, p], i) => (
              <InView key={c} delay={i * 0.08}>
                <Card className="p-5">
                  <p className="text-[14px] font-semibold">{c}</p>
                  <p className="ed-serif mt-4 text-[64px] leading-none">{g}</p>
                  <p className="ed-mono mt-2 text-[12px] text-[#5c5850]">{p}%</p>
                </Card>
              </InView>
            ))}
          </InView>
        </Chapter>

        {/* V. Inbox */}
        <Chapter id="inbox" n="V" kicker="Inbox" title={<>Hear from teachers <em>first.</em></>} body="Announcements, messages and comments on your work, newest first, with what you haven't read at the top. Reply right there.">
          <InView>
            <Card className="max-w-[620px] divide-y divide-black/[0.06]">
              {[
                ["Ms. Rivera", "Test moved to Thursday", "CALC BC · 2 MIN AGO", true],
                ["Mr. Okafor", "Commented on Lab Report 2", "AP BIO · 1 HR AGO", true],
                ["Dr. Lin", "Reading for next week", "ENG 11 · YESTERDAY", false],
              ].map(([who, what, meta, unread]) => (
                <div key={what as string} className="flex items-start gap-3 px-5 py-4">
                  <span className={cn("mt-2 size-2 shrink-0 rounded-full", unread ? "bg-[#e2542f]" : "bg-transparent")} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] font-semibold">{what}</span>
                    <span className="block text-[13px] text-[#5c5850]">{who}</span>
                  </span>
                  <span className="ed-mono shrink-0 text-[11px] text-[#7d786e]">{meta}</span>
                </div>
              ))}
            </Card>
          </InView>
        </Chapter>

        {/* VI. Streak */}
        <Chapter id="streak" n="VI" kicker="Streak" title={<>Keep the <em>streak</em> alive.</>} body="Finish something each day to grow your streak, earn gems for icons, frames and check-off effects, and climb a weekly league with people at your school. All optional, all off with one switch.">
          <InView className="flex flex-wrap items-end gap-8">
            <p className="ed-serif text-[clamp(96px,14vw,180px)] leading-[0.8] text-[#e2542f]">23</p>
            <p className="pb-3 text-[17px] text-[#5c5850]">
              days in a row.
              <br />
              Gold league, 4th place.
            </p>
          </InView>
        </Chapter>

        {/* VII. Questions */}
        <section id="questions" className="border-t border-black/[0.08] py-24">
          <p className="ed-mono text-[12px] uppercase tracking-[0.14em] text-[#7d786e]">VII · Questions</p>
          <div className="mt-8 divide-y divide-black/[0.08]">
            {faq.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[19px] font-semibold tracking-[-0.01em]">
                  {f.q}
                  <span className="ed-serif text-[28px] leading-none text-[#e2542f] transition-transform duration-200 group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 max-w-[40rem] text-[16px] leading-relaxed text-[#5c5850]">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Last word */}
        <section className="pb-24 pt-8">
          <InView>
            <Card className="relative overflow-hidden px-6 py-14 text-center sm:px-12 sm:py-20">
              <h2 className="ed-serif mx-auto max-w-[14ch] text-[clamp(44px,6vw,80px)] leading-[0.95] tracking-[-0.03em]">
                Start your <em className="text-[#e2542f]">edition.</em>
              </h2>
              <p className="mx-auto mt-5 max-w-md text-[16px] text-[#5c5850]">Free, made by a student, and it takes about two minutes to connect Canvas.</p>
              <Link href="/signup" className="ed-press mx-auto mt-8 flex h-[52px] w-fit items-center gap-2 rounded-full bg-[#161513] pl-6 pr-5 text-[15.5px] font-semibold text-[#fcfbf8]">
                Start free <ArrowRight className="size-4" weight="bold" />
              </Link>
            </Card>
          </InView>
        </section>
      </main>

      <footer className="border-t border-black/[0.08]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-8 text-[13px] text-[#7d786e] sm:px-8">
          <span>Docket is not affiliated with Instructure or Canvas.</span>
          <span className="flex gap-5">
            <Link href="/privacy" className="hover:text-[#161513]">Privacy</Link>
            <Link href="/terms" className="hover:text-[#161513]">Terms</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}

function Chapter({ id, n, kicker, title, body, children }: { id: string; n: string; kicker: string; title: ReactNode; body: string; children: ReactNode }) {
  return (
    <section id={id} className="grid gap-10 border-t border-black/[0.08] py-20 sm:py-28 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
      <InView>
        <p className="ed-mono text-[12px] uppercase tracking-[0.14em] text-[#7d786e]">
          {n} · {kicker}
        </p>
        <h2 className="ed-serif mt-4 text-[clamp(40px,4.8vw,64px)] leading-[0.98] tracking-[-0.025em] [&_em]:text-[#e2542f]">{title}</h2>
        <p className="mt-5 max-w-[30rem] text-[17px] leading-relaxed text-[#5c5850]">{body}</p>
      </InView>
      <div>{children}</div>
    </section>
  );
}
