"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, PlayCircle } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import chapters from "./tutorial-chapters.json";

const STEPS = [
  { title: "Click + New Access Token", text: "Docket opened your Canvas settings. Scroll down past Approved Integrations. The blue-outlined button is under the list of apps.", next: "I clicked it", image: "new-token", width: 390, height: 110 },
  { title: "Type Docket", text: "Click the box called Purpose and type Docket. Or copy it with the button below and paste.", next: "Next", image: "purpose", width: 1460, height: 155 },
  { title: "Choose a future date", text: "Click the calendar beside Expiration date. Pick a future date within the limit shown in Canvas.", next: "Next", image: "expiration-date", width: 720, height: 210 },
  { title: "Choose a time", text: "If Canvas asks for an Expiration time, choose a time from the list. Leave it blank only if your school allows that.", next: "Next", image: "expiration-time", width: 720, height: 160 },
  { title: "Click Generate Token", text: "Canvas opens a window called Access Token Details. Keep it open.", next: "I see my token", image: "generate", width: 295, height: 100 },
  { title: "Copy the whole code", text: "Find Token. Select all the long code beside it and copy. Keep the Canvas window open until Docket connects.", next: "I've copied it", image: null },
] as const;

/** The tutorial's own footage of this one step, playing on a loop with no
 * sound, so the student sees exactly what to click while they read. */
function StepClip({ chapter, label }: { chapter: number; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  // The clip is 2 MB: only fetch it once it's actually on screen (this guide
  // can be mounted, folded away, in the Canvas bar on every page).
  const [seen, setSeen] = useState(false);
  const start = chapters[chapter]?.start ?? 0;
  const end = chapters[chapter + 1]?.start ?? start + 10;
  useEffect(() => {
    const v = ref.current;
    if (!v || seen) return;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting && e.intersectionRect.height > 0)) { setSeen(true); io.disconnect(); } });
    io.observe(v);
    return () => io.disconnect();
  }, [seen]);
  useEffect(() => {
    const v = ref.current;
    if (!v || !seen) return;
    const seek = () => { v.currentTime = start; void v.play().catch(() => {}); };
    if (v.readyState >= 1) seek(); else v.addEventListener("loadedmetadata", seek, { once: true });
  }, [start, seen]);
  return (
    <div className="relative mt-3 overflow-hidden rounded-[var(--radius-md)] bg-black">
      <video ref={ref} muted playsInline autoPlay={seen} preload={seen ? "auto" : "none"} src={seen ? "/help/canvas-connect.mp4" : undefined} aria-label={label} className="aspect-[16/10] w-full object-cover"
        onTimeUpdate={(e) => { const v = e.currentTarget; if (v.currentTime >= end - 0.15) { v.currentTime = start; void v.play().catch(() => {}); } }} />
      <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-[12px] font-medium text-white">Playing this step</span>
    </div>
  );
}

/** One action at a time. Canvas close-ups match the supplied recording;
 * no personal information or real token is present in the public assets. */
