"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { track } from "@/lib/marketing-analytics";
import { MarketingAnalytics } from "@/components/marketing/marketing-analytics";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Lock, CheckCircle2, CalendarDays, Star, CalendarClock } from "@/components/icons";
import { CanvasSyncProgress } from "@/components/canvas/canvas-sync-progress";
import { CanvasConnectFields } from "@/components/canvas/canvas-connect-fields";
import { ConnectDemo } from "@/components/onboarding/connect-demo";
import { useMe } from "@/lib/hooks";
import { fetcher } from "@/lib/types";
import { SAMPLE_WORK, dueLabel, firstName, greetingFor, todayLabel } from "@/lib/auth-preview";
import { nativeApp } from "@/lib/native-app";
import { cn } from "@/lib/utils";

// Personal email services say nothing about the school.
const PERSONAL = /^(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|mac|aol|proton|protonmail)$/;
/** "maya@nuevaschool.org" → "nuevaschool", to find the school's Canvas. */
function schoolFromEmail(email?: string | null) {
  const domain = email?.split("@")[1]?.toLowerCase() ?? "";
  const parts = domain.split(".").filter((p) => !["edu", "org", "com", "net", "k12", "us", "school", "test"].includes(p));
  const label = parts.at(-1) ?? "";
  return label.length >= 3 && !PERSONAL.test(label) ? label : undefined;
}

const noSubscribe = () => () => {};
function readPickedSchool() {
  try { return localStorage.getItem("docket-school") ?? undefined; } catch { return undefined; }
}
/* The visitor's own clock, to the hour (the server's time zone would date it wrong). */
const HOUR = 3_600_000;
const readHour = () => Math.floor(Date.now() / HOUR);
// Setup counts as finished once it's saved; until then, coming back to
// Docket brings you here instead of to an empty planner.
const markSetup = (state: "connected" | "skipped") => fetch("/api/user/setup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state }) }).catch(() => {});

type Method = "quick" | "guide" | "oauth" | null;
const EASE = [0.22, 1, 0.36, 1] as const;

/** The four things a new student should know Docket does. */
const FEATURES = [
  { icon: CheckCircle2, title: "One list for everything", text: "Every class plus your own to-dos, sorted by due date." },
  { icon: CalendarDays, title: "Your week at a glance", text: "Assignments, tests and events on one calendar." },
  { icon: CalendarClock, title: "Plan tonight in a tap", text: "What to do tonight, and how long it'll take." },
  { icon: Star, title: "Rewards for finishing", text: "XP, streaks, and icons and frames to unlock." },
] as const;

const COPY = {
  intro: { title: "Welcome to Docket.", text: "Your Canvas, made calm. Setup takes about a minute." },
  school: { title: "Which school do you go to?", text: "Docket finds your school's Canvas. Type a few letters." },
  quick: { title: "Connect Canvas.", text: "Docket reads your classes and due dates so they land in one list. Nothing to copy, no password to share." },
  app: { title: "Connect Canvas.", text: "Docket reads your classes and due dates so they land in one list. Sign in to Canvas and it does the rest." },
  guide: { title: "Make your Canvas key.", text: "A key lets Docket read your classes and due dates. Six short steps, each one plays on its own." },
  oauth: { title: "Connect Canvas.", text: "Docket reads your classes and due dates so they land in one list. Your password stays with your school." },
  paste: { title: "Paste your Canvas key.", text: "Docket connects the moment it's pasted." },
  connecting: { title: "Bringing in your classes…", text: "This takes a few seconds." },
  done: { title: "You're all set.", text: "" },
};

/** Light confetti for the finish: a few blue and warm flecks, CSS only. */
const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  left: `${6 + ((i * 53) % 88)}%`,
  delay: `${(i % 6) * 70}ms`,
  drift: `${((i * 37) % 60) - 30}px`,
  spin: `${((i * 71) % 360) - 180}deg`,
  color: ["#1b76d0", "#5b9eff", "#9cc5f7", "#ffb340", "#22a35a"][i % 5],
}));

