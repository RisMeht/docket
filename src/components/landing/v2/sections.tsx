"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { ArrowRight, BookOpen, CalendarDays, Check, ChevronDown, ClipboardPaste, Flame, GraduationCap, Inbox, Loader2, Megaphone, Search, Smartphone } from "@/components/icons";
import { FilmPoster } from "@/components/landing/film-player";
import { useLandingSequence } from "@/components/landing/landing-motion";
import { AskMark } from "@/components/ui/ask-mark";
import { DocketMark } from "@/components/logo";
import { cn } from "@/lib/utils";

/*
 * Landing v2. One sky runs behind the hero: the copy sits in it, a few
 * pieces of real Docket float in glass around it, and the Today screen
 * rises out of the clouds as you scroll. Below that, light sections that
 * each show one real part of Docket. Motion is transform and opacity only.
 */

/** Parts of a section rise in, one after another, the first time it's seen.
 * Without script everything simply shows. */
export function useSeen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return { ref, seen };
}

function Reveal({ children, className, as: Tag = "div", id }: { children: ReactNode; className?: string; as?: "div" | "section" | "header"; id?: string }) {
  const { ref, seen } = useSeen<HTMLDivElement>();
  return <Tag ref={ref} id={id} className={cn("v2-reveal", className)} data-seen={seen ? "" : undefined}>{children}</Tag>;
}

const r = (i: number) => ({ "--r": i } as CSSProperties);

/* Nav ---------------------------------------------------------------------- */

export function V2Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className="v2-nav" data-scrolled={scrolled ? "" : undefined}>
      <div className="v2-wrap v2-nav-in">
        <Link href="/" className="v2-brand" aria-label="Docket home"><DocketMark size={26} /> Docket</Link>
        <nav className="v2-nav-links" aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#faq">FAQ</a>
          <Link href="/resources">Guides</Link>
        </nav>
        <div className="v2-nav-end">
          <Link href="/login" className="v2-nav-login">Log in</Link>
          <Link href="/signup" data-track="get_docket_clicked" data-track-placement="nav" className="glass-tint v2-btn v2-btn-sm">Get Docket free</Link>
        </div>
      </div>
    </header>
  );
}

/* Hero --------------------------------------------------------------------- */

const CHIPS: { id: string; title: string; meta: string; color?: string; kind?: "plan" | "streak" }[] = [
  { id: "a", title: "Lab 4 write-up", meta: "AP Bio · Due tonight", color: "#2fa38f" },
  { id: "b", title: "Gatsby ch. 5 response", meta: "English 11 · Tomorrow", color: "#e78276" },
  { id: "c", title: "Tonight: 2 things, about 45 min", meta: "Your plan", kind: "plan" },
  { id: "d", title: "Unit 3 quiz", meta: "Precalc · Friday", color: "#c084fc" },
  { id: "e", title: "7 day streak", meta: "Keep it going", kind: "streak" },
];

function Chip({ c, i }: { c: (typeof CHIPS)[number]; i: number }) {
  return (
    <span className={`v2-chip-pos v2-chip-${c.id}`} style={r(i)} aria-hidden>
     <span className="v2-chip glass">
      {c.kind === "plan" ? <AskMark className="size-[18px] shrink-0 text-[var(--v2-blue)]" />
        : c.kind === "streak" ? <Flame className="size-[18px] shrink-0 text-[#f08a3c]" weight="duotone" />
        : <span className="v2-chip-ring" style={{ "--c": c.color } as CSSProperties} />}
      <span className="min-w-0">
        <b>{c.title}</b>
        <small>{c.color && <i style={{ background: c.color }} />}{c.meta}</small>
      </span>
     </span>
    </span>
  );
}

