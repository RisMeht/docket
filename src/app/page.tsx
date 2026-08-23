import Link from "next/link";
import {
  ArrowRight,
  Sparkles,
  RefreshCw,
  BarChart3,
  ShieldCheck,
  CheckCircle2,
  Circle,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const FEATURES = [
  {
    icon: RefreshCw,
    title: "Accurate Canvas sync",
    description:
      "Connects directly to your Canvas account and correctly distinguishes upcoming, due today, missing, excused, and actually overdue — never mislabels a passed due date as a failure.",
  },
  {
    icon: Sparkles,
    title: "Built for how you actually work",
    description:
      "Priorities, stars, personal notes, and custom lists live on top of Canvas — synced, but never overwritten when Canvas updates.",
  },
  {
    icon: BarChart3,
    title: "See your workload coming",
    description:
      "A weekly workload view and completion analytics so you know a heavy week is coming before it arrives.",
  },
  {
    icon: ShieldCheck,
    title: "Your data, secured",
    description: "Canvas tokens are encrypted at rest and never exposed to the browser, ever.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-[8px] bg-accent shadow-[0_2px_8px_rgba(76,126,255,0.4)]">
            <span className="text-[13px] font-bold text-white">D</span>
          </div>
          <span className="text-[15px] font-semibold tracking-tight">Docket</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/login">Log in</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/signup">Get started</Link>
          </Button>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden px-6 pb-20 pt-16 md:pt-24">
          <div
            className="pointer-events-none absolute inset-0 -z-10 opacity-70"
            style={{
              background: "radial-gradient(700px circle at 50% -10%, rgba(76,126,255,0.18), transparent 60%)",
            }}
          />
          <div className="mx-auto max-w-3xl text-center">
            <div className="mx-auto mb-6 inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3 py-1 text-[12px] text-foreground-muted">
              <Sparkles className="size-3 text-accent" /> Built for students who use Canvas every day
            </div>
            <h1 className="text-balance text-[40px] font-semibold leading-[1.1] tracking-tight md:text-[56px]">
              Your Canvas, <span className="text-accent">actually organized.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-balance text-[17px] leading-relaxed text-foreground-muted">
              Docket connects to Canvas and turns your assignments into a calm, intelligent planner —
              accurate due dates, real priorities, and a workload you can actually see coming.
            </p>
            <div className="mt-8 flex items-center justify-center gap-3">
              <Button size="lg" asChild>
                <Link href="/signup">
                  Get started free <ArrowRight />
                </Link>
              </Button>
              <Button size="lg" variant="secondary" asChild>
                <Link href="/login">Log in</Link>
              </Button>
            </div>
          </div>

          <div className="mx-auto mt-16 max-w-4xl">
            <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border-strong bg-surface shadow-[var(--shadow-lg)]">
              <div className="flex items-center gap-1.5 border-b border-border px-4 py-3">
                <span className="size-2.5 rounded-full bg-white/10" />
                <span className="size-2.5 rounded-full bg-white/10" />
                <span className="size-2.5 rounded-full bg-white/10" />
              </div>
              <div className="grid grid-cols-1 gap-px bg-border md:grid-cols-[220px_1fr]">
                <div className="hidden flex-col gap-1 bg-background-elevated p-4 md:flex">
                  {["Today", "Upcoming", "Calendar", "Courses", "Analytics"].map((label, i) => (
                    <div
                      key={label}
                      className={`rounded-md px-2.5 py-1.5 text-[13px] ${i === 0 ? "bg-accent-soft text-accent" : "text-foreground-subtle"}`}
                    >
                      {label}
                    </div>
                  ))}
                </div>
                <div className="flex flex-col gap-3 bg-background p-6">
                  <div className="mb-1 flex items-center gap-2 rounded-[var(--radius-md)] border border-danger/20 bg-danger-soft/40 px-3 py-2.5">
                    <AlertTriangle className="size-4 text-danger" />
                    <span className="text-[13px] text-foreground">CS 101 · Problem Set 4 is missing</span>
                  </div>
                  {[
                    { icon: Circle, name: "Reading Response — Ch. 9", course: "ENG 210", tag: "Due today" },
                    { icon: CheckCircle2, name: "Lab Report 3", course: "PHYS 140", tag: "Completed", done: true },
                    { icon: Circle, name: "Group Project Proposal", course: "BUS 310", tag: "Upcoming" },
                  ].map((item) => (
                    <div key={item.name} className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2">
                      <item.icon className={`size-4 ${item.done ? "text-success" : "text-foreground-subtle"}`} />
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-[13px] ${item.done ? "text-foreground-subtle line-through" : "text-foreground"}`}>
                          {item.name}
                        </p>
                        <p className="text-[11px] text-foreground-subtle">{item.course}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-foreground-muted">
                        {item.tag}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 pb-24">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
                <div className="mb-3 flex size-9 items-center justify-center rounded-[var(--radius-md)] bg-accent-soft text-accent">
                  <f.icon className="size-4" />
                </div>
                <h3 className="text-[14px] font-semibold text-foreground">{f.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-foreground-subtle">{f.description}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border px-6 py-8 text-center text-[12px] text-foreground-subtle">
        Docket is an independent student productivity tool and is not affiliated with or endorsed by Instructure, Inc.
      </footer>
    </div>
  );
}