/** What Today will look like, with their name and today's date. */
function TodayMock({ name }: { name: string }) {
  const hour = useSyncExternalStore(noSubscribe, readHour, () => 0);
  const now = hour ? new Date(hour * HOUR) : null;
  return (
    <div className="ob-mock" aria-hidden>
      <div className="ob-mock-bar"><i /><i /><i /></div>
      <div className="ob-mock-body">
        <p className="ob-mock-date">{now ? todayLabel(now) : " "}</p>
        <p className="ob-mock-greet">{now ? greetingFor(now.getHours()) : "Hello"}{name ? `, ${name}` : ""}</p>
        <p className="ob-mock-sub">3 things due this week</p>
        <ul className="ob-mock-list">
          {SAMPLE_WORK.map((w, i) => (
            <li key={w.title} className="ob-mock-row" style={{ animationDelay: `${120 + i * 60}ms` }}>
              <span className="ob-mock-check" />
              <span className="min-w-0 flex-1">
                <b>{w.title}</b>
                <small><span className="ob-mock-dot" style={{ background: w.color }} />{w.course}<span className="opacity-60"> · </span>{now ? dueLabel(w.days, now) : ""}</small>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [baseUrl, setBaseUrl] = useState("");
  const [token, setToken] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [method, setMethod] = useState<Method>(null);
  const [error, setError] = useState<string | null>(null);
  const [expiresOn, setExpiresOn] = useState<string | null>(null);
  const [done, setDone] = useState<{ count: number } | null>(null);
  const [intro, setIntro] = useState(true);
  const [backTick, setBackTick] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const { data: me } = useMe();
  // A school picked on the landing page beats a guess from the email.
  const pickedSchool = useSyncExternalStore(noSubscribe, readPickedSchool, () => undefined);
  const schoolGuess = pickedSchool ?? schoolFromEmail(me?.user?.email);
  const school = baseUrl.replace(/\.instructure\.com$/, "").split(".")[0] || "yourschool";

  const onMethod = useCallback((m: Method) => setMethod(m), []);
  const onStage = useCallback((s: 0 | 1 | 2) => setStage(s), []);

  async function connect(event: FormEvent) {
    event.preventDefault();
    if (connecting || !baseUrl || token.trim().length < 20) return;
    setError(null);
    setConnecting(true);
    try {
      const res = await fetch("/api/canvas/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, token, ...(expiresOn ? { expiresOn } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't connect");
      setToken("");
      setDone({ count: Number(data.sync?.assignmentsFound ?? 0) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't connect to Canvas");
    } finally {
      setConnecting(false);
    }
  }

  // The Mac and iPhone apps connect without the bookmark (or its demo).
  const inApp = useSyncExternalStore(noSubscribe, () => !!nativeApp(), () => false);
  const step = method ?? "quick";
  const key = done ? "done" : connecting ? "connecting" : intro ? "intro" : stage === 0 ? "school" : stage === 2 ? "paste" : step === "quick" && inApp ? "app" : step;
  const copy = COPY[key];
  const progress = done ? 3 : intro ? 0 : stage === 0 ? 1 : 2;
  const showDemo = !done && !connecting && !intro && stage === 1 && method === "quick" && !inApp;
  const showPreview = !done && !connecting && (intro || stage === 0);
  const first = firstName(me?.user?.name ?? "");

  // Slide forward or back with the step (state, not a ref, so render stays pure).
  const [seen, setSeen] = useState(progress);
  const [dir, setDir] = useState(1);
  if (seen !== progress) { setDir(progress > seen ? 1 : -1); setSeen(progress); }
  const slide = reduce ? 0 : 18;
  const pane = {
    initial: (d: number) => ({ opacity: 0, x: d * slide }),
    animate: { opacity: 1, x: 0, transition: { duration: 0.25, ease: EASE } },
    exit: (d: number) => ({ opacity: 0, x: d * -slide, transition: { duration: 0.12, ease: EASE } }),
  };

  // The live count on the finish: classes and assignments as they arrive.
  const { data: courses } = useSWR<{ courses: unknown[] }>(done ? "/api/courses" : null, fetcher, { refreshInterval: 3000 });
  const { data: work } = useSWR<{ assignments: unknown[] }>(done ? "/api/assignments" : null, fetcher, { refreshInterval: 3000 });
  const classCount = courses?.courses.length ?? 0;
  const workCount = Math.max(work?.assignments.length ?? 0, done?.count ?? 0);

  // Funnel counts only (no school, no Canvas details). See docs/marketing/analytics-measurement-plan.md.
  useEffect(() => { if (connecting) track("canvas_connect_started", { method: step }); }, [connecting, step]);
  useEffect(() => { if (done) track("canvas_connect_success", { method: step }); }, [done, step]);
  const [leaving, setLeaving] = useState(false);
  const finish = useCallback(() => {
    // The short in-app tour starts on Today.
    setLeaving(true);
    void markSetup("connected").finally(() => {
      router.push("/today");
      router.refresh();
    });
  }, [router]);
  const [skipping, setSkipping] = useState(false);
  async function continueWithoutCanvas() {
    setSkipping(true);
    await markSetup("skipped");
    router.push("/today");
    router.refresh();
  }
  const back = () => {
    setError(null);
    if (stage === 0) { setIntro(true); return; }
    if (stage === 1) { setBaseUrl(""); setToken(""); }
    setBackTick((t) => t + 1);
  };

  // Enter moves forward wherever there's one obvious next step.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.defaultPrevented || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, button, a, [contenteditable]")) return;
      if (intro && !done) { e.preventDefault(); setIntro(false); }
      else if (done && !leaving) { e.preventDefault(); finish(); }
      else if (method === "oauth" && stage === 1) { e.preventDefault(); document.querySelector<HTMLAnchorElement>(".onboarding-design .canvas-setup-step a[href]")?.click(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [intro, done, leaving, method, stage, finish]);

  const wide = showDemo || showPreview;
  const canBack = !done && !connecting && !intro;

  return (
    <div className="onboarding-design flex w-full max-w-[1080px] flex-1 flex-col">
      <MarketingAnalytics />
      {/* Welcome, School, Connect, Done: where you are, at a glance. */}
      <ol className="ob-progress mx-auto mb-4 flex w-full max-w-[420px] items-center gap-2 sm:mb-7" aria-label={`Step ${progress + 1} of 4`}>
        {["Welcome", "School", "Connect", "Done"].map((label, i) => (
          <li key={label} className="flex flex-1 flex-col gap-1.5" aria-current={i === progress ? "step" : undefined}>
            <span className="ob-progress-bar"><span style={{ transform: `scaleX(${i < progress || (done && i === progress) ? 1 : i === progress ? 0.5 : 0})` }} /></span>
            <span className={cn("text-[12px] font-medium", i <= progress ? "text-foreground" : "text-foreground-subtle")}>{label}</span>
          </li>
        ))}
      </ol>

      <div className={cn("grid min-w-0 flex-1 items-start gap-8", wide ? "lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:items-center lg:gap-14" : "mx-auto w-full max-w-[520px]")}>
        <section className="min-w-0" aria-labelledby="ob-title">
          {canBack && (
            <button type="button" onClick={back} className="ob-back mb-2 -ml-2 inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-[13px] font-medium text-foreground-muted transition-colors hover:text-foreground">
              <ArrowLeft className="size-3.5" /> Back
            </button>
          )}
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.header key={key} custom={dir} variants={pane} initial="initial" animate="animate" exit="exit" className={cn("mb-5", done && "sr-only")}>
              <h1 id="ob-title" className="text-balance text-[clamp(28px,min(4.2vw,5.4vh),42px)] font-semibold leading-[1.06] tracking-[-0.035em] text-foreground">{key === "intro" && first ? `Hi ${first}. ${copy.title}` : copy.title}</h1>
              {copy.text && <p className="mt-2 max-w-[420px] text-[15px] leading-relaxed text-foreground-muted">{copy.text}</p>}
            </motion.header>
          </AnimatePresence>

          <AnimatePresence mode="wait" initial={false} custom={dir}>
            {done ? (
              <motion.div key="done" custom={dir} variants={pane} initial="initial" animate="animate" exit="exit" role="status" className="onboarding-done glass relative flex flex-col items-center overflow-hidden rounded-[28px] px-5 py-8 text-center sm:px-8">
                <span className="ob-confetti" aria-hidden>
                  {CONFETTI.map((c, i) => <i key={i} style={{ left: c.left, animationDelay: c.delay, background: c.color, "--drift": c.drift, "--spin": c.spin } as CSSProperties} />)}
                </span>
                <svg viewBox="0 0 64 64" className="size-[72px]" aria-hidden>
                  <motion.circle cx="32" cy="32" r="29" fill="var(--accent)" initial={reduce ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} style={{ transformOrigin: "32px 32px" }} />
                  <motion.path d="M19 33l9 9 17-19" fill="none" stroke="white" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.25, ease: EASE }} />
                </svg>
                <p className="mt-4 text-[28px] font-semibold tracking-[-0.03em] text-foreground">{first ? `You're all set, ${first}!` : "You're all set!"}</p>
                <p className="mt-1.5 text-[16px] tabular-nums text-foreground-muted" aria-live="polite">
                  {classCount || workCount
                    ? <>{classCount > 0 && <><b className="font-semibold text-foreground">{classCount}</b> class{classCount === 1 ? "" : "es"}, </>}<b className="font-semibold text-foreground">{workCount}</b> assignment{workCount === 1 ? "" : "s"} imported</>
                    : "Your classes are coming in from Canvas."}
                </p>
                <button type="button" onClick={finish} disabled={leaving} autoFocus className="glass-tint mt-7 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full px-8 text-[16px] font-semibold text-accent-foreground transition-[scale,opacity] duration-150 active:scale-[0.98] disabled:opacity-70">
                  Open Docket <ArrowRight className="size-4" />
                </button>
                <p className="mt-2.5 text-[12px] text-foreground-subtle">A one-minute tour starts on Today. Skip it any time.</p>
              </motion.div>
            ) : intro ? (
              <motion.div key="intro" custom={dir} variants={pane} initial="initial" animate="animate" exit="exit" className="flex flex-col gap-5">
                <ul className="grid grid-cols-2 gap-2">
                  {FEATURES.map(({ icon: Icon, title, text }) => (
                    <li key={title} className="ob-feature glass-lite flex flex-col gap-2 rounded-[18px] p-3 sm:p-3.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent">
                        <Icon className="size-[18px]" weight="duotone" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[14px] font-semibold leading-tight text-foreground">{title}</span>
                        <span className="mt-0.5 block text-[13px] leading-snug text-foreground-muted">{text}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => setIntro(false)} autoFocus className="glass-tint inline-flex min-h-12 items-center justify-center gap-2 self-stretch rounded-full px-8 text-[16px] font-semibold text-accent-foreground transition-[scale] duration-150 active:scale-[0.98] sm:self-start">
                  Get started <ArrowRight className="size-4" />
                </button>
              </motion.div>
            ) : connecting ? (
              <motion.div key="connecting" custom={dir} variants={pane} initial="initial" animate="animate" exit="exit" className="glass rounded-[24px] p-6"><CanvasSyncProgress /></motion.div>
            ) : null}
          </AnimatePresence>

          {showDemo && <ConnectDemo school={school} className="mb-5 lg:hidden" />}
          <form ref={formRef} onSubmit={connect} className={connecting || done || intro ? "hidden" : "ob-form flex flex-col gap-4"}>
            {me && <CanvasConnectFields baseUrl={baseUrl} onBaseUrlChange={setBaseUrl} token={token} onTokenChange={setToken} onStageChange={onStage} onMethodChange={onMethod} onExpiresOnChange={setExpiresOn} initialSchoolQuery={schoolGuess} backTick={backTick} autoFocusUrl />}
            {error && (
              <div role="alert" className="ob-error rounded-[16px] px-4 py-3.5">
                <p className="text-[14px] font-semibold text-foreground">Canvas didn&apos;t connect</p>
                <p className="mt-0.5 text-[14px] leading-relaxed text-foreground-muted">{error}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-foreground-muted">Check that you copied the whole key from Canvas and picked the right school. A fresh key from Canvas fixes most problems.</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button type="button" onClick={() => { setError(null); formRef.current?.requestSubmit(); }} className="glass-tint inline-flex min-h-9 items-center rounded-full px-4 text-[13px] font-semibold text-accent-foreground">Try again</button>
                  <button type="button" onClick={() => { setError(null); setToken(""); }} className="hover-surface inline-flex min-h-9 items-center rounded-full px-3 text-[13px] font-medium text-foreground">Use a new key</button>
                </div>
              </div>
            )}
          </form>

          {!done && !connecting && !intro && <div className="mt-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="flex items-center gap-2 text-[12.5px] text-foreground-subtle"><Lock className="size-3.5 shrink-0" />Your Canvas password never leaves your school.</p>
            <button type="button" disabled={skipping} onClick={() => void continueWithoutCanvas()} title="Use Docket for your own tasks and calendar. Connect Canvas any time in Settings." className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 text-[13px] font-medium text-foreground-muted transition-colors hover:text-foreground disabled:opacity-50">Continue without Canvas <ArrowRight className="size-3.5" /></button>
          </div>}
        </section>

        {wide && <motion.aside key={showDemo ? "demo" : "preview"} initial={{ opacity: 0, scale: reduce ? 1 : 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.28, ease: EASE }} className="hidden min-w-0 lg:block" aria-hidden={showPreview || undefined}>
          {showDemo ? <ConnectDemo school={school} /> : <TodayMock name={first} />}
        </motion.aside>}
      </div>
    </div>
  );
}
