"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { CheckCircle2, FileText, Folder, GraduationCap, ListChecks, Mail, MessageSquare, Moon, Upload } from "@/components/icons";
import { CALM_EASE } from "@/lib/motion";
import { useLandingMotion, useLandingSequence } from "@/components/landing/landing-motion";
import { Reveal } from "@/components/landing/reveal";
import { SpotAsk, SpotChecklist, SpotGrade, SpotMail, SpotMoon, SpotUpload } from "@/components/landing/art";
import { cn } from "@/lib/utils";
import { LivingOrb } from "@/components/agent/living-orb";

const EASE = CALM_EASE;

/** A native Retina crop from the same real sample workspace as the hero film. */
function TodayDemo() {
  return <figure className="overflow-hidden rounded-2xl bg-white">
    <Image src="/landing/today-glass.jpg" width={1520} height={1330} sizes="(max-width: 768px) 90vw, 640px" alt="Docket’s actual Today view: upcoming work, familiar time tabs and assignments grouped by due date." className="h-auto w-full" />
    <figcaption className="px-4 py-3 text-[12px] text-[#595e65]">Sample workspace · Today</figcaption>
  </figure>;
}

function TurnInDemo() {
  const { ref, phase, reduced } = useLandingSequence([1500, 2100, 4500]);
  const shown = reduced ? 2 : phase;
  return (
    <div ref={ref} className="w-full rounded-2xl bg-white p-4 shadow-[0_20px_40px_-24px_rgba(15,23,42,0.35)]" role="img" aria-label="Automatic example: a file is sent to Canvas and confirmed as turned in. No real work is submitted.">
      <div className="flex items-start gap-3 px-1 pb-4">
        <span className="mt-0.5 h-9 w-[3px] shrink-0 rounded-full bg-[#34d399]" />
        <div className="min-w-0 flex-1"><p className="text-[15px] font-semibold text-[#1d1d1f]">Cell Respiration Lab</p><p className="mt-1 text-[12px] text-black/50">AP Biology · Due tomorrow · PDF</p></div>
      </div>
      <div className="rounded-xl bg-[#f5f7fa] p-4">
        <div className="flex items-center gap-3">
          <motion.span initial={false} animate={{ transform: shown === 0 ? "translateY(3px)" : "translateY(0)" }} transition={{ duration: .5, ease: EASE }}><FileText className="size-7 shrink-0 text-[#1b76d0]" /></motion.span>
          <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold text-[#1d1d1f]">Lab_Report_Final.pdf</p><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/[0.07]"><motion.div initial={false} animate={{ transform: shown === 0 ? "scaleX(.08)" : "scaleX(1)" }} transition={{ duration: shown === 1 ? 1.5 : .4, ease: shown === 1 ? "linear" : EASE }} className="h-full origin-left rounded-full bg-[#1b76d0]" /></div></div>
        </div>
        <div className="mt-4 grid">
          {["Ready to turn in", "Sending to Canvas…", "Turned in on Canvas"].map((label, index) => <motion.p key={label} initial={false} animate={{ opacity: shown === index ? 1 : 0, transform: shown === index ? "translateY(0)" : "translateY(3px)" }} transition={{ duration: .35, ease: EASE }} className={cn("col-start-1 row-start-1 flex items-center gap-1.5 text-[13px] font-semibold", index === 2 ? "text-[#2f9e5b]" : "text-black/55")}>{index === 2 ? <CheckCircle2 className="size-4 shrink-0" /> : <Upload className="size-4 shrink-0" />}{label}</motion.p>)}
        </div>
      </div>
      <p className="mt-3 text-[11px] text-black/55">Automatic example. No work is submitted.</p>
    </div>
  );
}

/** A teacher's comment arrives, and your reply goes back. */
function CommentDemo() {
  const { enabled } = useLandingMotion();
  return (
    <div className="flex w-full flex-col gap-2.5">
      <motion.div
        initial={enabled ? { opacity: 0, transform: "translateY(6px)" } : false}
        whileInView={{ opacity: 1, transform: "translateY(0)" }}
        viewport={{ once: true }}
        transition={{ duration: 0.5, delay: 0.2, ease: EASE }}
        className="max-w-[85%] self-start rounded-[18px] rounded-bl-md bg-white px-4 py-2.5"
      >
        <p className="text-[12px] font-semibold text-black/50">Mr. Okafor · Cell Respiration Lab</p>
        <p className="mt-0.5 text-[14px] text-[#1d1d1f]">Great data. Add units to table 2 and you&apos;re set.</p>
      </motion.div>
      <motion.div
        initial={enabled ? { opacity: 0, transform: "translateY(6px)" } : false}
        whileInView={{ opacity: 1, transform: "translateY(0)" }}
        viewport={{ once: true }}
        transition={{ duration: 0.5, delay: 0.8, ease: EASE }}
        className="max-w-[70%] self-end rounded-[18px] rounded-br-md bg-[#1b76d0] px-4 py-2.5 text-[14px] text-white"
      >
        Fixed, thanks!
      </motion.div>
    </div>
  );
}

/** The real assistant orb with a clearly illustrative question and answer. */
function AssistantDemo() {
  const { ref, phase, reduced, playing } = useLandingSequence([1600, 1400, 5200]);
  const answer = reduced || phase === 2;
  return <div ref={ref} className="flex w-full items-end gap-4" role="img" aria-label="Automatic example: Docket answers a question about tonight’s work.">
    <LivingOrb state={phase === 1 ? "thinking" : "idle"} still={!playing} className="size-20 sm:size-24" />
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <span className="self-end rounded-[16px] rounded-br-md bg-[#1d1d1f] px-3.5 py-2 text-[13.5px] text-white">What should I do first tonight?</span>
      <div className="grid min-h-[82px] rounded-[16px] rounded-bl-md bg-white px-3.5 py-3 text-[13.5px] leading-snug text-[#1d1d1f] shadow-[0_8px_20px_-12px_rgba(0,0,0,0.25)]">
        <motion.span initial={false} animate={{ opacity: answer ? 0 : .55 }} transition={{ duration: .3 }} className="col-start-1 row-start-1">Looking at your week…</motion.span>
        <motion.span initial={false} animate={{ opacity: answer ? 1 : 0, transform: answer ? "translateY(0)" : "translateY(3px)" }} transition={{ duration: .45, ease: EASE }} className="col-start-1 row-start-1">Start with Cell Respiration Lab. It’s your next deadline, tomorrow at 4 PM.</motion.span>
      </div>
    </div>
  </div>;
}

function PlanDemo() {
  const { enabled } = useLandingMotion();
  return (
    <div className="relative w-full overflow-hidden rounded-2xl bg-white/[0.07] p-5">
      <Moon className="absolute right-4 top-4 size-6 text-[#f5e6a8]" weight="bold" />
      <p className="text-[13px] font-semibold text-white/55">Tomorrow</p>
      {["Problem Set 7", "Gatsby Ch. 5", "Study for bio quiz"].map((t, i) => (
        <motion.p
          key={t}
          initial={enabled ? { opacity: 0, transform: "translateX(-6px)" } : false}
          whileInView={{ opacity: 1, transform: "translateX(0)" }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 + i * 0.12, duration: 0.5, ease: EASE }}
          className="mt-2.5 flex items-center gap-2.5 text-[14px] font-medium text-white/90"
        >
          <span className="flex size-5 items-center justify-center rounded-full bg-white/10 text-[11px] font-semibold">{i + 1}</span>
          {t}
        </motion.p>
      ))}
    </div>
  );
}

