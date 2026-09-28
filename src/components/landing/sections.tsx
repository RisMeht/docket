import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CalendarRange,
  Mail,
  Apple,
  Plug,
  ListChecks,
  PartyPopper,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StaticScene } from "@/components/scene-background";

const INTEGRATIONS = [
  { icon: BookOpen, label: "Canvas" },
  { icon: CalendarDays, label: "Google Calendar" },
  { icon: Mail, label: "Outlook" },
  { icon: Apple, label: "Apple Calendar" },
  { icon: CalendarRange, label: "Any .ics feed" },
];

export function LandingIntegrations() {
  return (
    <section className="px-5 pb-20 pt-4 sm:px-6">
      <p className="text-center text-[13px] font-medium text-foreground-muted">Works with the tools you already use</p>
      <div className="mx-auto mt-5 flex max-w-4xl flex-wrap items-center justify-center gap-x-9 gap-y-4">
        {INTEGRATIONS.map(({ icon: Icon, label }) => (
          <span key={label} className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-foreground-muted">
            <Icon className="size-5" strokeWidth={2} />
            {label}
          </span>
        ))}
      </div>
    </section>
  );
}

const STEPS = [
  {
    icon: Plug,
    tint: "#2383e2",
    title: "Connect Canvas",
    body: "Sign in and link your school's Canvas in about two minutes. No copying tokens around.",
  },
  {
    icon: ListChecks,
    tint: "#8b5cf6",
    title: "See what matters",
    body: "Every assignment lands in one calm list, sorted by what's actually due and what's missing.",
  },
  {
    icon: PartyPopper,
    tint: "#16a34a",
    title: "Get it done",
    body: "Submit straight to Canvas, check things off, and watch your week clear out.",
  },
];

export function LandingSteps() {
  return (
    <section id="how" className="mx-auto max-w-5xl scroll-mt-20 px-5 pb-28 sm:px-6">
      <div className="mx-auto mb-12 max-w-xl text-center">
        <p className="text-[13px] font-semibold text-accent">How it works</p>
        <h2 className="mt-2 text-balance text-[32px] font-bold leading-tight tracking-[-0.03em] text-foreground md:text-[44px]">
          Three steps to a calmer semester.
        </h2>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <div key={s.title} className="glass rounded-[var(--radius-xl)] p-6">
            <div className="flex items-center justify-between">
              <span
                className="flex size-12 items-center justify-center rounded-2xl text-white shadow-[0_8px_20px_-6px_currentColor]"
                style={{ background: s.tint, color: s.tint }}
              >
                <s.icon className="size-6 text-white" strokeWidth={2} />
              </span>
              <span className="text-[40px] font-bold leading-none tracking-tight text-foreground/10">{i + 1}</span>
            </div>
            <h3 className="mt-5 text-[19px] font-semibold tracking-tight text-foreground">{s.title}</h3>
            <p className="mt-1.5 text-[15px] leading-relaxed text-foreground-muted">{s.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function LandingCta() {
  return (
    <section className="px-5 pb-20 sm:px-6">
      <div
        data-scene="sunset"
        className="relative isolate mx-auto max-w-5xl overflow-hidden rounded-[28px] px-6 py-20 text-center shadow-[var(--shadow-lg)] md:py-28"
      >
        <StaticScene scene="sunset" />
        <div className="glass mx-auto max-w-xl rounded-[24px] px-6 py-10 md:px-10">
          <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[12px] font-semibold text-accent">
            <Sparkles className="size-3.5" /> Free for students
          </div>
          <h2 className="mx-auto mt-4 text-balance text-[32px] font-bold leading-[1.08] tracking-[-0.035em] text-foreground md:text-[44px]">
            Your semester, finally under control.
          </h2>
          <div className="mt-7 flex justify-center">
            <Button size="lg" asChild>
              <Link href="/signup">
                Get started free <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
