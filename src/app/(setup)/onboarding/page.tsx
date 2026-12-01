"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { track } from "@/lib/marketing-analytics";
import { MarketingAnalytics } from "@/components/marketing/marketing-analytics";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Lock, CheckCircle2, CalendarDays, Star, CalendarClock } from "@/components/icons";
import { useTheme } from "@/components/theme-provider";
import { sceneAsset } from "@/lib/theme-scenes";
import { THEMES } from "@/lib/theme-catalog";
import { CanvasSyncProgress } from "@/components/canvas/canvas-sync-progress";
import { CanvasConnectFields } from "@/components/canvas/canvas-connect-fields";
import { ConnectDemo } from "@/components/onboarding/connect-demo";
import { useMe } from "@/lib/hooks";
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

type Method = "quick" | "guide" | "oauth" | null;
const EASE = [0.22, 1, 0.36, 1] as const;

/** The four things a new student should know Docket does, Apple "What's New" style. */
const FEATURES = [
  { icon: CheckCircle2, title: "Everything due, one list", text: "Every class from Canvas plus your own to-dos, sorted by when they're due." },
  { icon: CalendarDays, title: "Your week at a glance", text: "Assignments, tests and your own events together on one calendar." },
  { icon: CalendarClock, title: "Plan tonight in a tap", text: "Docket suggests what to do tonight and how long it'll take." },
  { icon: Star, title: "Rewards for finishing", text: "XP, streaks, and a shop of icons and frames you unlock." },
] as const;

/** Looks to pick from at the end (more in Customize later). */
const LOOKS = THEMES.filter((t) => "featured" in t && t.featured).map((t) => ({ id: t.id, label: t.name }));

const COPY = {
  intro: { title: "Welcome to Docket.", text: "Your Canvas, made calm. Here's what you get. Setup takes about a minute." },
  school: { title: "Which school do you go to?", text: "Docket finds your school's Canvas. Type a few letters." },
  quick: { title: "Connect Canvas in three clicks.", text: "Nothing to copy, no password to share. Watch how, then do the same." },
  app: { title: "Connect Canvas.", text: "Sign in to your Canvas and Docket does the rest. Nothing to copy, no password to share." },
  guide: { title: "Make your Canvas key.", text: "Six short steps. Each one plays on its own so you can follow along." },
  oauth: { title: "Sign in with Canvas.", text: "Approve Docket at your school and you're done." },
  paste: { title: "Paste your Canvas key.", text: "Docket connects the moment it's pasted." },
  connecting: { title: "Bringing in your classes…", text: "This takes a few seconds." },
  done: { title: "You're all set.", text: "" },
};

