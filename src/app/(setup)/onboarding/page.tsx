"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, Lock, Moon } from "@/components/icons";
import { funnel } from "@/lib/funnel-client";
import { MarketingAnalytics } from "@/components/marketing/marketing-analytics";
import { DocketWordmark } from "@/components/logo";
import { useMe } from "@/lib/hooks";
import { fetcher, type AssignmentDTO, type CourseDTO } from "@/lib/types";
import { firstName } from "@/lib/auth-preview";
import { TERMS_VERSION } from "@/lib/legal";
import { schoolSearchFor } from "@/lib/school-detect";
import { friendlyCourseName } from "@/lib/course-name";
import { shortTitle, type Goal, type StudyTime } from "@/lib/first-plan";
import { useSetupNeedsTerms } from "@/components/onboarding/v2/setup-terms";
import { SchoolStep } from "@/components/onboarding/v2/school-step";
import { CanvasConnect, BLOCKED_COPY, type BlockedReason, type ConnectMode, type TokenOpts } from "@/components/onboarding/v2/canvas-connect";
import { BookmarkDemo, ConsentDemo, TokenDemo } from "@/components/onboarding/v2/connect-demos";
import { FeedDemo } from "@/components/onboarding/v2/feed-demo";
import { BuildPanel, type BuildPhase } from "@/components/onboarding/v2/build-step";
import { FloatingTags, PlannerAssembly, SchoolVisual, TodayPreview, classColor, type PreviewRow } from "@/components/onboarding/v2/visuals";
import { BuildStage, OnboardingLight } from "@/components/onboarding/v2/feel";
import { ModePicker } from "@/components/settings/mode-picker";
import { useFun } from "@/lib/use-fun";
import { importLine, useCanvasImport } from "@/lib/canvas/import-runner";
import { useCanvasBuild } from "@/components/onboarding/v2/use-canvas-build";
import "@/components/onboarding/v2/onboarding.css";

const STEPS = ["Welcome", "School", "Connect", "Build", "Done"] as const;
type Step = 0 | 1 | 2 | 3 | 4;
const noSubscribe = () => () => {};
const readPickedSchool = () => { try { return localStorage.getItem("docket-school") ?? undefined; } catch { return undefined; } };
// Where the student was (School or Connect, and the school), so coming
// back to setup picks up there instead of at Welcome. Kept a week.
const RESUME_KEY = "docket-onboarding-resume";
type Resume = { step: 1 | 2; school: { host: string; name: string } | null; at: number; uid?: string };
function readResume(): Resume | null {
  try {
    const r = JSON.parse(localStorage.getItem(RESUME_KEY) ?? "null") as Resume | null;
    return r && (r.step === 1 || r.step === 2) && Date.now() - r.at < 7 * 86_400_000 ? r : null;
  } catch { return null; }
}
const isPhone = () => typeof navigator !== "undefined" && /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent);
// Setup counts as finished once it's saved; until then, coming back to
// Docket brings you here instead of to an empty planner.
const markSetup = (state: "connected" | "skipped") => fetch("/api/user/setup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state }) }).catch(() => {});

const POINTS = [
  { icon: CheckCircle2, text: "Every class in one list, sorted by due date" },
  { icon: CalendarDays, text: "Your whole week on one calendar" },
  { icon: Moon, text: "A plan for tonight, made for you" },
] as const;

// One spring for everything that moves between steps.
const SHARED = { type: "spring", stiffness: 380, damping: 36, mass: 0.9 } as const;

const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  left: `${4 + ((i * 47) % 92)}%`,
  delay: `${(i % 7) * 60}ms`,
  drift: `${((i * 37) % 80) - 40}px`,
  spin: `${((i * 71) % 360) - 180}deg`,
  color: ["#1b76d0", "#5b9eff", "#9cc5f7", "#ffb340", "#22a35a"][i % 5],
}));

