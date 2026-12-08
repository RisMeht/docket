"use client";

import { useSyncExternalStore, type CSSProperties } from "react";
import { DateTime } from "luxon";
import { DocketMark } from "@/components/logo";
import { AskMark } from "@/components/ui/ask-mark";
import { SAMPLE_WORK, dueLabel, greetingFor, todayLabel } from "@/lib/auth-preview";
import { cn } from "@/lib/utils";

const noSubscribe = () => () => {};
const HOUR = 3_600_000;
const readHour = () => Math.floor(Date.now() / HOUR);
/** The visitor's own clock, to the hour (the server's zone would date it wrong). */
export function useLocalNow(): Date | null {
  const hour = useSyncExternalStore(noSubscribe, readHour, () => 0);
  return hour ? new Date(hour * HOUR) : null;
}

/** Docket's class colors when a class still has the default blue. */
export const CLASS_COLORS = ["#3f8fd8", "#e78276", "#2fa38f", "#c084fc", "#f59e0b", "#0ea5e9", "#ef6f9a", "#84cc16", "#6366f1", "#14b8a6"];
export function classColor(color: string | null | undefined, i: number) {
  return !color || color.toUpperCase() === "#4C82FB" ? CLASS_COLORS[i % CLASS_COLORS.length] : color;
}

export interface PreviewRow { id: string; title: string; course: string; color: string; due: string }

/** What Today looks like: their name, today's date, and either sample work
 * (Welcome) or their real work and first plan (Done). */
export function TodayPreview({ name, rows, plan, subtitle, className }: { name: string; rows?: PreviewRow[]; plan?: string | null; subtitle?: string; className?: string }) {
  const now = useLocalNow();
  const sample: PreviewRow[] = SAMPLE_WORK.map((w) => ({ id: w.title, title: w.title, course: w.course, color: w.color, due: now ? dueLabel(w.days, now) : "" }));
  const list = rows ?? sample;
  return (
    <div className={cn("ob2-card ob2-today", className)} aria-hidden>
      <p className="ob2-today-date">{now ? todayLabel(now) : " "}</p>
      <p className="ob2-today-greet">{now ? greetingFor(now.getHours()) : "Hello"}{name ? `, ${name}` : ""}</p>
      {subtitle && <p className="mt-1 text-[13px] opacity-60">{subtitle}</p>}
      {plan && (
        <div className="ob2-today-plan"><AskMark className="mt-0.5 size-4 shrink-0 text-accent" /><span>{plan}</span></div>
      )}
      <ul className="ob2-rows">
        {list.slice(0, 4).map((w, i) => (
          <li key={w.id} className="ob2-row" style={{ animationDelay: `${140 + i * 60}ms` }}>
            <span className="ob2-ring" />
            <span className="min-w-0 flex-1">
              <b>{w.title}</b>
              <small><span className="ob2-dot" style={{ background: w.color }} /><span className="truncate">{w.course}</span><span className="opacity-60">·</span><span className="shrink-0">{w.due}</span></small>
            </span>
          </li>
        ))}
        {!list.length && <li className="ob2-row"><span className="ob2-ring" /><span className="min-w-0 flex-1"><b>Nothing due right now</b><small>New work lands here as Canvas posts it</small></span></li>}
      </ul>
    </div>
  );
}

/** Small tags that drift in around the Welcome preview. */
export function FloatingTags() {
  const tags = [
    { text: "Due tonight", color: "#e78276", style: { top: "-20px", left: "7%", "--fx": "-18px", "--fy": "6px", animationDelay: "250ms" } },
    { text: "Plan tonight", color: "#1b76d0", style: { top: "30%", right: "-30px", "--fx": "18px", "--fy": "0px", animationDelay: "420ms" } },
    { text: "7 day streak", color: "#f59e0b", style: { bottom: "-18px", right: "10%", "--fx": "14px", "--fy": "10px", animationDelay: "600ms" } },
  ];
  return (
    <>
      {tags.map((t) => (
        <span key={t.text} className="ob2-float" style={t.style as CSSProperties} aria-hidden><i style={{ background: t.color }} />{t.text}</span>
      ))}
    </>
  );
}