function GradesDemo() {
  const { enabled } = useLandingMotion();
  const g = [
    { c: "AP Bio", v: 94, col: "#34d399" },
    { c: "Calculus BC", v: 96, col: "#4c7eff" },
    { c: "English 11", v: 89, col: "#f5a524" },
  ];
  return (
    <div className="flex w-full flex-col gap-3">
      {g.map((x, i) => (
        <div key={x.c}>
          <div className="flex justify-between text-[13px] font-medium text-[#1d1d1f]">
            <span>{x.c}</span>
            <span className="tabular-nums text-black/50">{x.v}%</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/[0.06]">
            <motion.div
              initial={enabled ? { transform: "scaleX(0)" } : false}
              whileInView={{ transform: "scaleX(1)" }}
              viewport={{ once: true }}
              transition={{ duration: 1.1, delay: 0.2 + i * 0.12, ease: EASE }}
              className="h-full origin-left rounded-full"
              style={{ background: x.col, width: `${x.v}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LandingFeatures() {
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-28 px-5 pb-32 sm:px-6">
      <Reveal className="mb-10 grid items-end gap-6 md:mb-12 md:grid-cols-[1.2fr_0.8fr] md:gap-16">
        <h2 className="max-w-xl text-balance text-[clamp(36px,5.4vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1d1d1f]">Less looking.<br />More doing.</h2>
        <p className="max-w-md text-[18px] leading-relaxed text-[#30343a]">A school day has enough moving parts. Your planner should bring them together.</p>
      </Reveal>

      <Reveal className="overflow-hidden rounded-[28px] bg-[#eef3ff]">
        <div className="grid items-center gap-6 p-7 sm:p-10 md:grid-cols-[1fr_0.8fr] md:gap-14 lg:px-12">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center"><SpotChecklist aria-hidden className="size-14 shrink-0 sm:size-16" /><h3 className="max-w-sm text-balance text-[clamp(28px,3.5vw,42px)] font-semibold leading-[1.08] tracking-[-0.035em] text-[#1d1d1f]">Know what’s next.</h3></div>
          <p className="max-w-md text-[17px] leading-relaxed text-[#30343a]">Every class. Every due date. One clear list. Keep your whole week in view, or focus on a single class.</p>
        </div>
        <div data-ui className="grid min-w-0 items-stretch gap-5 bg-[#e1eaff] p-5 sm:p-8 md:grid-cols-[1.5fr_0.8fr] lg:p-10">
          <TodayDemo />
          <div className="flex h-full flex-col rounded-2xl bg-[#1f2747] p-5 text-white sm:p-7">
            <SpotMoon aria-hidden className="mb-5 size-12" />
            <p className="text-[21px] font-semibold tracking-tight">A plan you can finish.</p>
            <p className="mb-5 mt-2 text-[15px] leading-relaxed text-white/75">Pick your top three. Give each one a little time. Leave room for life.</p>
            <div className="mt-auto pt-6"><PlanDemo /></div>
          </div>
        </div>
      </Reveal>

      <Reveal className="my-16 grid min-w-0 items-center gap-8 md:my-24 md:grid-cols-[0.8fr_1.2fr] md:gap-14">
        <div className="max-w-md">
          <SpotUpload aria-hidden className="mb-6 size-20" />
          <h3 className="max-w-sm text-balance text-[clamp(28px,4.2vw,52px)] font-semibold leading-[1.04] tracking-[-0.04em] text-[#1d1d1f]">Finished?<br />Hand it in here.</h3>
          <p className="mt-5 text-[17px] leading-relaxed text-[#30343a]">Add a file, paste a link, or write your answer. Docket sends it to Canvas and confirms when it’s turned in.</p>
          <p className="mt-4 text-[14px] text-[#59534a]">For supported file, text and link assignments.</p>
        </div>
        <div data-ui className="min-w-0 rounded-[28px] bg-[#fff0c9] p-6 sm:p-10 lg:p-14"><TurnInDemo /></div>
      </Reveal>

      <Reveal className="overflow-hidden rounded-[28px] bg-[#f3f4f5]">
        <div className="grid items-end gap-5 p-7 sm:p-10 md:grid-cols-2 md:gap-16 lg:p-12">
          <h3 className="max-w-md text-balance text-[clamp(28px,4.2vw,52px)] font-semibold leading-[1.04] tracking-[-0.04em] text-[#1d1d1f]">See the week.<br />Find your space.</h3>
          <p className="max-w-md text-[17px] leading-relaxed text-[#30343a]">Canvas due dates and your own events, together. See a busy day coming before it becomes a late night.</p>
        </div>
        <div className="px-4 sm:px-8 lg:px-12"><Image src="/landing/calendar-week.jpg" width={2280} height={1300} sizes="(max-width: 768px) 95vw, 1056px" alt="Docket’s actual week calendar with a week of sample deadlines from six classes, finished ones checked off." className="h-auto w-full rounded-t-[18px]" /></div>
        <p className="px-7 py-4 text-[12px] text-[#595e65] sm:px-10">Sample workspace · Calendar</p>
      </Reveal>

      <Reveal className="mb-10 mt-16 grid gap-6 md:mt-24 md:grid-cols-[1.1fr_0.9fr] md:gap-16">
        <h3 className="max-w-lg text-balance text-[clamp(28px,4.2vw,52px)] font-semibold leading-[1.04] tracking-[-0.04em] text-[#1d1d1f]">The whole picture.<br />In one place.</h3>
        <p className="max-w-md self-end text-[17px] leading-relaxed text-[#30343a]">Teacher feedback, questions and grades belong beside the work. Everything you need to keep moving, close at hand.</p>
      </Reveal>
      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Reveal className="flex min-w-0 flex-col rounded-[24px] bg-[#f7f2f0] p-7 sm:p-9">
          <SpotMail aria-hidden className="mb-5 size-14" />
          <h4 className="text-[26px] font-semibold tracking-[-0.025em] text-[#1d1d1f]">Keep the conversation.</h4>
          <p className="mb-8 mt-3 max-w-md text-[16px] leading-relaxed text-[#30343a]">Messages and announcements in one Inbox. Assignment comments stay beside your work, where you can reply.</p>
          <div data-ui className="mt-auto"><CommentDemo /></div>
        </Reveal>
        <Reveal className="flex min-w-0 flex-col rounded-[24px] bg-[#edf4f8] p-7 sm:p-9">
          <SpotAsk aria-hidden className="mb-5 size-14" />
          <h4 className="text-[26px] font-semibold tracking-[-0.025em] text-[#1d1d1f]">Ask. Find. Keep going.</h4>
          <p className="mb-8 mt-3 max-w-md text-[16px] leading-relaxed text-[#30343a]">Ask Docket what’s due, find an assignment, or make a plan for tonight.</p>
          <div data-ui className="mt-auto"><AssistantDemo /></div>
        </Reveal>
      </div>
      <Reveal className="mt-5 grid items-center gap-8 rounded-[24px] bg-[#edf5ef] p-7 sm:p-10 md:grid-cols-2 md:gap-16">
        <div className="flex flex-col items-start gap-5 sm:flex-row"><SpotGrade aria-hidden className="size-14 shrink-0" /><div><h4 className="text-[26px] font-semibold tracking-[-0.025em] text-[#1d1d1f]">See how you’re doing.</h4><p className="mt-3 max-w-sm text-[16px] leading-relaxed text-[#30343a]">Current grades and recent scores, without digging through every class.</p></div></div>
        <div data-ui><GradesDemo /></div>
      </Reveal>
    </section>
  );
}

const COVERED = [
  { icon: Upload, title: "Turn it in", text: "Files, text, links and recordings go straight to Canvas, with a receipt when it lands.", bg: "#fff0c9" },
  { icon: ListChecks, title: "Take the quiz", text: "Classic Canvas quizzes: answers save as you go, then submit and see your score.", bg: "#edf4f8" },
  { icon: MessageSquare, title: "Join the discussion", text: "Read, reply and like posts, including graded discussions, without leaving the assignment.", bg: "#f7f2f0" },
  { icon: Mail, title: "Hear from teachers", text: "Announcements, messages and comments in one Inbox you can reply from.", bg: "#f1edf8" },
  { icon: GraduationCap, title: "Know your grades", text: "Scores and feedback for every class, plus what-if grades before a test.", bg: "#edf5ef" },
  { icon: Folder, title: "Open the materials", text: "Modules, pages, files and the syllabus open right here, not in another tab.", bg: "#f3f4f5" },
] as const;

/** What a student can do without opening Canvas, and the honest exceptions. */
export function LandingCanvasCovered() {
  return (
    <section id="canvas" className="mx-auto max-w-6xl scroll-mt-28 px-5 pb-32 sm:px-6">
      <Reveal className="mb-10 grid items-end gap-6 md:mb-12 md:grid-cols-[1.2fr_0.8fr] md:gap-16">
        <h2 className="max-w-xl text-balance text-[clamp(36px,5.4vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1d1d1f]">Canvas, covered.</h2>
        <p className="max-w-md text-[18px] leading-relaxed text-[#30343a]">The things you open Canvas for, done in the same calm place you plan your day.</p>
      </Reveal>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {COVERED.map(({ icon: Icon, title, text, bg }, i) => (
          <li key={title} className="h-full">
            {/* Compact rows on phones (six tall cards ran ~1,800px), full cards from sm. */}
            <Reveal delay={Math.min(i, 5) * 0.05} className="flex h-full items-start gap-4 rounded-[22px] p-5 sm:flex-col sm:gap-0 sm:rounded-[24px] sm:p-7" style={{ background: bg }}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-white/80 text-[#1d1d1f] shadow-[0_6px_16px_-10px_rgba(15,23,42,0.35)] sm:size-11 sm:rounded-[14px]"><Icon className="size-5" /></span>
              <div className="min-w-0">
                <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[#1d1d1f] sm:mt-6 sm:text-[22px]">{title}</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-[#30343a] sm:mt-2 sm:text-[15px]">{text}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ul>
      <p className="mt-6 flex items-start gap-2 text-[13px] leading-relaxed text-[#595e65]">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#2b8a5a]" />
        <span>New Quizzes, quizzes that need a lockdown browser and outside tools still run in Canvas. Docket tells you when, and opens the right page in one tap.</span>
      </p>
    </section>
  );
}