export default function OnboardingPage() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const { data: me } = useMe();
  const needsTerms = useSetupNeedsTerms();
  const first = firstName(me?.user?.name ?? "");
  const timezone = useMemo(() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return "America/New_York"; } }, []);

  const [step, setStep] = useState<Step>(0);
  const [dir, setDir] = useState(1);
  const go = useCallback((s: Step) => { setDir(s > step ? 1 : -1); setStep(s); }, [step]);

  // School: a pick from the landing page wins, then the email's domain.
  const picked = useSyncExternalStore(noSubscribe, readPickedSchool, () => undefined);
  // The Canvas classmates with the same school email use (2+), when known.
  const { data: learned } = useSWR<{ host: string | null }>(me?.user ? "/api/canvas/school-guess" : null, fetcher, { revalidateOnFocus: false });
  // The email's school guess, until a search for it comes back empty.
  const [guessMissed, setGuessMissed] = useState(false);
  const onGuessMiss = useCallback(() => setGuessMissed(true), []);
  const guess = guessMissed ? null : schoolSearchFor(picked, me?.user?.email, learned?.host);
  const [school, setSchool] = useState<{ host: string; name: string } | null>(null);

  // Back after leaving part way: pick up on the School or Connect step.
  // Until then, a saved spot hides the Welcome step, so it doesn't flash,
  // and the jump remounts the column so Welcome's exit animation doesn't play.
  const resumed = useRef(false);
  const hasResume = useSyncExternalStore(noSubscribe, () => readResume() !== null, () => false);
  const [settled, setSettled] = useState(false);
  const [jumped, setJumped] = useState(false);
  const uid = me?.user?.id;
  useEffect(() => {
    if (resumed.current || !uid) return;
    resumed.current = true;
    const r = readResume();
    const t = setTimeout(() => {
      // Only this account's spot (a shared computer has someone else's).
      if (r && (!r.uid || r.uid === uid)) {
        if (r.school) setSchool(r.school);
        setDir(1);
        setStep(r.step === 2 && r.school ? 2 : 1);
        setJumped(true);
      }
      setSettled(true);
    }, 0);
    return () => clearTimeout(t);
  }, [uid]);
  useEffect(() => {
    if (step !== 1 && step !== 2) return;
    try { localStorage.setItem(RESUME_KEY, JSON.stringify({ step, school, at: Date.now(), uid } satisfies Resume)); } catch { /* fine */ }
    if (step === 2 && school) { funnel("school_found"); funnel("connect_shown"); }
  }, [step, school, uid]);

  // Welcome (+ Terms, folded in).
  const [accepting, setAccepting] = useState(false);
  const [welcomeError, setWelcomeError] = useState<string | null>(null);
  async function start() {
    if (needsTerms) {
      setAccepting(true);
      setWelcomeError(null);
      try {
        const res = await fetch("/api/legal/accept", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: TERMS_VERSION, agree: true }) });
        if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn't save that. Try again.");
      } catch (err) {
        setWelcomeError(err instanceof Error ? err.message : "Couldn't save that. Try again.");
        setAccepting(false);
        return;
      }
      setAccepting(false);
    }
    go(1);
  }

  // Connect.
  const [mode, setModeState] = useState<ConnectMode>("check");
  const [blocked, setBlocked] = useState<BlockedReason>("school");
  const setMode = useCallback((m: ConnectMode, reason?: BlockedReason) => { setModeState(m); if (reason) setBlocked(reason); }, []);
  const pickSchool = useCallback((s: { host: string; name: string } | null) => { setSchool(s); }, []);

  // Connecting moves to Building at once; a failure (or 25 seconds with
  // nothing from Canvas) comes back here with the error and other ways.
  const build = useCanvasBuild({
    onStart: () => { setDir(1); setStep(3); },
    onFail: () => { setDir(-1); setStep(2); funnel("connect_error", "build_failed"); },
  });
  const { job, run, progress, outcome, startedAt } = build;
  const imported = useCanvasImport();
  const connectError = build.error;
  const setConnectError = build.setError;
  const connectFeed = useCallback((url: string, host: string) => {
    if (school?.host !== host) pickSchool({ host, name: host });
    void run("feed", () => fetch("/api/canvas/feed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ feedUrl: url }) }));
  }, [run, school, pickSchool]);
  // Every key (bookmark or pasted) is saved the same way
  // the extension saves its key: /api/canvas/connect.
  const connectToken = useCallback((value: string, opts: TokenOpts = {}) => {
    const expires = opts.expiresOn;
    if (opts.via === "bookmark") funnel("bookmark_used");
    void run(opts.via ?? "token", () => fetch("/api/canvas/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ baseUrl: opts.host ?? school?.host ?? "", token: value, background: true, ...(expires ? { expiresOn: expires } : {}) }) }));
  }, [run, school]);
  const bookmarkSaved = useCallback(() => { funnel("bookmark_used"); void run("bookmark", async () => new Response("{}", { status: 200 })); }, [run]);
  const connectExtension = useCallback((result: Promise<Response>, cancel: () => void) => { void run("extension", () => result, cancel); }, [run]);

  // Building: classes show the moment they're in, then their work, polled
  // fast until the first sync is done (or 25 seconds pass).
  const building = step >= 3 && !!job;
  const watching = step === 3 && !outcome;
  const { data: coursesData } = useSWR<{ courses: CourseDTO[] }>(building && (progress?.classes || outcome) ? "/api/courses" : null, fetcher, { refreshInterval: watching ? 1500 : 0 });
  const { data: workData } = useSWR<{ assignments: AssignmentDTO[]; timezone: string }>(building && (progress?.assignments || outcome) ? "/api/assignments" : null, fetcher, { refreshInterval: watching ? 1500 : 0 });
  const courses = useMemo(() => (coursesData?.courses ?? []).filter((c) => c.isActive && !c.archived).map((c, i) => ({ id: c.id, name: friendlyCourseName(c.courseCode, c.name), color: classColor(c.color, i) })), [coursesData]);
  const colorOf = useMemo(() => new Map(courses.map((c) => [c.id, c.color])), [courses]);
  const open = useMemo(() => (workData?.assignments ?? []).filter((a) => !a.hidden && (a.status === "upcoming" || a.status === "due_today") && a.dueAt).sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!)), [workData]);
  const items = useMemo(() => open.map((a) => ({ id: a.id, title: a.name, color: colorOf.get(a.courseId) ?? classColor(a.course.color, 0), due: a.dueAt })), [open, colorOf]);
  const tz = workData?.timezone ?? timezone;
  // The reading beat shows for a moment even when Canvas answers instantly.
  const [heldFor, setHeldFor] = useState(0);
  useEffect(() => {
    if (!startedAt) return;
    const t = setTimeout(() => setHeldFor(startedAt), Math.max(0, 1600 - (Date.now() - startedAt)));
    return () => clearTimeout(t);
  }, [startedAt]);
  const held = !!startedAt && heldFor === startedAt;
  const loaded = !!outcome && held && (!!coursesData || !progress?.classes) && (!!workData || !progress?.assignments);
  const classCount = Math.max(courses.length, progress?.classes ?? 0, job?.classes ?? 0);
  const workCount = Math.max(workData?.assignments.length ?? 0, progress?.assignments ?? 0, job?.assignments ?? 0);
  const phase: BuildPhase = loaded ? "ready" : classCount ? "assembling" : "reading";
  const empty = loaded && !classCount && !workCount;
  const partial = loaded && !!outcome?.partial;
  const slow = !outcome && startedAt > 0 && held;

  // Two tap-only questions while it works, then the first plan.
  const [study, setStudy] = useState<StudyTime | null | "skip">(null);
  const [goal, setGoal] = useState<Goal | null | "skip">(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [plan, setPlan] = useState<{ text: string; ai: boolean } | null>(null);
  const [planBusy, setPlanBusy] = useState(false);
  const asked = useRef(false);
  useEffect(() => {
    if (!loaded || study === null || goal === null || asked.current) return;
    asked.current = true;
    setPlanBusy(true);
    const controller = new AbortController();
    const fallback = setTimeout(() => controller.abort(), 9000);
    fetch("/api/onboarding/first-plan", { method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal, body: JSON.stringify({ study: study === "skip" ? null : study, goal: goal === "skip" ? null : goal }) })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { text: string; ai: boolean }) => setPlan({ text: d.text, ai: d.ai }))
      // Busy AI or a slow network: the plain plan from what's on screen.
      .catch(() => {
        const top = open[0];
        setPlan({ text: top ? `Tonight: start with ${shortTitle(top.name)}. Everything else is in order on Today.` : "You're all clear for now. New work shows up here as soon as Canvas has it.", ai: false });
      })
      .finally(() => { clearTimeout(fallback); setPlanBusy(false); });
  }, [loaded, study, goal, open]);

  // Done.
  const [leaving, setLeaving] = useState(false);
  const funMode = useFun();
  useEffect(() => { if (job?.state === "done") funnel("token_saved"); }, [job?.state]);
  const finish = useCallback(() => {
    setLeaving(true);
    // Not picked: Simple, saved so the one-time sheet doesn't ask again.
    if (!funMode.chosen) void funMode.choose(false).catch(() => {});
    try {
      localStorage.removeItem(RESUME_KEY);
    } catch { /* storage can be off */ }
    // Today opens the full tour on its own for a new account
    // (components/onboarding/tour-context.tsx, first 3 days).
    void markSetup("connected").finally(() => { router.push("/today"); router.refresh(); });
  }, [router, funMode]);
  const [skipping, setSkipping] = useState(false);
  async function skip(later = false) {
    setSkipping(true);
    funnel(later ? "finish_later" : "skipped");
    try { localStorage.removeItem(RESUME_KEY); if (later) localStorage.setItem("docket-connect-later", "1"); } catch { /* fine */ }
    await markSetup("skipped");
    router.push("/today");
    router.refresh();
  }

  // Enter moves forward wherever there's one obvious next step.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.defaultPrevented || e.isComposing) return;
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select, button, a, [contenteditable]")) return;
      if (step === 0 && !accepting) { e.preventDefault(); void start(); }
      else if (step === 1 && school) { e.preventDefault(); go(2); }
      else if (step === 4 && !leaving) { e.preventDefault(); finish(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const previewRows: PreviewRow[] = open.slice(0, 4).map((a) => ({ id: a.id, title: a.name, course: friendlyCourseName(a.course.courseCode, a.course.name), color: colorOf.get(a.courseId) ?? "#3f8fd8", due: dueText(a.dueAt!, tz) }));
  const canBack = step === 1 || step === 2;
  const host = school?.host ?? "";

  const title = (() => {
    switch (step) {
      case 0: return <>{first ? `Hi ${first}. ` : ""}Welcome to <em>Docket</em>.</>;
      case 1: return guess ? <>Is this your <em>school</em>?</> : <>Which <em>school</em> do you go to?</>;
      case 2: return mode === "feed" ? <>Connect Canvas in <em>one paste</em>.</> : mode === "manual" ? <>Connect with an <em>access key</em>.</> : mode === "blocked" ? <>{BLOCKED_COPY[blocked].title.replace(/ No problem\.$/, "")} <em>No problem.</em></> : mode === "bookmark" ? <>Connect with <em>a bookmark</em>.</> : <>Connect your <em>Canvas</em>.</>;
      case 3: return empty || (job?.state === "done" && phase !== "ready") ? <>You&apos;re <em>connected</em>.</> : phase === "ready" ? <>Your planner is <em>built</em>.</> : <>Building your <em>planner</em>…</>;
      case 4: return <>{first ? `You're all set, ${first}.` : "You're all set."} Your planner is <em>ready</em>.</>;
    }
  })();
  const sub = [
    "Every assignment from Canvas, in one calm place. Setup takes about a minute.",
    guess ? "Tap your school to confirm, or search for yours." : "Type a few letters, or paste any link from your school's Canvas.",
    mode === "feed" ? "Due dates only: no grades, missing or done work. Your Canvas Calendar Feed has every due date for every class." : mode === "manual" ? "Make a key in Canvas settings and paste it here. It brings in everything: missing work, what's done and grades." : mode === "blocked" ? BLOCKED_COPY[blocked].line : mode === "bookmark" ? "Works where extensions are blocked, and brings in the same things: missing work, what's done and grades." : mode === "install" ? "Add the free Docket extension, then one click and every class is in. About a minute." : "One click brings in every class, due date, missing assignment and grade.",
    empty ? "Canvas has nothing due yet. New work shows up here as soon as teachers post it." : partial ? "Your classes are in. The rest keeps arriving in the background while you look around." : loaded ? "Every class and due date is in. Two quick taps and Docket writes your first plan." : slow ? "Still reading Canvas. Big schedules take a little longer." : "Docket is reading your classes and due dates from Canvas.",
    empty ? "Nothing is due yet, so Today starts clear." : "Everything from Canvas is in. Here's your Today.",
  ][step];

  return (
    <div className="ob2">
      <MarketingAnalytics />
      <section key={jumped ? "resumed" : "fresh"} className="ob2-left" aria-labelledby="ob2-title" style={hasResume && !settled ? { visibility: "hidden" } : undefined}>
        <div className="ob2-top">
          <Link href="/today" aria-label="Docket home" className="-ml-1 rounded-full p-1"><DocketWordmark size={26} /></Link>
          {canBack && (
            <button type="button" onClick={() => { setConnectError(null); go((step - 1) as Step); }} className="ob2-link -mr-2">
              <ArrowLeft className="size-3.5" /> Back
            </button>
          )}
        </div>
        <ol className="ob2-progress" aria-label={`Step ${step + 1} of 5: ${STEPS[step]}`}>
          {STEPS.map((label, i) => (
            <li key={label} data-on={i <= step ? "" : undefined} aria-current={i === step ? "step" : undefined}>
              <span className="ob2-progress-bar"><span style={{ transform: `scaleX(${i < step || (i === step && step === 4) ? 1 : i === step ? (step === 3 ? (loaded ? 0.85 : 0.4) : 0.5) : 0})` }} /></span>
              <span className="ob2-progress-label">{label}</span>
            </li>
          ))}
        </ol>

        <div className="ob2-body">
          <LayoutGroup>
          {/* Shared across steps: the heading stays put and glides to its new
              place while its words cross-fade; the step below slides in. */}
          <motion.div layout="position" transition={SHARED} className="ob2-head">
            {step === 4 && (
              <svg viewBox="0 0 64 64" className="ob2-check mb-4" aria-hidden>
                <motion.circle cx="32" cy="32" r="30" fill="var(--accent)" initial={reduce ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} style={{ transformOrigin: "32px 32px" }} />
                <motion.path d="M19 33l9 9 17-19" fill="none" stroke="white" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.25, ease: [0.22, 1, 0.36, 1] }} />
              </svg>
            )}
            <h1 id="ob2-title" className="ob2-title">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={`${step}-${mode}-${phase}-${empty}`} className="block" initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 * dir }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 * dir, transition: { duration: 0.14 } }} transition={SHARED}>{title}</motion.span>
              </AnimatePresence>
            </h1>
            <p className="ob2-sub">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={sub} className="block" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.24, delay: 0.05 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>{sub}</motion.span>
              </AnimatePresence>
            </p>
          </motion.div>
          <motion.div layout="position" transition={SHARED} key={step} className="ob2-step" data-dir={dir}>

            <div className="mt-[clamp(16px,3vh,28px)]">
              {step === 0 && (
                <>
                  <ul className="ob2-points">
                    {POINTS.map(({ icon: Icon, text }, i) => (
                      <li key={text} className="ob2-point ob2-rise" style={{ animationDelay: `${80 + i * 60}ms` }}><span><Icon className="size-[18px]" weight="duotone" /></span><span>{text}</span></li>
                    ))}
                  </ul>
                  <motion.button layoutId="ob2-cta" layout="position" transition={SHARED} type="button" onClick={() => void start()} disabled={accepting} autoFocus className="glass-tint ob2-cta">Get started <ArrowRight className="size-4" /></motion.button>
                  {needsTerms && <p className="ob2-legal">By continuing, you agree to the <a href="/terms" target="_blank">Terms</a> and <a href="/privacy" target="_blank">Privacy Policy</a>. You must be 13 or older.</p>}
                  {welcomeError && <p role="alert" className="ob2-hint" data-tone="warn">{welcomeError}</p>}
                </>
              )}
              {step === 1 && me && (
                <SchoolStep guess={guess} picked={school} onPick={pickSchool} onConfirm={() => { if (school) go(2); }} onGuessMiss={onGuessMiss} />
              )}
              {step === 2 && host && (
                <>
                  <CanvasConnect host={host} busy={!!job} error={connectError} onMode={setMode} onExtensionAllowed={connectExtension} onFeed={connectFeed} onToken={connectToken} pageTitle onBookmarkSaved={bookmarkSaved} />
                  <p className="ob2-trust"><Lock className="mt-0.5 size-3.5 shrink-0" />Docket never sees your Canvas password, and you can remove Docket from Canvas any time.</p>
                  {mode === "manual" && isPhone() && (
                    <button type="button" disabled={skipping} onClick={() => void skip(true)} className="glass-control mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-full px-4 text-[15px] font-semibold text-foreground">I&apos;ll finish on my computer</button>
                  )}
                </>
              )}
              {step === 3 && (
                <>
                  <div className="ob2-phone-visual">
                    <PlannerAssembly courses={courses} items={items} timezone={tz} loading={!loaded} compact />
                  </div>
                  <BuildPanel phase={phase} classes={classCount} assignments={workCount} importing={imported.phase === "importing" ? importLine(imported) : null} study={study} goal={goal} onStudy={setStudy} onGoal={setGoal} onPreview={setPreview} plan={plan?.text ?? null} planBusy={planBusy} onContinue={() => go(4)} />
                </>
              )}
              {step === 4 && (
                <>
                  <div className="ob2-phone-visual" data-optional="">
                    <TodayPreview name={first} rows={previewRows.slice(0, 2)} plan={plan?.text} />
                  </div>
                  {/* Simple or Fun, asked once (lib/fun-mode.ts). Opening
                      Docket without picking keeps Simple. */}
                  <div className="ob2-rise mb-4" style={{ animationDelay: "120ms" }}>
                    <p className="mb-2 text-[14px] font-semibold text-foreground">How do you want Docket?</p>
                    <ModePicker compact />
                  </div>
                  <motion.button layoutId="ob2-cta" layout="position" transition={SHARED} type="button" onClick={finish} disabled={leaving} autoFocus className="glass-tint ob2-cta">Open Docket <ArrowRight className="size-4" /></motion.button>
                  {job?.via === "feed" && <p className="mt-2.5 text-center text-[12.5px] text-foreground-subtle">Grades and turning in come with a fuller connection. Add it any time in Settings.</p>}
                </>
              )}
            </div>
          </motion.div>
          </LayoutGroup>
        </div>

        <div className="ob2-foot">
          {(step === 1 || step === 2) && (
            <button type="button" disabled={skipping} onClick={() => void skip()} title="Use Docket for your own tasks and calendar. Today keeps a Connect Canvas button ready." className="ob2-link -ml-2">Skip for now</button>
          )}
        </div>
      </section>

      {step === 4 && <span className="ob2-confetti ob2-confetti-phone" aria-hidden>{CONFETTI.slice(0, 14).map((c, i) => <i key={i} style={{ left: c.left, animationDelay: c.delay, background: c.color, "--drift": c.drift, "--spin": c.spin } as CSSProperties} />)}</span>}
      <OnboardingLight />
      <aside className="ob2-stage" aria-hidden>
        {step === 4 && <span className="ob2-confetti">{CONFETTI.map((c, i) => <i key={i} style={{ left: c.left, animationDelay: c.delay, background: c.color, "--drift": c.drift, "--spin": c.spin } as CSSProperties} />)}</span>}
        <div key={step === 2 ? (mode === "manual" || mode === "feed" || mode === "bookmark" ? mode : mode === "blocked" ? "bookmark" : "ext") : step} className="ob2-stage-inner">
          <motion.span layoutId="ob2-glow" transition={SHARED} className="ob2-glow" data-step={step} />
          {step === 0 && <><TodayPreview name={first} subtitle={accepting ? "Setting things up…" : "3 things due this week"} /><FloatingTags /></>}
          {step === 1 && <SchoolVisual school={school?.name ?? null} host={school?.host ?? null} />}
          {step === 2 && (mode === "feed" ? <FeedDemo host={host || "yourschool.instructure.com"} /> : mode === "manual" ? <TokenDemo host={host || "yourschool.instructure.com"} /> : mode === "bookmark" || mode === "blocked" ? <BookmarkDemo host={host || "yourschool.instructure.com"} /> : <ConsentDemo host={host || "yourschool.instructure.com"} />)}
          {step === 3 && <BuildStage thinking={!loaded || planBusy} study={study} goal={goal} preview={preview} plan={plan?.text ?? null} ready={loaded}><PlannerAssembly courses={courses} items={items} timezone={tz} loading={!loaded} /></BuildStage>}
          {step === 4 && <TodayPreview name={first} rows={previewRows} plan={plan?.text} />}
        </div>
      </aside>
    </div>
  );
}

function dueText(iso: string, tz: string): string {
  const d = new Date(iso);
  const day = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: tz });
  const today = new Date();
  const tomorrow = new Date(Date.now() + 86_400_000);
  if (day(d) === day(today)) return "Due tonight";
  if (day(d) === day(tomorrow)) return "Due tomorrow";
  return `Due ${d.toLocaleDateString("en-US", { weekday: "long", timeZone: tz })}`;
}
