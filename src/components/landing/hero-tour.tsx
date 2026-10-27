"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BookOpen, CalendarDays, Check, CheckCircle2, FileText, Mail, Search, Sparkles, Sun, Upload, X } from "@/components/icons";
import { DocketMark } from "@/components/logo";
import { CALM_EASE } from "@/lib/motion";
import { useLandingSequence } from "@/components/landing/landing-motion";
import { cn } from "@/lib/utils";

const ROWS = [
  { title: "Cell Respiration Lab", course: "AP Biology", color: "#28a76d", time: "11:59 PM" },
  { title: "Problem Set 7", course: "Calculus BC", color: "#4c7eff", time: "11:59 PM" },
  { title: "Gatsby Chapter 5", course: "English 11", color: "#e6a128", time: "Tomorrow" },
];
const CAPTIONS = ["Your day, already in order.", "Everything you need, right here.", "Your work is ready.", "Straight to Canvas.", "Received. You can breathe.", "One less thing on your mind.", "Make room for the rest of your day."];
const TRANSITION = { duration: .45, ease: CALM_EASE };

/** A continuously rendered product film, rather than compressed screenshot
 * crossfades. Typography stays native and sharp at every display density.
 * The sample workflow never sends a request or submits real student work. */
export function HeroProductTour() {
  const { ref, phase, reduced, playing } = useLandingSequence([2600, 2400, 2000, 2200, 1800, 650, 3300]);
  const step = reduced ? 6 : phase;
  const opened = step >= 1 && step <= 4;
  const completed = step >= 5;
  const attached = step >= 2;
  const sending = step === 3;
  const received = step === 4;
  return (
    <figure ref={ref} className="@container/tour text-left" role="img" aria-label="Animated sample workspace: an assignment opens, a lab report is attached, Canvas confirms receipt, and the finished assignment is checked off. No real work is submitted.">
      <div className="flex min-h-[540px] overflow-hidden bg-[#eef2f7] @min-[42rem]/tour:min-h-[540px]">
        <div aria-hidden className="hidden w-[176px] shrink-0 flex-col bg-white/85 p-5 @min-[42rem]/tour:flex @min-[56rem]/tour:w-[200px]">
          <div className="mb-7 flex items-center gap-2 text-[19px] font-semibold tracking-tight text-[#1d1d1f]"><DocketMark size={25} />Docket</div>
          <div className="mb-6 flex items-center gap-2.5"><span className="grid size-8 place-items-center rounded-xl bg-[#dce8ff] text-[11px] font-semibold text-[#3962ae]">MC</span><div><p className="text-[12px] font-semibold text-[#30343a]">Maya’s workspace</p><p className="mt-0.5 text-[10px] text-[#576274]">Canvas connected</p></div></div>
          {[{ label: "Today", icon: Sun }, { label: "Calendar", icon: CalendarDays }, { label: "Inbox", icon: Mail }].map(({ label, icon: Icon }, index) => <div key={label} className={cn("mb-1 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12px]", index === 0 ? "bg-[#e8efff] font-semibold text-[#245ca3]" : "text-[#576274]")}><Icon className="size-4" />{label}</div>)}
          <p className="mb-2 mt-6 px-2.5 text-[11px] font-semibold text-[#758092]">Classes</p>
          {ROWS.map(row => <div key={row.course} className="flex items-center gap-2.5 px-2.5 py-2 text-[12px] text-[#576274]"><span className="size-1.5 rounded-full" style={{ background: row.color }} />{row.course}</div>)}
          <div className="mt-auto flex items-center gap-2 px-2.5 pt-7 text-[11px] text-[#758092]"><BookOpen className="size-3.5" />Your space. Your pace.</div>
        </div>
        <div className="relative min-w-0 flex-1 overflow-hidden">
          <div aria-hidden className="flex h-12 items-center justify-between gap-4 bg-white/70 px-4 @min-[42rem]/tour:h-14 @min-[42rem]/tour:px-6">
            <div className="flex min-w-0 items-center gap-2 text-[11px] text-[#758092]"><Search className="size-3.5 shrink-0" /><span className="truncate">Find anything in your day</span></div><span className="shrink-0 rounded-full bg-[#2775cf] px-3 py-1.5 text-[11px] font-semibold text-white">+ New task</span>
          </div>
          <div className="p-4 @min-[42rem]/tour:p-7 @min-[56rem]/tour:p-9">
            <p className="text-[11px] text-[#637083] @min-[42rem]/tour:text-[12px]">Monday, October 26</p>
            <div className="mb-5 mt-1.5 flex items-center justify-between gap-3 @min-[42rem]/tour:mb-7"><p className="text-[24px] font-semibold leading-tight tracking-[-0.035em] text-[#1d1d1f] @min-[42rem]/tour:text-[32px]">Good afternoon, Maya.</p><Sun aria-hidden className="hidden size-8 text-[#d49a24] @min-[42rem]/tour:block" /></div>
            <div className="mb-4 flex items-center gap-4 text-[11px] text-[#637083] @min-[42rem]/tour:text-[13px]"><span><strong className="text-[#30343a]">{completed ? 2 : 3}</strong> to do</span><span className="text-[#278652]"><strong>{completed ? 1 : 0}</strong> done</span></div>
            <div aria-hidden className="rounded-2xl bg-white p-1.5 @min-[42rem]/tour:p-2.5">
              <p className="px-3 py-3 text-[12px] font-semibold text-[#30343a] @min-[42rem]/tour:text-[14px]">This week <span className="ml-1 font-normal text-[#758092]">One clear view.</span></p>
              {ROWS.map((row, index) => <div key={row.title} className="relative flex min-w-0 items-center gap-3 rounded-xl px-3 py-3 @min-[42rem]/tour:py-4">
                <span className="h-9 w-[3px] shrink-0 rounded-full" style={{ background: row.color }} />
                <span className="relative grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px] border-[#bdc5cd]"><motion.span initial={false} animate={{ opacity: index === 0 && completed ? 1 : 0, transform: index === 0 && completed ? "scale(1)" : "scale(.8)" }} transition={TRANSITION} className="absolute -inset-[1.5px] grid place-items-center rounded-full bg-[#28a76d] text-white"><Check className="size-3" /></motion.span></span>
                <div className="min-w-0 flex-1"><motion.p initial={false} animate={{ opacity: index === 0 && completed ? .45 : 1 }} transition={TRANSITION} className={cn("truncate text-[13px] font-semibold text-[#30343a] @min-[42rem]/tour:text-[16px]", index === 0 && completed && "line-through")}>{row.title}</motion.p><p className="mt-1 truncate text-[10px] text-[#758092] @min-[42rem]/tour:text-[12px]">{row.course} · {row.time}</p></div>
                <ArrowRight className="hidden size-4 shrink-0 text-[#758092] @min-[42rem]/tour:block" />
              </div>)}
            </div>
            <div aria-hidden className="mt-4 hidden items-center gap-3 rounded-2xl bg-[#e0e9f6] px-4 py-3 @min-[42rem]/tour:flex"><Sparkles className="size-4 text-[#4d709e]" /><p className="text-[12px] text-[#4d709e]">Keep a little room for whatever comes next.</p></div>
          </div>
          <AnimatePresence initial={false}>
            {opened && <motion.div key="assignment" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .4, ease: CALM_EASE }} className="absolute inset-0 grid place-items-center bg-[#25334c]/15 p-3 @min-[42rem]/tour:p-6">
              <motion.div initial={{ transform: "translateY(10px) scale(.98)" }} animate={{ transform: "translateY(0) scale(1)" }} exit={{ transform: "translateY(6px) scale(.985)" }} transition={TRANSITION} className="w-full max-w-[720px] overflow-hidden rounded-[22px] bg-white shadow-[0_16px_70px_-20px_rgba(22,41,69,.4)]">
                <div className="p-5 @min-[42rem]/tour:p-7">
                  <div className="mb-3 flex items-center justify-between"><span className="rounded-full bg-[#e3f4e9] px-2.5 py-1 text-[10px] font-semibold text-[#278652]">AP Biology</span><X className="size-4 text-[#758092]" /></div>
                  <p className="text-[23px] font-semibold leading-tight tracking-[-0.035em] text-[#1d1d1f] @min-[42rem]/tour:text-[30px]">Cell Respiration Lab</p>
                  <p className="mt-2 text-[11px] text-[#758092] @min-[42rem]/tour:text-[12px]">Due tonight, 11:59 PM · File upload</p>
                  <div className="mt-5 grid min-w-0 gap-5 @min-[48rem]/tour:grid-cols-[1fr_1fr] @min-[48rem]/tour:gap-7">
                    <div><p className="mb-3 hidden text-[13px] font-semibold text-[#30343a] @min-[48rem]/tour:block">Instructions</p><p className="text-[12px] leading-relaxed text-[#576274] @min-[42rem]/tour:text-[14px]">Include your results, graph and conclusion. Submit your finished lab report as a PDF.</p></div>
                    <div className="min-w-0"><p className="mb-3 hidden text-[14px] font-semibold text-[#30343a] @min-[48rem]/tour:block">Turn it in</p>
                  <div className="relative grid min-h-[94px] overflow-hidden rounded-2xl bg-[#f1f5fa] p-4 @min-[42rem]/tour:min-h-[110px]">
                    <motion.div initial={false} animate={{ opacity: attached ? 0 : 1 }} transition={TRANSITION} className="col-start-1 row-start-1 flex flex-col items-center justify-center gap-2 text-[#637083]"><Upload className="size-6" /><p className="text-[12px]">Bring your work here.</p></motion.div>
                    <motion.div initial={false} animate={{ opacity: attached ? 1 : 0, transform: attached ? "translateY(0)" : "translateY(8px)" }} transition={TRANSITION} className="col-start-1 row-start-1 flex items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white"><FileText className="size-6 text-[#2775cf]" /></span><div className="min-w-0 flex-1"><p className="truncate text-[12px] font-semibold text-[#30343a] @min-[42rem]/tour:text-[14px]">Lab_Report_Final.pdf</p><p className="mt-1 text-[10px] text-[#758092]">2.4 MB · PDF document</p></div><CheckCircle2 className="size-5 shrink-0 text-[#28a76d]" /></motion.div>
                  </div>
                  <div className="mt-4 grid overflow-hidden rounded-full bg-[#2775cf] px-5 py-3 text-[12px] font-semibold text-white @min-[42rem]/tour:text-[14px]">
                    {["Turn in assignment", "Sending to Canvas…", "Turned in on Canvas"].map((label, i) => <motion.span key={label} initial={false} animate={{ opacity: (received ? 2 : sending ? 1 : 0) === i ? 1 : 0 }} transition={{ duration: .25 }} className="col-start-1 row-start-1 flex items-center justify-center gap-2">{i === 2 && <CheckCircle2 className="size-4" />}{label}</motion.span>)}
                    <motion.span initial={false} animate={{ scaleX: sending || received ? 1 : 0, opacity: sending ? .2 : 0 }} transition={{ scaleX: { duration: sending && playing ? 1.8 : 0, ease: "linear" }, opacity: { duration: .2 } }} className="col-start-1 row-start-1 -mx-5 -my-3 origin-left bg-white" />
                  </div>
                  <div className="mt-3 grid text-center text-[10px] text-[#637083] @min-[42rem]/tour:text-[11px]"><span className={cn("col-start-1 row-start-1 transition-opacity duration-300", received ? "opacity-0" : "opacity-100")}>Your work goes straight to your teacher on Canvas.</span><span className={cn("col-start-1 row-start-1 font-medium text-[#278652] transition-opacity duration-300", received ? "opacity-100" : "opacity-0")}>Canvas received your work. All done.</span></div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>}
          </AnimatePresence>
          <AnimatePresence initial={false}>
            {completed && <motion.div key="receipt" initial={{ opacity: 0, transform: "translateY(8px)" }} animate={{ opacity: 1, transform: "translateY(0)" }} exit={{ opacity: 0, transform: "translateY(4px)" }} transition={TRANSITION} className="absolute inset-x-4 bottom-4 mx-auto flex w-fit max-w-[calc(100%_-_2rem)] items-center gap-2.5 rounded-2xl bg-[#184d3c] px-4 py-3 text-[12px] text-white shadow-lg @min-[42rem]/tour:bottom-8"><CheckCircle2 className="size-5 shrink-0" /><p>Lab report turned in. <span className="font-semibold">Nice work, Maya.</span></p></motion.div>}
          </AnimatePresence>
          <motion.div aria-hidden initial={false} animate={{ opacity: !reduced && !completed ? 1 : 0, transform: step === 0 ? "translate(69%, 49%)" : step === 1 ? "translate(73%, 56%)" : "translate(73%, 69%)" }} transition={{ duration: .85, ease: CALM_EASE }} className="pointer-events-none absolute inset-0 z-10 hidden @min-[42rem]/tour:block">
            <svg width="25" height="31" viewBox="0 0 25 31" fill="none"><path d="M3 2v23l6-5 5 9 4-2-5-9h9L3 2Z" fill="#1d2735" stroke="white" strokeWidth="2" strokeLinejoin="round" /></svg>
          </motion.div>
        </div>
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-3 sm:px-6 sm:py-4">
        <span className="grid text-[12px] font-medium text-[#30343a] sm:text-[14px]" aria-hidden>{CAPTIONS.map((caption, i) => <span key={caption} className="col-start-1 row-start-1 transition-opacity duration-500" style={{ opacity: step === i ? 1 : 0 }}>{caption}</span>)}</span>
        <span className="text-[10px] text-[#637083] sm:text-[12px]">Animated sample · No real work submitted</span>
      </figcaption>
    </figure>
  );
}