export function V2Hero() {
  return (
    <section className="v2-hero" aria-labelledby="v2-h1">
      <div className="v2-sky" aria-hidden>
        <Image src="/landing/v2-sky.webp" alt="" fill priority fetchPriority="high" sizes="100vw" className="v2-sky-img" />
      </div>
      <div className="v2-wrap v2-hero-in">
        <div className="v2-hero-copy">
          <h1 id="v2-h1" className="v2-display v2-in" style={r(0)}>All your Canvas homework, <em>sorted</em>.</h1>
          <p className="v2-lede v2-in" style={r(1)}>Docket is a free planner for Canvas. Every class and due date lands in one calm list, and tonight&apos;s plan is ready when you are.</p>
          <div className="v2-actions v2-in" style={r(2)}>
            <Link href="/signup" data-track="get_docket_clicked" data-track-placement="hero" className="glass-tint v2-btn">Get Docket free <ArrowRight className="size-4" /></Link>
            <a href="#how" className="glass-control v2-btn v2-btn-quiet">See how it works</a>
          </div>
          <p className="v2-fine v2-in" style={r(3)}>Free for students. Set up in about a minute.</p>
        </div>
        <div className="v2-chips">
          {CHIPS.map((c, i) => <Chip key={c.id} c={c} i={i} />)}
        </div>
      </div>
      <TodayStage />
    </section>
  );
}

/** The real Today screen, tilted back in the clouds; it straightens as it
 * scrolls into view (a scroll-driven animation where supported, still
 * elsewhere). */
function TodayStage() {
  return (
    <div className="v2-wrap v2-stage">
      <figure className="v2-stage-tilt">
        <div className="v2-window glass">
          <div className="v2-window-bar" aria-hidden><i /><i /><i /><span>docketplanner.me/today</span></div>
          <div className="v2-window-shot">
            <Image src="/landing/v2-today.webp" alt="Docket's Today screen: what's due this week, the next assignment with a Turn it in button, and messages from teachers" width={1920} height={1230} sizes="(max-width: 1240px) 94vw, 1160px" />
          </div>
        </div>
        <figcaption className="sr-only">The Today screen in Docket</figcaption>
      </figure>
    </div>
  );
}

/* Works with Canvas -------------------------------------------------------- */

const SYNCED = [
  { label: "Assignments", Icon: BookOpen },
  { label: "Due dates", Icon: CalendarDays },
  { label: "Grades", Icon: GraduationCap },
  { label: "Announcements", Icon: Megaphone },
  { label: "Teacher messages", Icon: Inbox },
];

export function V2Canvas() {
  return (
    <Reveal as="section" id="canvas" className="v2-canvas">
      <div className="v2-wrap v2-canvas-in">
        <h2 className="v2-canvas-title" style={r(0)}>Works with <em>Canvas</em> at your school</h2>
        <ul className="v2-canvas-list" aria-label="What Docket brings in from Canvas">
          {SYNCED.map(({ label, Icon }, i) => (
            <li key={label} style={r(i + 1)}><Icon className="size-[18px]" weight="duotone" /> {label}</li>
          ))}
        </ul>
      </div>
    </Reveal>
  );
}

/* Set up in 3 easy steps --------------------------------------------------- */

export function V2Steps() {
  return (
    <section id="how" className="v2-steps" aria-labelledby="v2-steps-h">
      <div className="v2-steps-scene" aria-hidden>
        <Image src="/themes/horizon-light.webp" alt="" fill sizes="100vw" className="object-cover" />
      </div>
      <div className="v2-wrap">
        <Reveal className="v2-head is-center">
          <h2 id="v2-steps-h" className="v2-h2" style={r(0)}>Set up in three easy <em>steps</em>.</h2>
          <p className="v2-sub" style={r(1)}>No password to share and nothing to install. Most students are done in about a minute.</p>
        </Reveal>
        <Reveal as="div" className="v2-step-grid">
          <ol className="contents">
            <li className="v2-step glass" style={r(2)}>
              <span className="v2-step-n" aria-hidden>1</span>
              <h3>Find your school</h3>
              <p>Sign up with your school email and Docket finds your Canvas for you.</p>
              <div className="v2-step-visual" aria-hidden>
                <span className="v2-mini-school"><span>W</span><span className="min-w-0"><b>Westview High School</b><small>westview.instructure.com</small></span><Check className="size-4 text-[var(--v2-blue)]" weight="bold" /></span>
              </div>
            </li>
            <li className="v2-step glass" style={r(3)}>
              <span className="v2-step-n" aria-hidden>2</span>
              <h3>Paste one link</h3>
              <p>Copy the Calendar Feed link from Canvas and paste it in. Docket checks it as you paste.</p>
              <div className="v2-step-visual" aria-hidden>
                <span className="v2-mini-paste"><ClipboardPaste className="size-4 shrink-0 opacity-60" /><span className="truncate">westview.instructure.com/feeds/calendars/user_…</span></span>
                <span className="v2-mini-ok"><Check className="size-3.5" weight="bold" /> Calendar Feed link found</span>
              </div>
            </li>
            <li className="v2-step glass" style={r(4)}>
              <span className="v2-step-n" aria-hidden>3</span>
              <h3>Watch it build itself</h3>
              <p>Every class and due date drops into your week, with a first plan for tonight.</p>
              <div className="v2-step-visual v2-mini-week" aria-hidden>
                {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d, i) => (
                  <span key={d}><small>{d}</small>{[0, 1, 2].slice(0, (i % 3) + 1).map((k) => <i key={k} style={{ "--c": ["#2fa38f", "#e78276", "#c084fc", "#3f8fd8", "#f59e0b"][(i + k) % 5], "--k": i * 2 + k } as CSSProperties} />)}</span>
                ))}
              </div>
            </li>
          </ol>
        </Reveal>
        <p className="v2-steps-note">Want grades and turning in from Docket too? Connect Canvas fully any time in Settings.</p>
      </div>
    </section>
  );
}