/** School step: their school's Canvas joined to Docket. */
export function SchoolVisual({ school, host }: { school: string | null; host: string | null }) {
  const initial = (school ?? host ?? "?").replace(/^the\s+/i, "").charAt(0).toUpperCase();
  return (
    <div className="ob2-join" aria-hidden>
      <div className="ob2-card p-5">
        <span className="ob2-monogram">{initial}</span>
        <p className="mt-3 truncate text-[15px] font-semibold">{school ?? "Your school"}</p>
        <p className="truncate text-[12.5px] opacity-55">{host ?? "yourschool.instructure.com"}</p>
        <div className="mt-4 flex flex-col gap-2">
          {CLASS_COLORS.slice(0, 4).map((c, i) => (
            <span key={c} className="flex items-center gap-2"><span className="ob2-dot" style={{ background: c }} /><span className="ob2-ghost" style={{ width: `${78 - i * 12}%` }} /></span>
          ))}
        </div>
      </div>
      <span className="ob2-join-line" />
      <div className="ob2-card grid place-items-center gap-3 p-5 text-center">
        <DocketMark size={52} />
        <p className="text-[15px] font-semibold">Docket</p>
        <p className="text-[12.5px] leading-snug opacity-55">Every class, one calm list</p>
      </div>
    </div>
  );
}

export interface BuildCourse { id: string; name: string; color: string }
export interface BuildItem { id: string; title: string; color: string; due: string | null }

/** The showpiece: a week that assembles itself as Canvas comes in. Classes
 * fly in with their colors, then assignments drop into their days. */
export function PlannerAssembly({ courses, items, timezone, loading, compact }: { courses: BuildCourse[]; items: BuildItem[]; timezone: string; loading: boolean; compact?: boolean }) {
  const now = useLocalNow();
  const base = DateTime.fromJSDate(now ?? new Date(0)).setZone(timezone).startOf("day");
  const days = Array.from({ length: 7 }, (_, i) => base.plus({ days: i }));
  const perDay = days.map((d) => items.filter((it) => it.due && DateTime.fromISO(it.due).setZone(timezone).hasSame(d, "day")));
  const cap = compact ? 2 : 4;
  let n = 0;
  const shown = compact ? courses.slice(0, 4) : courses.slice(0, 8);
  return (
    <div className="ob2-card ob2-build" aria-hidden>
      <div className="ob2-build-head">
        <b>Your week</b>
        <span>{now ? `${days[0].toFormat("LLL d")} to ${days[6].toFormat("LLL d")}` : ""}</span>
      </div>
      <div className="ob2-classes">
        {shown.map((c, i) => (
          <span key={c.id} className="ob2-class" style={{ "--c": c.color, "--i": i } as CSSProperties}><i /><span>{c.name}</span></span>
        ))}
        {courses.length > shown.length && <span className="ob2-class" style={{ "--c": "#64748b", "--i": shown.length } as CSSProperties}><span>+{courses.length - shown.length}</span></span>}
        {!courses.length && !loading && <span className="ob2-class" style={{ "--c": "#94a3b8", "--i": 0 } as CSSProperties}><i /><span>No due dates yet</span></span>}
        {!courses.length && loading && Array.from({ length: compact ? 3 : 5 }, (_, i) => <span key={i} className="ob2-skel" style={{ width: 70 + (i % 3) * 18, height: 26, borderRadius: 99, "--i": i } as CSSProperties} />)}
      </div>
      <div className="ob2-week" style={compact ? { gap: 4 } : undefined}>
        {days.map((d, di) => (
          <div key={di} className="ob2-day" data-today={di === 0 ? "" : undefined} style={compact ? { minHeight: 84 } : undefined}>
            <small>{d.toFormat("ccc")}<b>{d.toFormat("d")}</b></small>
            {loading && !items.length
              ? Array.from({ length: (di * 7) % 3 }, (_, i) => <span key={i} className="ob2-skel" style={{ "--i": di + i } as CSSProperties} />)
              : <>
                {perDay[di].slice(0, cap).map((it) => (
                  <span key={it.id} className="ob2-pill" title={it.title} style={{ "--c": it.color, "--i": n++ } as CSSProperties}>{it.title}</span>
                ))}
                {perDay[di].length > cap && <span className="ob2-pill" data-more style={{ "--c": "#64748b", "--i": n++ } as CSSProperties}>+{perDay[di].length - cap}</span>}
              </>}
          </div>
        ))}
      </div>
    </div>
  );
}
