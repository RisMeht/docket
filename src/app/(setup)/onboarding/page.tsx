"use client";

import { useCallback, useState, useSyncExternalStore, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Lock } from "@/components/icons";
import { CanvasSyncProgress } from "@/components/canvas/canvas-sync-progress";
import { CanvasConnectFields } from "@/components/canvas/canvas-connect-fields";
import { ConnectDemo } from "@/components/onboarding/connect-demo";
import { SpotChecklist } from "@/components/landing/art";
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

const COPY = {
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
      setTimeout(() => { router.push("/today"); router.refresh(); }, 2600);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't connect to Canvas");
    } finally {
      setConnecting(false);
    }
  }

  // The Mac and iPhone apps connect without the bookmark (or its demo).
  const inApp = useSyncExternalStore(noSubscribe, () => !!nativeApp(), () => false);
  const step = method ?? "quick";
  const key = done ? "done" : connecting ? "connecting" : stage === 0 ? "school" : stage === 2 ? "paste" : step === "quick" && inApp ? "app" : step;
  const copy = COPY[key];
  const progress = done ? 2 : stage === 0 ? 0 : 1;
  const showDemo = !done && !connecting && stage === 1 && method === "quick" && !inApp;
  const showPreview = !done && !connecting && stage === 0;
  const wide = showDemo || showPreview;

  return (
    <div className="onboarding-design flex w-full max-w-[1120px] flex-1 flex-col py-2 sm:py-6">
      {/* School, Connect, Done: where you are, at a glance. */}
      <ol className="ob-progress mx-auto mb-8 flex w-full max-w-[420px] items-center gap-2 sm:mb-12" aria-label={`Step ${progress + 1} of 3`}>
        {["School", "Connect", "Done"].map((label, i) => (
          <li key={label} className="flex flex-1 flex-col gap-2" aria-current={i === progress ? "step" : undefined}>
            <span className="ob-progress-bar"><span style={{ transform: `scaleX(${i < progress ? 1 : i === progress ? 0.5 : 0})` }} /></span>
            <span className={cn("text-[12px] font-medium", i <= progress ? "text-foreground" : "text-foreground-subtle")}>{label}</span>
          </li>
        ))}
      </ol>

      <div className={cn("grid min-w-0 flex-1 items-start gap-10", wide ? "lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:gap-16" : "mx-auto w-full max-w-[560px]")}>
        <section className="min-w-0" aria-labelledby="ob-title">
          <AnimatePresence mode="wait" initial={false}>
            <motion.header key={key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.28, ease: EASE }} className={cn("mb-7", done && "sr-only")}>
              <h1 id="ob-title" className="text-balance text-[clamp(30px,4.2vw,44px)] font-semibold leading-[1.04] tracking-[-0.035em] text-foreground">{copy.title}</h1>
              {copy.text && <p className="mt-3 max-w-[420px] text-[16px] leading-relaxed text-foreground-muted">{copy.text}</p>}
            </motion.header>
          </AnimatePresence>

          {done ? (
            <div role="status" className="onboarding-done glass flex flex-col items-center rounded-[28px] px-6 py-12 text-center">
              <SpotChecklist aria-hidden className="size-28" />
              <p className="mt-6 text-[32px] font-semibold tracking-[-0.03em] text-foreground">You&apos;re connected!</p>
              <p className="mt-2 text-[16px] text-foreground-muted">{done.count ? `${done.count} assignment${done.count === 1 ? "" : "s"} came in from Canvas.` : "Your classes are coming in from Canvas."}</p>
              <button type="button" onClick={() => { router.push("/today"); router.refresh(); }} className="glass-tint mt-7 inline-flex min-h-12 items-center gap-2 rounded-full px-7 text-[15px] font-semibold text-accent-foreground">See my day <ArrowRight className="size-4" /></button>
            </div>
          ) : connecting && <div className="glass rounded-[24px] p-6"><CanvasSyncProgress /></div>}

          {showDemo && <ConnectDemo school={school} className="mb-7 lg:hidden" />}
          <form onSubmit={connect} className={connecting || done ? "hidden" : "flex flex-col gap-4"}>
            {me && <CanvasConnectFields baseUrl={baseUrl} onBaseUrlChange={setBaseUrl} token={token} onTokenChange={setToken} onStageChange={onStage} onMethodChange={onMethod} onExpiresOnChange={setExpiresOn} initialSchoolQuery={schoolGuess} autoFocusUrl />}
            {error && <p role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-[14px] leading-relaxed text-danger">{error}</p>}
          </form>

          {!done && !connecting && <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[13px] text-foreground-subtle"><Lock className="size-3.5 shrink-0" />Your Canvas password never leaves your school. Disconnect any time.</p>
            <button type="button" onClick={() => router.push("/today")} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-[13px] font-medium text-foreground-muted transition-colors hover:text-foreground">Skip for now <ArrowRight className="size-3.5" /></button>
          </div>}
        </section>

        {wide && <motion.aside key={showDemo ? "demo" : "preview"} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45, ease: EASE }} className="hidden min-w-0 lg:block" aria-hidden={showPreview || undefined}>
          {showDemo ? <ConnectDemo school={school} /> : (
            <figure className="ob-preview">
              <Image src="/landing/today-glass.jpg" alt="" width={1520} height={1330} priority className="h-auto w-full" />
              <figcaption>Your week, every class, in one place.</figcaption>
            </figure>
          )}
        </motion.aside>}
      </div>
    </div>
  );
}
