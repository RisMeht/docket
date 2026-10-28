"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Lock, BookOpen, CalendarDays, MessageSquare } from "@/components/icons";
import { CanvasSyncProgress } from "@/components/canvas/canvas-sync-progress";
import { CanvasConnectFields } from "@/components/canvas/canvas-connect-fields";
import { SpotChecklist } from "@/components/landing/art";
import { useMe } from "@/lib/hooks";

// Personal email services say nothing about the school.
const PERSONAL = /^(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|mac|aol|proton|protonmail)$/;
/** "maya@nuevaschool.org" → "nuevaschool", to find the school's Canvas. */
function schoolFromEmail(email?: string | null) {
  const domain = email?.split("@")[1]?.toLowerCase() ?? "";
  const parts = domain.split(".").filter((p) => !["edu", "org", "com", "net", "k12", "us", "school", "test"].includes(p));
  const label = parts.at(-1) ?? "";
  return label.length >= 3 && !PERSONAL.test(label) ? label : undefined;
}

export default function OnboardingPage() {
  const router = useRouter();
  const [baseUrl, setBaseUrl] = useState("");
  const [token, setToken] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [error, setError] = useState<string | null>(null);
  const [expiresOn, setExpiresOn] = useState<string | null>(null);
  const [done, setDone] = useState<{ count: number } | null>(null);
  const { data: me } = useMe();
  const schoolGuess = schoolFromEmail(me?.user?.email);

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
      // A moment to celebrate, then into the day.
      setDone({ count: Number(data.sync?.assignmentsFound ?? 0) });
      setTimeout(() => { router.push("/today"); router.refresh(); }, 2200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't connect to Canvas");
    } finally {
      setConnecting(false);
    }
  }

  return (
    <div className="onboarding-design w-full max-w-[1060px] py-5 sm:py-8">
      <header className={stage === 0 ? "mb-6 sm:mb-7" : "mb-4"}>{stage === 0 && <p className="text-[13px] font-medium text-foreground-muted">Your first day with Docket</p>}<h1 className={stage === 0 ? "mt-3 max-w-[620px] text-[clamp(28px,3.6vw,38px)] font-semibold leading-[1.08] tracking-[-0.04em] text-foreground" : "text-[24px] font-semibold leading-tight tracking-tight text-foreground"}>{stage === 0 ? <>Your classes.<br />A little more clarity.</> : "One step at a time."}</h1></header>
      <div className="grid min-w-0 grid-cols-1 items-start gap-7 lg:grid-cols-[.8fr_1.2fr] lg:gap-14">
        <aside className="order-2 lg:order-1">
          <div className="onboarding-scene hidden overflow-hidden rounded-[26px] lg:block" style={{backgroundImage:'url(/scenes/cedar-light.svg)',backgroundSize:'cover',backgroundPosition:'center'}}>
            <div className="glass m-6 rounded-[20px] p-5"><p className="text-[12px] text-foreground-muted">A preview of your next day</p><p className="mt-2 text-[23px] font-semibold tracking-tight">Everything has a place.</p><div className="mt-6 space-y-4">{[{Icon:BookOpen,text:'Your assignments'},{Icon:CalendarDays,text:'Your own plans'},{Icon:MessageSquare,text:'Your teacher updates'}].map(({Icon,text})=><div key={text} className="flex items-center gap-3 text-[13px] text-foreground-muted"><Icon className="size-4 shrink-0" />{text}<Check className="ml-auto size-3.5 text-success" /></div>)}</div></div>
          </div>
          <div className="mt-0 space-y-4 lg:mt-6"><p className="max-w-[340px] text-[14px] leading-relaxed text-foreground-muted">{stage===0?"Start with the Canvas your school already uses. You don't need to know any technical details yet.":stage===1?"Keep Docket open while you connect. The instructions wait for you, and you can watch each step as often as you need.":"One last paste, then your classes can come in. If connecting fails, your code stays here so you can try again."}</p><p className="flex max-w-[340px] items-start gap-2 text-[12px] leading-relaxed text-foreground-subtle"><Lock className="mt-0.5 size-3.5 shrink-0" />Your school password stays with your school. You control Docket&apos;s access.</p></div>
        </aside>
        <section className="glass order-1 min-w-0 rounded-[28px] p-5 sm:p-7 lg:order-2" aria-labelledby="connect-title">
          {!done && <header className="mb-6"><div className="mb-4 flex gap-1.5" aria-label={`Connection step ${stage+1} of 3`}>{[0,1,2].map(n=><span key={n} aria-hidden="true" className={`h-1 flex-1 rounded-full ${n<=stage?'bg-accent':'bg-overlay-hover-strong'}`} />)}</div><h2 id="connect-title" className="text-[22px] font-semibold tracking-tight text-foreground">{connecting?'Making the connection…':stage===0?'First, find your school.':stage===1?'Connect Canvas':'You’re nearly there.'}</h2>{stage !== 1 && <p className="mt-2 text-[14px] leading-relaxed text-foreground-muted">{stage===0?"Type your school’s name, or paste a link from Canvas.":"Paste the code you copied. We’ll handle the rest."}</p>}</header>}
          {done ? (
            <div role="status" className="onboarding-done flex flex-col items-center py-6 text-center">
              <SpotChecklist aria-hidden className="size-24" />
              <p className="mt-5 text-[26px] font-semibold tracking-tight text-foreground">You&apos;re connected!</p>
              <p className="mt-2 text-[15px] text-foreground-muted">{done.count ? `${done.count} assignment${done.count === 1 ? "" : "s"} came in from Canvas.` : "Your classes are coming in from Canvas."} Taking you to your day…</p>
              <button type="button" onClick={() => { router.push("/today"); router.refresh(); }} className="glass-tint mt-6 inline-flex min-h-11 items-center gap-2 rounded-full px-6 text-[15px] font-semibold text-accent-foreground">Go to Today <ArrowRight className="size-4" /></button>
            </div>
          ) : connecting && <CanvasSyncProgress />}
          <form onSubmit={connect} className={connecting || done ? "hidden" : "flex flex-col gap-4"}>
            {me && <CanvasConnectFields baseUrl={baseUrl} onBaseUrlChange={setBaseUrl} token={token} onTokenChange={setToken} onStageChange={setStage} onExpiresOnChange={setExpiresOn} initialSchoolQuery={schoolGuess} autoFocusUrl />}
            {error && <p role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-[14px] leading-relaxed text-danger">{error}</p>}
          </form>
          {!done && <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4"><span className="text-[12px] text-foreground-subtle">You can change this later.</span><button type="button" onClick={() => router.push("/today")} disabled={connecting} className="flex min-h-10 items-center justify-center gap-1.5 rounded-full px-2 text-[13px] font-medium text-foreground-muted transition-colors hover:text-foreground disabled:opacity-50">Skip for now <ArrowRight className="size-3.5" /></button></div>}
        </section>
      </div>
    </div>
  );
}