/* Features ------------------------------------------------------------------ */

function Feature({ id, title, text, points, flip, children }: { id?: string; title: ReactNode; text: string; points: string[]; flip?: boolean; children: ReactNode }) {
  return (
    <Reveal as="div" id={id} className={cn("v2-feature", flip && "is-flip")}>
      <div className="v2-feature-copy">
        <h3 className="v2-h3" style={r(0)}>{title}</h3>
        <p className="v2-sub" style={r(1)}>{text}</p>
        <ul className="v2-points" style={r(2)}>
          {points.map((p) => <li key={p}><Check className="size-4 shrink-0 text-[var(--v2-blue)]" weight="bold" /> {p}</li>)}
        </ul>
      </div>
      <div className="v2-feature-visual" style={r(1)}>{children}</div>
    </Reveal>
  );
}

interface ListItem { t: string; c: string; due: string; color: string; late?: boolean; done?: boolean }
const LIST: { day: string; date: string; items: ListItem[] }[] = [
  { day: "Today", date: "Tue, Dec 8", items: [{ t: "Cell respiration lab", c: "AP Bio", due: "11:59 PM", color: "#2fa38f", late: true }] },
  { day: "Tomorrow", date: "Wed, Dec 9", items: [{ t: "Gatsby ch. 5 response", c: "English 11", due: "8:00 AM", color: "#e78276" }, { t: "Problem set 7", c: "Precalc", due: "11:59 PM", color: "#c084fc", done: true }] },
  { day: "Friday", date: "Dec 11", items: [{ t: "Unit 3 quiz", c: "Precalc", due: "In class", color: "#c084fc" }, { t: "Reading for next week", c: "US History", due: "5:00 PM", color: "#f59e0b" }] },
];