export function CanvasTokenGuide({ className, onDone, schoolHost, expiryDate }: { className?: string; onDone?: () => void; schoolHost?: string; expiryDate?: Date | null }) {
  const [step, setStep] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);
  const [watching, setWatching] = useState(false);
  const [chapter, setChapter] = useState(1);
  const current = STEPS[step];
  const isNueva = schoolHost === "nuevaschool.instructure.com";
  const pick = expiryDate ? expiryDate.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) : null;
  const text = step === 2 && pick ? `Click the calendar beside Expiration date and pick ${pick}.${isNueva ? " Nueva allows up to 30 days, so this is the latest you can choose." : " Any later date your school allows is fine too."}`
    : isNueva && step === 3 ? "Nueva needs a time too. Open Expiration time and choose 12:00 AM."
    : current.text;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return; }
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [step]);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <Dialog open={watching} onOpenChange={(open) => {
        if (open) setChapter(step + 1);
        else video.current?.pause();
        setWatching(open);
      }}>
        <DialogTrigger asChild><Button type="button" variant="secondary" className="min-h-11 justify-start"><PlayCircle /> Watch this step</Button></DialogTrigger>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Connect Canvas, step by step</DialogTitle>
            <DialogDescription>Press play. Pause whenever you need. Use full screen for a closer look.</DialogDescription>
          </DialogHeader>
          <label className="mb-3 flex flex-col gap-1.5 text-[13px] font-medium text-foreground">
            Jump to a step
            <select value={chapter} onChange={(event) => {
              const next = Number(event.target.value);
              setChapter(next);
              if (video.current) video.current.currentTime = chapters[next].start;
            }} className="min-h-11 w-full rounded-[var(--radius-md)] border border-border bg-surface px-3 text-[16px] text-foreground">
              {chapters.map((item, i) => <option value={i} key={item.title}>{i + 1}. {item.title}</option>)}
            </select>
          </label>
          <video ref={video} onTimeUpdate={() => { if (video.current) { const active = chapters.findLastIndex((item) => item.start <= video.current!.currentTime); if (active >= 0) setChapter(active); } }} controls playsInline preload="metadata" onLoadedMetadata={() => { if (video.current) video.current.currentTime = chapters[chapter].start; }} poster="/help/canvas-token-poster.png" className="max-h-[50dvh] w-full rounded-[10px] bg-black" aria-label="How to connect Canvas to Docket, narrated step-by-step tutorial">
            <source src="/help/canvas-connect.mp4" type="video/mp4" />
            <track kind="captions" src="/help/canvas-token-captions.vtt" srcLang="en" label="English" default />
            Your browser can&apos;t play this video. Follow the instructions in the setup window.
          </video>
          <p className="mt-3 text-[12px] leading-relaxed text-foreground-muted">This example uses Nueva Canvas. Your school’s colors and limits may differ. The token shown is an example.</p>
        </DialogContent>
      </Dialog>
      {/* A rail of numbered steps that tick off as you go. */}
      <ol className="guide-rail flex items-center gap-1.5" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((item, i) => <li key={item.title} className="flex flex-1 items-center gap-1.5" aria-current={i === step ? "step" : undefined}>
          <span className={cn("guide-dot flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums", i < step ? "is-done bg-success text-white" : i === step ? "bg-accent text-accent-foreground" : "bg-overlay-hover-strong text-foreground-subtle")}>{i < step ? <Check className="size-3.5" /> : i + 1}</span>
          {i < STEPS.length - 1 && <span className={cn("h-0.5 flex-1 rounded-full transition-colors duration-500", i < step ? "bg-success" : "bg-overlay-hover-strong")} />}
        </li>)}
      </ol>
      <div className="canvas-setup-step" key={step}>
        <h3 ref={title} tabIndex={-1} className="text-[19px] font-semibold tracking-tight text-foreground outline-none">{step === 2 && expiryDate ? `Pick ${expiryDate.toLocaleDateString(undefined, { month: "long", day: "numeric" })}` : current.title}</h3>
        <p className="mt-1.5 text-[15px] leading-relaxed text-foreground-muted">{text}</p>
        {step === 1 && <button type="button" onClick={() => { void navigator.clipboard?.writeText("Docket").then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }); }} className="glass-control mt-3 inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-[14px] font-semibold">{copied ? <><Check className="size-4 text-success" /> Copied “Docket”</> : <>Copy “Docket”</>}</button>}
        {step === 2 && pick && <p className="mt-3 inline-flex items-center gap-2.5 rounded-[14px] bg-accent-soft px-3.5 py-2 text-[15px] font-semibold text-accent"><span className="rounded-[8px] bg-accent px-2 py-0.5 text-[12px] uppercase tracking-wide text-accent-foreground">{expiryDate!.toLocaleDateString(undefined, { month: "short" })}</span>{expiryDate!.getDate()} · {expiryDate!.toLocaleDateString(undefined, { weekday: "long" })}</p>}
        <StepClip chapter={step + 1} label={`Canvas: ${current.title}`} />
      </div>
      {step === 0 && <details className="text-[13px] leading-relaxed text-foreground-muted"><summary className="cursor-pointer py-1 font-medium text-foreground">I don&apos;t see this button</summary><p className="mt-2">In Canvas, open Account, then Settings. Scroll down to Approved Integrations. If New Access Token is missing, ask your school&apos;s Canvas support whether they can enable a Docket connection.</p></details>}
      <div className="-mx-1 flex items-center justify-between gap-3 rounded-[var(--radius-md)] bg-surface p-1">
        <Button type="button" className="min-h-11" size="sm" variant="ghost" onClick={() => setStep((i) => i - 1)} disabled={step === 0}><ArrowLeft /> Back</Button>
        {step < STEPS.length - 1 ? <Button type="button" className="min-h-11" size="sm" variant="secondary" onClick={() => setStep((i) => i + 1)}>{current.next} <ArrowRight /></Button> : <Button type="button" className="min-h-11" size="sm" onClick={onDone}>{current.next} <Check /></Button>}
      </div>
    </div>
  );
}
