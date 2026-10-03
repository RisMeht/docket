"use client";

import { motion } from "framer-motion";
import { CalendarRange, GraduationCap, Mail, Settings, StickyNote, Sun, Star, AlertTriangle, MessageSquare } from "@/components/icons";
import { Monogram } from "@/components/app-shell/monogram";
import { cn } from "@/lib/utils";

const NAV = [
  { icon: Sun, label: "Today", active: true, count: 3 },
  { icon: CalendarRange, label: "Calendar" },
  { icon: Mail, label: "Inbox", count: 1 },
  { icon: GraduationCap, label: "Grades" },
  { icon: StickyNote, label: "Notes" },
];
const CLASSES = [
  { name: "AP Bio", color: "#34d399" },
  { name: "Calculus BC", color: "#4c7eff" },
  { name: "English 11", color: "#f5a524" },
  { name: "US History", color: "#a78bfa" },
];
const ROWS = [
  { title: "Cell Respiration Lab", cls: "AP Bio", color: "#34d399", when: "Today, 11:59 PM", tag: "Due today", hot: true },
  { title: "Problem Set 7", cls: "Calculus BC", color: "#4c7eff", when: "Today, 11:59 PM", tag: "Due today", hot: true },
  { title: "Gatsby Ch. 5 Response", cls: "English 11", color: "#f5a524", when: "Wed, 8:00 AM", tag: "Wednesday" },
  { title: "Reconstruction DBQ", cls: "US History", color: "#a78bfa", when: "Fri, 11:59 PM", tag: "Friday" },
];

/**
 * A faithful, static-data replica of Docket's Today page in a window,
 * sitting on the ocean scene — the product shot for the landing page.
 */
export function AppMock({ className, animate = true }: { className?: string; animate?: boolean }) {
  return (
    <div data-scene="ocean" className={cn("relative overflow-hidden rounded-[22px] text-left", className)}>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#bfe8f5,#eef9fb)]" />
      <div className="absolute -bottom-10 left-0 right-0 h-40 bg-[radial-gradient(120%_100%_at_50%_100%,#4fb8d6_0%,#7fd4e6_45%,transparent_70%)] opacity-70" />
      <div className="absolute right-16 top-8 size-20 rounded-full bg-[radial-gradient(circle_at_40%_35%,#fffdf0,#ffcf5c_55%,#f5a623)] shadow-[0_0_60px_20px_rgba(255,214,102,0.35)]" />

      <div className="relative m-3 overflow-hidden rounded-[16px] border border-white/60 bg-white/55 shadow-[0_30px_80px_-30px_rgba(15,40,60,0.45)] backdrop-blur-2xl sm:m-5">
        {/* Window chrome */}
        <div className="flex items-center gap-1.5 border-b border-black/[0.05] px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
          <span className="mx-auto rounded-md bg-black/[0.04] px-3 py-0.5 text-[10.5px] font-medium text-black/45">docketplanner.me</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[190px_1fr]">
          {/* Sidebar */}
          <aside className="hidden flex-col gap-0.5 border-r border-black/[0.05] bg-white/40 p-3 md:flex">
            <div className="mb-2 flex items-center gap-2 rounded-xl p-1.5">
              <Monogram name="Maya Chen" className="size-7 text-[10.5px]" />
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[12px] font-semibold text-[#1d1d1f]">Maya Chen</p>
                <p className="flex items-center gap-1 text-[10px] text-black/45">
                  <span className="size-1.5 rounded-full bg-[#2f9e5b]" /> Synced just now
                </p>
              </div>
            </div>
            {NAV.map((n) => (
              <div
                key={n.label}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12px]",
                  n.active ? "bg-white/80 font-semibold text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.06)]" : "text-black/55"
                )}
              >
                <n.icon className={cn("size-[15px]", n.active && "text-[#1b76d0]")} weight={n.active ? "bold" : "duotone"} />
                <span className="flex-1">{n.label}</span>
                {n.count && <span className="rounded-full bg-black/[0.06] px-1.5 text-[9.5px] font-semibold text-black/50">{n.count}</span>}
              </div>
            ))}
            <p className="mb-1 mt-3 px-2 text-[9.5px] font-semibold uppercase tracking-wider text-black/35">Classes</p>
            {CLASSES.map((c) => (
              <div key={c.name} className="flex items-center gap-2 px-2 py-1 text-[11.5px] text-black/60">
                <span className="size-1.5 rounded-full" style={{ background: c.color }} />
                {c.name}
              </div>
            ))}
            <div className="mt-auto flex items-center gap-2 px-2 pt-6 text-[11.5px] text-black/45">
              <Settings className="size-[14px]" weight="duotone" /> Settings
            </div>
          </aside>

          {/* Today */}
          <div className="flex flex-col gap-3 p-4 sm:p-5">
            <div className="rounded-2xl border border-white/70 bg-white/70 p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-black/40">Monday, October 5</p>
              <p className="mt-1 text-[22px] font-bold tracking-[-0.03em] text-[#1d1d1f] sm:text-[26px]">Good evening, Maya</p>
              <p className="mt-1 text-[12px] text-black/55">
                <b className="text-[#1d1d1f]">4</b> due this week · <b className="text-[#e03e3e]">1</b> missing · <b className="text-[#1d1d1f]">6</b> done
              </p>
            </div>

            <div className="grid gap-3 lg:grid-cols-[1fr_200px]">
              <div className="flex flex-col gap-1.5 rounded-2xl border border-white/70 bg-white/70 p-2">
                {ROWS.map((r, i) => (
                  <motion.div
                    key={r.title}
                    initial={animate ? { opacity: 0, y: 8 } : false}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.25 + i * 0.07, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    className="flex items-center gap-2.5 rounded-xl px-2 py-2"
                  >
                    <span className="h-7 w-[3px] rounded-full" style={{ background: r.color }} />
                    <span className="size-4 shrink-0 rounded-full border-[1.5px] border-black/25" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-[#1d1d1f]">{r.title}</p>
                      <p className="truncate text-[10.5px] text-black/45">
                        {r.cls} · <span className={r.hot ? "font-semibold text-[#e03e3e]" : ""}>{r.when}</span>
                      </p>
                    </div>
                    <Star className="size-3.5 text-black/25" />
                  </motion.div>
                ))}
              </div>
              <div className="hidden flex-col gap-3 lg:flex">
                <div className="rounded-2xl border border-white/70 bg-white/70 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1d1d1f]">
                    <AlertTriangle className="size-3.5 text-[#e03e3e]" weight="bold" /> Missing
                  </p>
                  <p className="mt-1.5 text-[11.5px] text-[#1d1d1f]">Unit 2 Quiz Corrections</p>
                  <p className="text-[10px] text-black/45">Calculus BC · 2 days late</p>
                </div>
                <div className="rounded-2xl border border-white/70 bg-white/70 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1d1d1f]">
                    <MessageSquare className="size-3.5 text-[#1b76d0]" weight="bold" /> From your teachers
                  </p>
                  <p className="mt-1.5 text-[11.5px] text-[#1d1d1f]">Cell Respiration Lab</p>
                  <p className="text-[10px] text-black/45">Mr. Okafor commented</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