function ListMock() {
  const [done, setDone] = useState<Record<string, boolean>>({});
  return (
    <div className="v2-panel glass v2-list" data-ui>
      <div className="v2-list-head"><b>This week</b><span>5 due · 1 done</span></div>
      {LIST.map((g) => (
        <div key={g.day} className="v2-list-group">
          <p><b>{g.day}</b> <span>{g.date}</span></p>
          <ul>
            {g.items.map((it) => {
              const on = done[it.t] ?? !!it.done;
              return (
                <li key={it.t} style={{ "--c": it.color } as CSSProperties} data-done={on ? "" : undefined}>
                  <button type="button" className="v2-check" aria-pressed={on} aria-label={`${on ? "Uncheck" : "Check off"} ${it.t}`} onClick={() => setDone((d) => ({ ...d, [it.t]: !on }))}>{on && <Check className="size-3" weight="bold" />}</button>
                  <span className="min-w-0 flex-1"><b>{it.t}</b><small>{it.c} · <span data-late={it.late ? "" : undefined}>{it.due}</span></small></span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

const CARDS = [
  { q: "Where does the Krebs cycle happen?", a: "In the mitochondrial matrix." },
  { q: "What does glycolysis make?", a: "2 ATP, 2 NADH and 2 pyruvate." },
  { q: "What is the final electron acceptor?", a: "Oxygen. It becomes water." },
];

/** The one thing to try on the page: notecards Docket made from class notes.
 * Tap the top card to flip it; flip again to move to the next. */
function AskMock() {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = CARDS[i % CARDS.length];
  const next = () => { if (!flipped) setFlipped(true); else { setFlipped(false); setI((v) => v + 1); } };
  return (
    <div className="v2-ask" data-ui>
      <div className="v2-ask-q glass-lite"><span>What should I study for Friday&apos;s bio quiz?</span></div>
      <div className="v2-ask-a glass">
        <AskMark className="mt-0.5 size-[18px] shrink-0 text-[var(--v2-blue)]" />
        <p>Your quiz covers cellular respiration. I made 12 notecards from your notes. Start with the Krebs cycle, it&apos;s where most points are.</p>
      </div>
      <div className="v2-cards">
        <span className="v2-card-back v2-card-back-2" aria-hidden />
        <span className="v2-card-back" aria-hidden />
        <button type="button" className="v2-card" data-flipped={flipped ? "" : undefined} onClick={next} aria-label={flipped ? `Answer: ${card.a}. Next card` : `Question: ${card.q}. Show answer`}>
          <span className="v2-card-face"><small>Card {(i % CARDS.length) + 1} of 12</small><b>{card.q}</b><em>Tap to flip</em></span>
          <span className="v2-card-face v2-card-answer"><small>Answer</small><b>{card.a}</b><em>Tap for the next card</em></span>
        </button>
      </div>
    </div>
  );
}

const LEAGUE = [
  { n: "Priya", xp: 412, c: "#e78276" },
  { n: "You", xp: 388, c: "#1b76d0", me: true },
  { n: "Marcus", xp: 351, c: "#2fa38f" },
  { n: "Jo", xp: 297, c: "#c084fc" },
];

function RewardsMock() {
  return (
    <div className="v2-rewards" data-ui>
      <div className="v2-panel glass v2-streak">
        <Flame className="size-9 text-[#f08a3c]" weight="duotone" />
        <div><b>7 day streak</b><small>Finished something every day this week</small></div>
      </div>
      <div className="v2-panel glass v2-level">
        <div className="flex items-baseline justify-between"><b>Level 2</b><small>40 / 122 XP</small></div>
        <span className="v2-bar"><i style={{ transform: "scaleX(.33)" }} /></span>
        <small>Check off work and finish focus blocks to earn XP.</small>
      </div>
      <div className="v2-panel glass v2-league">
        <p><b>Weekly league</b><small>Resets Sunday</small></p>
        <ol>
          {LEAGUE.map((p, i) => (
            <li key={p.n} data-me={p.me ? "" : undefined}><span className="tabular-nums">{i + 1}</span><span className="v2-avatar" style={{ background: p.c }}>{p.n[0]}</span><b>{p.n}</b><small className="tabular-nums">{p.xp} XP</small></li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function V2Features() {
  return (
    <section id="features" className="v2-features" aria-labelledby="v2-features-h">
      <div className="v2-wrap">
        <Reveal className="v2-head is-center">
          <h2 id="v2-features-h" className="v2-h2" style={r(0)}>Everything school throws at you, in <em>one place</em>.</h2>
          <p className="v2-sub" style={r(1)}>Docket reads Canvas for you, so you can stop clicking through every class to find out what&apos;s due.</p>
        </Reveal>
        <Feature title={<>Every class in <em>one list</em>.</>} text="Work from all your classes, sorted by when it's due. Check something off and it stays off, even if Canvas hasn't caught up." points={["Missing and late work flagged", "This week, next week and later at a glance", "Your own tasks next to Canvas work"]}>
          <ListMock />
        </Feature>
        <Feature flip title={<>Your whole week on <em>one calendar</em>.</>} text="Due dates, class events and your own plans together, by day, week or month. Send it all to Google Calendar if that's where you live." points={["Syncs with Google Calendar", "Your own events and plans alongside", "Spot the heavy days before they hit"]}>
          <div className="v2-shot glass">
            <Image src="/landing/v2-calendar.webp" alt="Docket's calendar: a week view with assignments due at their times, and a month picker with today's work" width={1600} height={912} sizes="(max-width: 900px) 92vw, 600px" />
          </div>
        </Feature>
        <Feature title={<>Ask Docket, then <em>study</em>.</>} text="Ask what to do first and get an answer from your real assignments. Turn your notes into notecards and practice in a minute." points={["Answers from your own classes", "Notecards made from your notes", "A plan for tonight, built around your time"]}>
          <AskMock />
        </Feature>
        <Feature flip title={<>Rewards for <em>showing up</em>.</>} text="Small wins add up. Keep a streak, level up as you finish work and see how your week stacks up with friends. All optional." points={["Streaks for steady days", "XP for work and focus blocks", "A weekly league with friends"]}>
          <RewardsMock />
        </Feature>
        <Feature title={<>Docket on your <em>phone</em>.</>} text="Docket works in any browser. Add it to your home screen and it opens like an app, with a reminder before things are due." points={["iPhone, Android and Chromebooks", "Reminders before due dates", "Turn in file and text work from your phone"]}>
          <div className="v2-phone">
            <div className="v2-phone-frame">
              <Image src="/landing/v2-phone.webp" alt="Docket on a phone: Today with the next assignment and the week's list" width={780} height={1688} sizes="(max-width: 900px) 62vw, 300px" />
            </div>
            <span className="v2-phone-chip glass" aria-hidden><Smartphone className="size-4 text-[var(--v2-blue)]" /> Add to Home Screen</span>
          </div>
        </Feature>
      </div>
    </section>
  );
}

/* Find anything + the film --------------------------------------------------- */

const HITS = [
  { t: "Calculus BC", s: "Class", Icon: GraduationCap },
  { t: "Problem set 3.2", s: "Due Monday", Icon: BookOpen },
  { t: "Unit 3 test review", s: "Material", Icon: CalendarDays },
];

/** The command palette, typing "calc" by itself: keys press, results rise,
 * the second one lights up. Sleeps off screen; still with reduced motion. */
function PaletteDemo() {
  const { ref, phase, reduced } = useLandingSequence([900, 260, 1100, 2600]);
  const p = reduced ? 3 : phase;
  const typed = p >= 2 ? "calc" : "";
  return (
    <div ref={ref} className="v2-pal" aria-hidden>
      <div className="v2-keys">
        <kbd data-down={p === 1 ? "" : undefined}>⌘</kbd>
        <kbd data-down={p === 1 ? "" : undefined}>K</kbd>
      </div>
      <div className="v2-pal-box glass">
        <div className="v2-pal-input"><Search className="size-4 opacity-55" /><span>{typed || <span className="opacity-45">Search everything</span>}{p === 2 && <i className="v2-caret" />}</span><kbd>esc</kbd></div>
        <ul>
          {HITS.map(({ t, s, Icon }, i) => (
            <li key={t} data-shown={p >= 2 ? "" : undefined} data-active={p === 3 && i === 1 ? "" : undefined} style={{ "--i": i } as CSSProperties}>
              <Icon className="size-4 shrink-0 text-[var(--v2-blue)]" weight="duotone" /><b>{t}</b><small>{s}</small>
            </li>
          ))}
        </ul>
        <p className="v2-pal-ask"><AskMark className="size-3.5 text-[var(--v2-blue)]" /> Or ask: &ldquo;what&apos;s due before Friday?&rdquo;</p>
      </div>
    </div>
  );
}

export function V2Search() {
  return (
    <section id="search" className="v2-search" aria-labelledby="v2-search-h">
      <div className="v2-wrap">
        <Reveal className="v2-search-grid">
          <div className="v2-feature-copy">
            <h2 id="v2-search-h" className="v2-h3" style={r(0)}>Press ⌘K, find <em>anything</em>.</h2>
            <p className="v2-sub" style={r(1)}>Jump to any class, assignment, file or page from anywhere in Docket. Or just ask a question.</p>
            <ul className="v2-points" style={r(2)}>
              {["Classes, assignments, files and pages in one search", "Ctrl+K on Windows and Chromebooks", "Ask Docket right from the same box"].map((t) => <li key={t}><Check className="size-4 shrink-0 text-[var(--v2-blue)]" weight="bold" /> {t}</li>)}
            </ul>
          </div>
          <div className="v2-search-visual" style={r(1)}><PaletteDemo /></div>
        </Reveal>
        <Reveal className="v2-film">
          <div className="v2-head is-center">
            <h2 className="v2-h2" style={r(0)}>See Docket in a <em>minute</em>.</h2>
            <p className="v2-sub" style={r(1)}>The whole tour, with sound. No sign-up needed to watch.</p>
          </div>
          <div className="v2-film-frame glass" style={r(2)}><FilmPoster /></div>
        </Reveal>
      </div>
    </section>
  );
}

/* Questions ------------------------------------------------------------------ */

const SPRING = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 } as const;

function QA({ q, a, open, onToggle }: { q: string; a: string; open: boolean; onToggle: () => void }) {
  const id = useId();
  return (
    <motion.div layout transition={SPRING} className="v2-qa glass" data-open={open ? "" : undefined} style={{ borderRadius: 22 }}>
      <motion.h3 layout="position" transition={SPRING}>
        <button type="button" id={`${id}-q`} aria-expanded={open} aria-controls={`${id}-a`} onClick={onToggle}>
          <span>{q}</span>
          <span className="v2-chev" aria-hidden><ChevronDown className="size-4" weight="bold" /></span>
        </button>
      </motion.h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="a" id={`${id}-a`} role="region" aria-labelledby={`${id}-q`} className="v2-qa-a"
            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0, transition: { ...SPRING, delay: 0.04 } }} exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}>
            <p>{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function V2Questions({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="v2-faq" aria-labelledby="v2-faq-h">
      <div className="v2-faq-sky" aria-hidden />
      <div className="v2-wrap v2-faq-in">
        <Reveal className="v2-head">
          <h2 id="v2-faq-h" className="v2-h2" style={r(0)}>Questions, <em>answered</em>.</h2>
          <p className="v2-sub" style={r(1)}>Still curious? The <Link href="/resources" className="v2-link">student guides</Link> go deeper.</p>
        </Reveal>
        <LayoutGroup>
          <div className="v2-faq-list">
            {items.map((f, i) => <QA key={f.q} q={f.q} a={f.a} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />)}
          </div>
        </LayoutGroup>
      </div>
    </section>
  );
}

/* Closing band --------------------------------------------------------------- */

interface Hit { name: string; domain: string; verified: boolean | null }

export function V2Close() {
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
      fetch(`/api/canvas/schools?q=${encodeURIComponent(query)}`, { signal: c.signal }).then((res) => res.json())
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
    <section className="v2-close" aria-labelledby="v2-close-h">
      <div className="v2-close-sky" aria-hidden>
        <Image src="/landing/v2-sky-blue.webp" alt="" fill sizes="100vw" className="object-cover" />
      </div>
      <Reveal className="v2-wrap v2-close-in">
        <div className="v2-close-card glass">
          <DocketMark size={52} className="mx-auto" />
          <h2 id="v2-close-h" className="v2-h2 mt-6" style={r(0)}>Start this <em>week</em>.</h2>
          <p className="v2-sub mx-auto" style={r(1)}>Find your school, paste one link, and your planner builds itself.</p>
          <form className="v2-finder" style={r(2)} onSubmit={(e) => { e.preventDefault(); start(); }}>
            <span className="relative block flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 opacity-50" />
              <input value={picked ? picked.name : q} onChange={(e) => { setPicked(null); setQ(e.target.value); }} placeholder="Find your school" aria-label="School name" autoComplete="off" className="glass-field" />
            </span>
            <button type="submit" data-track="get_docket_clicked" data-track-placement="close_finder" className="glass-tint v2-btn">{picked ? "Start" : "Get Docket free"} <ArrowRight className="size-4" /></button>
          </form>
          <div className="v2-finder-results" aria-live="polite">
            {picked ? <p className="v2-ok"><Check className="size-4" weight="bold" /> Docket works with {picked.domain}</p>
              : loading ? <p className="v2-muted"><Loader2 className="size-4 animate-spin" /> Looking…</p>
              : hits && hits.q === query ? (hits.list.length ? <ul>{hits.list.map((h) => <li key={h.domain}><button type="button" onClick={() => setPicked(h)}><b>{h.name}</b><span>{h.domain}</span></button></li>)}</ul>
                : <p className="v2-muted">No match yet. You can paste any Canvas link after signing up.</p>)
              : <p className="v2-muted">Free, and made by a student.</p>}
          </div>
        </div>
      </Reveal>
    </section>
  );
}