export default function OnboardingPage() {
  const router = useRouter();
  const [baseUrl, setBaseUrl] = useState("");
  const [token, setToken] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [method, setMethod] = useState<Method>(null);
  const [error, setError] = useState<string | null>(null);
  const [expiresOn, setExpiresOn] = useState<string | null>(null);
  const [done, setDone] = useState<{ count: number } | null>(null);
  const [intro, setIntro] = useState(true);
  const { scene, setScene } = useTheme();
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
  const first = (me?.user?.name ?? "").split(" ")[0];
  // Funnel counts only (no school, no Canvas details). See docs/marketing/analytics-measurement-plan.md.
  useEffect(() => { if (connecting) track("canvas_connect_started", { method: step }); }, [connecting, step]);
  useEffect(() => { if (done) track("canvas_connect_success", { method: step }); }, [done, step]);
  function finish(tour: boolean) {
    // "Jump right in" skips the in-app tour; "Show me around" lets it start on Today.
    if (!tour) try { localStorage.setItem("docket-tour-seen", "1"); } catch {}
    void markSetup("connected").finally(() => {
      router.push("/today");
      router.refresh();
    });
  }
  // Setup counts as finished once it's saved; until then, coming back to
  // Docket brings you here instead of to an empty planner.
  const markSetup = (state: "connected" | "skipped") => fetch("/api/user/setup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state }) }).catch(() => {});
  const [skipping, setSkipping] = useState(false);
  async function continueWithoutCanvas() {
    setSkipping(true);
    await markSetup("skipped");
    router.push("/today");
    router.refresh();
  }
  const wide = showDemo || showPreview;

  return (
    <div className="onboarding-design flex w-full max-w-[1120px] flex-1 flex-col py-2 sm:py-6">
      <MarketingAnalytics />
      {/* School, Connect, Done: where you are, at a glance. */}
      <ol className="ob-progress glass-lite mx-auto mb-8 flex w-full max-w-[440px] items-center gap-2 rounded-[18px] px-3.5 pb-2 pt-2.5 sm:mb-12" aria-label={`Step ${progress + 1} of 4`}>
        {["Welcome", "School", "Connect", "Done"].map((label, i) => (
          <li key={label} className="flex flex-1 flex-col gap-2" aria-current={i === progress ? "step" : undefined}>
            <span className="ob-progress-bar"><span style={{ transform: `scaleX(${i < progress || (done && i === progress) ? 1 : i === progress ? 0.5 : 0})` }} /></span>
            <span className={cn("text-[12px] font-medium", i <= progress ? "text-foreground" : "text-foreground-subtle")}>{label}</span>
          </li>
        ))}
      </ol>

      <div className={cn("grid min-w-0 flex-1 items-start gap-10", wide ? "lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:gap-16" : "mx-auto w-full max-w-[560px]")}>
        <section className="min-w-0" aria-labelledby="ob-title">
          <AnimatePresence mode="wait" initial={false}>
            <motion.header key={key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4, transition: { duration: 0.1, ease: EASE } }} transition={{ duration: 0.24, ease: EASE }} className={cn("mb-7", done && "sr-only")}>
              <h1 id="ob-title" className="text-balance text-[clamp(30px,4.2vw,44px)] font-semibold leading-[1.04] tracking-[-0.035em] text-foreground">{key === "intro" && first ? `Hi ${first}. ${copy.title}` : copy.title}</h1>
              {copy.text && <p className="mt-3 max-w-[420px] text-[16px] leading-relaxed text-foreground-muted">{copy.text}</p>}
            </motion.header>
          </AnimatePresence>

          {done ? (
            <div role="status" className="onboarding-done glass flex flex-col items-center rounded-[28px] px-5 py-9 text-center sm:px-8">
              <svg viewBox="0 0 64 64" className="size-20" aria-hidden>
                <motion.circle cx="32" cy="32" r="29" fill="var(--success, #16a34a)" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} style={{ transformOrigin: "32px 32px" }} />
                <motion.path d="M19 33l9 9 17-19" fill="none" stroke="white" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.25, ease: EASE }} />
              </svg>
              <p className="mt-5 text-[30px] font-semibold tracking-[-0.03em] text-foreground">You&apos;re connected!</p>
              <p className="mt-1.5 text-[16px] text-foreground-muted">{done.count ? `${done.count} assignment${done.count === 1 ? "" : "s"} came in from Canvas.` : "Your classes are coming in from Canvas."}</p>

              <div className="mt-8 w-full text-left">
                <p className="text-[15px] font-semibold text-foreground">Pick a look</p>
                <p className="text-[13px] text-foreground-muted">You can change it any time in Customize.</p>
                <ul className="mt-3 grid grid-cols-3 gap-2.5">
                  {LOOKS.map((l, i) => {
                    const on = scene === l.id;
                    return (
                      <motion.li key={l.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.35 + i * 0.04, ease: EASE }}>
                        <button type="button" onClick={() => setScene(l.id)} aria-pressed={on} className={cn("group block w-full overflow-hidden rounded-[16px] text-left ring-2 transition-[box-shadow,transform,scale] duration-200 active:scale-[0.97]", on ? "ring-accent" : "ring-transparent hover:ring-border-strong")}>
                          <span className="relative block aspect-[4/3] bg-overlay-hover">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={sceneAsset(l.id, "light")} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" />
                            {on && <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-accent text-accent-foreground"><svg viewBox="0 0 16 16" className="size-3"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>}
                          </span>
                          <span className="glass-lite block px-2 py-1.5 text-[12px] font-semibold text-foreground">{l.label}</span>
                        </button>
                      </motion.li>
                    );
                  })}
                </ul>
              </div>

              <div className="mt-8 flex w-full flex-col gap-2 sm:flex-row-reverse">
                <button type="button" onClick={() => finish(true)} className="glass-tint inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold text-accent-foreground">Show me around <ArrowRight className="size-4" /></button>
                <button type="button" onClick={() => finish(false)} className="hover-surface inline-flex min-h-12 flex-1 items-center justify-center rounded-full px-6 text-[15px] font-semibold text-foreground">Jump right in</button>
              </div>
              <p className="mt-3 text-[12px] text-foreground-subtle">The tour takes about a minute and uses your real buttons.</p>
            </div>
          ) : intro ? (
            <div className="flex flex-col gap-6">
              <ul className="glass flex flex-col gap-1 rounded-[26px] p-3 sm:p-4">
                {/* One color (the accent), plain icons: four rainbow tiles read
                    as a template. A short, quick cascade. */}
                {FEATURES.map(({ icon: Icon, title, text }, i) => (
                  <motion.li key={title} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, delay: 0.06 + i * 0.04, ease: EASE }} className="flex items-start gap-3.5 rounded-[18px] p-2.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                      <Icon className="size-5" weight="duotone" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[16px] font-semibold leading-tight text-foreground">{title}</span>
                      <span className="mt-0.5 block text-[14px] leading-snug text-foreground-muted">{text}</span>
                    </span>
                  </motion.li>
                ))}
              </ul>
              <button type="button" onClick={() => setIntro(false)} autoFocus className="glass-tint inline-flex min-h-12 items-center justify-center gap-2 self-stretch rounded-full px-8 text-[16px] font-semibold text-accent-foreground sm:self-start">
                Get started <ArrowRight className="size-4" />
              </button>
            </div>
          ) : connecting && <div className="glass rounded-[24px] p-6"><CanvasSyncProgress /></div>}

          {showDemo && <ConnectDemo school={school} className="mb-7 lg:hidden" />}
          <form onSubmit={connect} className={connecting || done || intro ? "hidden" : "flex flex-col gap-4"}>
            {me && <CanvasConnectFields baseUrl={baseUrl} onBaseUrlChange={setBaseUrl} token={token} onTokenChange={setToken} onStageChange={onStage} onMethodChange={onMethod} onExpiresOnChange={setExpiresOn} initialSchoolQuery={schoolGuess} autoFocusUrl />}
            {error && <p role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-[14px] leading-relaxed text-danger">{error}</p>}
          </form>

          {!done && !connecting && !intro && <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[13px] text-foreground-subtle"><Lock className="size-3.5 shrink-0" />Your Canvas password never leaves your school. Disconnect any time.</p>
            <button type="button" disabled={skipping} onClick={() => void continueWithoutCanvas()} title="Use Docket for your own tasks and calendar. Connect Canvas any time in Settings." className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-[13px] font-medium text-foreground-muted transition-colors hover:text-foreground disabled:opacity-50">Continue without Canvas <ArrowRight className="size-3.5" /></button>
          </div>}
        </section>

        {wide && <motion.aside key={showDemo ? "demo" : "preview"} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.28, ease: EASE }} className="hidden min-w-0 lg:block" aria-hidden={showPreview || undefined}>
          {showDemo ? <ConnectDemo school={school} /> : (
            <figure className="ob-preview">
              <Image src="/onboarding/today-preview.jpg" alt="" width={1792} height={1568} priority className="h-auto w-full" />
              <figcaption>Your week, every class, in one place.</figcaption>
            </figure>
          )}
        </motion.aside>}
      </div>
    </div>
  );
}
