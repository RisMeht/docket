"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Check, PlayCircle } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import chapters from "./tutorial-chapters.json";

const STEPS = [
  { title: "Click + New Access Token", text: "In Canvas settings, scroll down to Approved Integrations. The button is below the list of apps.", next: "I found it", image: "new-token", width: 390, height: 110 },
  { title: "Type Docket", text: "Click in the box called Purpose. Type Docket.", next: "Next", image: "purpose", width: 1460, height: 155 },
  { title: "Choose a future date", text: "Click the calendar beside Expiration date. Pick a future date within the limit shown in Canvas.", next: "Next", image: "expiration-date", width: 720, height: 210 },
  { title: "Choose a time", text: "If Canvas asks for an Expiration time, choose a time from the list. Leave it blank only if your school allows that.", next: "Next", image: "expiration-time", width: 720, height: 160 },
  { title: "Click Generate Token", text: "Canvas opens a window called Access Token Details. Keep it open.", next: "I see my token", image: "generate", width: 295, height: 100 },
  { title: "Copy the whole code", text: "Find Token. Select all the long code beside it and copy. Keep the Canvas window open until Docket connects.", next: "I've copied it", image: null },
] as const;

/** One action at a time. Canvas close-ups match the supplied recording;
 * no personal information or real token is present in the public assets. */
export function CanvasTokenGuide({ className, onDone, schoolHost }: { className?: string; onDone?: () => void; schoolHost?: string }) {
  const [step, setStep] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);
  const [watching, setWatching] = useState(false);
  const [chapter, setChapter] = useState(1);
  const current = STEPS[step];
  const isNueva = schoolHost === "nuevaschool.instructure.com";
  const text = isNueva && step === 2 ? "Click the calendar beside Expiration date. Pick a future date no more than 30 days away."
    : isNueva && step === 3 ? "Nueva requires a time too. Choose a time from Expiration time. 12:00 AM is the example shown below."
    : current.text;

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
      <div className="flex items-center gap-3">
        <p className="shrink-0 text-[13px] font-medium text-foreground-muted">Step {step + 1} of {STEPS.length}</p>
        <div className="flex flex-1 gap-1" aria-hidden="true">{STEPS.map((item, i) => <span key={item.title} className={cn("h-1 flex-1 rounded-full", i <= step ? "bg-accent" : "bg-overlay-hover-strong")} />)}</div>
      </div>
      <div className="canvas-setup-step" key={step}>
        <h3 ref={title} tabIndex={-1} className="text-[16px] font-semibold text-foreground outline-none">{current.title}</h3>
        <p className="mt-1.5 text-[14px] leading-relaxed text-foreground-muted">{text}</p>
        <div className="mt-3 rounded-[var(--radius-md)] border border-border bg-surface p-3 text-foreground" aria-label="What to look for in Canvas">
          {current.image ? <Image src={`/help/canvas/${current.image}.png`} alt={`Canvas ${current.title}`} width={current.width} height={current.height} unoptimized className={cn("h-auto max-h-28 w-auto max-w-full object-contain", (step === 1 || step === 2 || step === 3) && "w-full")} />
            : <div className="flex flex-col justify-center gap-2"><p className="text-[13px] font-semibold">Token</p><p className="rounded-md border-2 border-accent bg-accent-soft px-3 py-2 text-[14px]" aria-label="Example token, not a real credential">•••• •••• •••• •••• •••• ••••</p><p className="text-[12px] leading-relaxed text-foreground-muted">Mac: ⌘C · Windows: Ctrl+C · Phone: touch and hold, then Copy.</p></div>}
        </div>
      </div>
      {step === 0 && <details className="text-[13px] leading-relaxed text-foreground-muted"><summary className="cursor-pointer py-1 font-medium text-foreground">I don&apos;t see this button</summary><p className="mt-2">In Canvas, open Account, then Settings. Scroll down to Approved Integrations. If New Access Token is missing, ask your school&apos;s Canvas support whether they can enable a Docket connection.</p></details>}
      <div className="sticky bottom-0 z-10 -mx-1 flex items-center justify-between gap-3 rounded-[var(--radius-md)] bg-surface p-1">
        <Button type="button" className="min-h-11" size="sm" variant="ghost" onClick={() => setStep((i) => i - 1)} disabled={step === 0}><ArrowLeft /> Back</Button>
        {step < STEPS.length - 1 ? <Button type="button" className="min-h-11" size="sm" variant="secondary" onClick={() => setStep((i) => i + 1)}>{current.next} <ArrowRight /></Button> : <Button type="button" className="min-h-11" size="sm" onClick={onDone}>{current.next} <Check /></Button>}
      </div>
    </div>
  );
}
