"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, PlayCircle } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const STEPS = [
  { title: "Find the new token button", text: "In Canvas settings, scroll down to Approved Integrations. Select + New Access Token.", next: "I found it" },
  { title: "Type Docket", text: "In the box called Purpose, type Docket.", next: "Next" },
  { title: "Pick an expiration date", text: "Choose the latest date your school allows. Fill in the time if Canvas requires it. Leave it blank only if Canvas allows that.", next: "Next" },
  { title: "Generate your token", text: "Select Generate Token in Canvas. Keep the next window open.", next: "I see my token" },
  { title: "Copy the whole token", text: "Select all the token text and copy it. Canvas only shows it once. Come back to this Docket tab when you've copied it.", next: "I've copied it" },
] as const;

/** One short task per screen, with an optional narrated, captioned video. */
export function CanvasTokenGuide({ className, onDone }: { className?: string; onDone?: () => void }) {
  const [step, setStep] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const [watching, setWatching] = useState(false);
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <Dialog open={watching} onOpenChange={(open) => { if (!open) video.current?.pause(); setWatching(open); }}>
        <DialogTrigger asChild><Button type="button" variant="secondary" className="min-h-11 justify-start"><PlayCircle /> Watch the 1-minute video</Button></DialogTrigger>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Connect Canvas, step by step</DialogTitle>
            <DialogDescription>Pause after each action. Use full screen for a closer look.</DialogDescription>
          </DialogHeader>
          <video ref={video} controls playsInline preload="metadata" poster="/help/canvas-token-poster.png" className="max-h-[60dvh] w-full rounded-[10px] bg-black" aria-label="How to connect Canvas to Docket, narrated step-by-step tutorial">
            <source src="/help/canvas-connect.mp4" type="video/mp4" />
            <track kind="captions" src="/help/canvas-token-captions.vtt" srcLang="en" label="English" default />
            Your browser can&apos;t play this video. Follow the instructions in the setup window.
          </video>
          <p className="mt-3 text-[12px] leading-relaxed text-foreground-muted">These are example screens. Your school&apos;s colors may look different. Close the video to continue where you left off.</p>
        </DialogContent>
      </Dialog>
      <div className="flex items-center gap-3">
        <p className="shrink-0 text-[13px] font-medium text-foreground-muted">{step + 1} of {STEPS.length}</p>
        <div className="flex flex-1 gap-1" aria-hidden="true">{STEPS.map((item, i) => <span key={item.title} className={cn("h-1 flex-1 rounded-full", i <= step ? "bg-accent" : "bg-overlay-hover-strong")} />)}</div>
      </div>
      <div className="canvas-setup-step" key={step}>
        <h3 className="text-[16px] font-semibold text-foreground">{STEPS[step].title}</h3>
        <p className="mt-1.5 text-[14px] leading-relaxed text-foreground-muted">{STEPS[step].text}</p>
        <div className="mt-3 rounded-[var(--radius-md)] border border-border bg-surface p-3.5 text-foreground" aria-label="Example of what to look for in Canvas">
          {step === 0 ? <div className="flex min-h-24 flex-col items-start justify-center gap-3"><p className="text-[14px] font-semibold">Approved Integrations</p><span className="rounded-md border-2 border-accent bg-accent-soft px-3 py-2 text-[14px] font-semibold">+ New Access Token</span></div>
            : step === 1 ? <div className="flex min-h-24 flex-col justify-center"><p className="mb-2 text-[13px] text-foreground-muted">Purpose</p><p className="rounded-md border-2 border-accent px-3 py-2 text-[16px]">Docket</p></div>
            : step === 2 ? <div className="space-y-3"><div className="grid grid-cols-2 gap-2"><div><p className="mb-1 text-[13px] text-foreground-muted">Expiration date</p><p className="rounded-md border border-border-strong px-2.5 py-2 text-[13px]">Latest allowed</p></div><div><p className="mb-1 text-[13px] text-foreground-muted">Expiration time</p><p className="rounded-md border border-border-strong px-2.5 py-2 text-[13px]">If required</p></div></div><p className="text-[12px] leading-relaxed text-foreground-muted">Your school may show a limit, such as 30 days. Follow the limit in your Canvas window.</p></div>
            : step === 3 ? <div className="flex min-h-24 items-center justify-end"><span className="rounded-md bg-accent px-3 py-2 text-[14px] font-semibold text-accent-foreground">Generate Token</span></div>
            : <div className="flex min-h-24 flex-col justify-center gap-2"><p className="text-[14px] font-semibold">Access Token Details</p><p className="rounded-md border-2 border-accent bg-accent-soft px-3 py-2 text-[14px]" aria-label="Example token, not a real credential">•••• •••• •••• •••• •••• ••••</p><p className="text-[12px] leading-relaxed text-foreground-muted">Mac: ⌘C · Windows: Ctrl+C · Phone: touch and hold, then Copy.</p></div>}
        </div>
      </div>
      <div className="sticky bottom-0 z-10 -mx-1 flex items-center justify-between gap-3 rounded-[var(--radius-md)] bg-surface p-1">
        <Button type="button" className="min-h-11" size="sm" variant="ghost" onClick={() => setStep((i) => i - 1)} disabled={step === 0}><ArrowLeft /> Back</Button>
        {step < STEPS.length - 1 ? <Button type="button" className="min-h-11" size="sm" variant="secondary" onClick={() => setStep((i) => i + 1)}>{STEPS[step].next} <ArrowRight /></Button> : <Button type="button" className="min-h-11" size="sm" onClick={onDone}>{STEPS[step].next} <Check /></Button>}
      </div>
    </div>
  );
}
