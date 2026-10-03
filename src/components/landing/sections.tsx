import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  Mail,
  Apple,
} from "@/components/icons";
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
      <p className="text-center text-[13px] font-medium text-foreground-muted">Works with Canvas and your calendars</p>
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
    title: "Connect Canvas",
    body: "Enter your school's Canvas address and an access token. Docket shows you where to find it.",
  },
  {
    title: "See what's due",
    body: "Every assignment shows up in one list, sorted by due date, with missing work at the top.",
  },
  {
    title: "Do the work",
    body: "Turn things in to Canvas from Docket and check them off as you finish.",
  },
];

export function LandingSteps() {
  return (
    <section id="how" className="mx-auto max-w-5xl scroll-mt-20 px-5 pb-28 sm:px-6">
      <div className="mx-auto mb-12 max-w-xl text-center">
        <h2 className="text-balance text-[32px] font-bold leading-tight tracking-[-0.03em] text-foreground md:text-[40px]">
          Getting set up
        </h2>
        <p className="mt-2 text-[15px] text-foreground-muted">Takes about two minutes.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <div key={s.title} className="glass rounded-[var(--radius-xl)] p-6">
            <span className="text-[14px] font-semibold tabular-nums text-foreground-subtle">{i + 1}</span>
            <h3 className="mt-3 text-[19px] font-semibold tracking-tight text-foreground">{s.title}</h3>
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
        className="relative isolate mx-auto max-w-5xl overflow-hidden rounded-[var(--radius-xl)] px-6 py-20 text-center shadow-[var(--shadow-lg)] md:py-28"
      >
        <StaticScene scene="sunset" />
        <div className="glass mx-auto max-w-xl rounded-[var(--radius-lg)] px-6 py-10 md:px-10">
          <h2 className="mx-auto text-balance text-[32px] font-bold leading-[1.08] tracking-[-0.035em] text-foreground md:text-[44px]">
            Try it with your own classes.
          </h2>
          <div className="mt-7 flex justify-center">
            <Button size="lg" asChild>
              <Link href="/signup">Sign up, it&apos;s free</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
