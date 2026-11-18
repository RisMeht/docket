"use client";

import type { ReactNode } from "react";
import { DateTime } from "luxon";
import { ArrowRight, CalendarClock, ExternalLink, MapPin, MessageSquare, ScrollText, UsersRound } from "@/components/icons";
import { cn } from "@/lib/utils";

export type NextMeeting = { start: DateTime; end: DateTime | null; location: string | null; title: string; now: boolean };
export type PanelPost = { title: string; label: string; preview: string | null; unread: boolean; onOpen: () => void };

/**
 * "This class" beside the work on wide screens: the few things a student
 * opens a class page for, each one tap away: the grade, when class meets
 * next and where, the newest word from the teacher, and the syllabus,
 * people and Canvas. Fits the screen; nothing here scrolls the page.
 */
export function ClassPanel({
  color,
  grade,
  score,
  doneLine,
  onOpenGrades,
  next,
  post,
  onSyllabus,
  onPeople,
  peopleCount,
  canvasHref,
  className,
}: {
  color: string;
  grade: string | null;
  score: number | null;
  doneLine: string;
  onOpenGrades: () => void;
  next: NextMeeting | null;
  post: PanelPost | null;
  onSyllabus?: () => void;
  onPeople?: () => void;
  peopleCount: number;
  canvasHref: string | null;
  className?: string;
}) {
  const today = DateTime.now().setZone(next?.start.zone ?? undefined);
  const day = next ? (next.start.hasSame(today, "day") ? "Today" : next.start.hasSame(today.plus({ days: 1 }), "day") ? "Tomorrow" : next.start.toFormat("cccc")) : "";
  return (
    <aside className={cn("glass flex min-h-0 flex-col overflow-y-auto overscroll-contain rounded-[var(--radius-xl)] [&>*+*]:border-t [&>*+*]:border-[var(--hairline)]", className)}>
      <button type="button" onClick={onOpenGrades} className="group flex items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-overlay-hover">
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] font-semibold text-foreground-muted">{grade ? "Your grade" : "Work done"}</span>
          <span className="mt-1 flex items-baseline gap-2">
            <span className="text-[32px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-foreground">{grade ?? doneLine}</span>
            {grade && score != null && <span className="text-[14px] font-medium tabular-nums text-foreground-muted">{Math.round(score * 10) / 10}%</span>}
          </span>
          {score != null && (
            <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
              <span className="block h-full rounded-full" style={{ width: `${Math.max(2, Math.min(100, score))}%`, background: color }} />
            </span>
          )}
        </span>
        <ArrowRight className="size-4 shrink-0 text-foreground-subtle transition-transform group-hover:translate-x-0.5" />
      </button>

      {next && (
        <Row icon={<CalendarClock className="size-4" />} label={next.now ? "In class now" : "Next class"} accent={next.now}>
          <span className="block text-[15px] font-semibold text-foreground">
            {next.now ? `Until ${next.end?.toFormat("h:mm a") ?? "later"}` : `${day}, ${next.start.toFormat("h:mm a")}`}
          </span>
          {next.location && (
            <span className="mt-0.5 flex items-center gap-1 text-[13px] text-foreground-muted">
              <MapPin className="size-3.5 shrink-0" /> <span className="truncate">{next.location}</span>
            </span>
          )}
        </Row>
      )}

      {post && (
        <button type="button" onClick={post.onOpen} className="flex gap-3 px-5 py-4 text-left transition-colors hover:bg-overlay-hover">
          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center text-accent">
            <MessageSquare className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground-muted">
              {post.label}
              {post.unread && <span className="size-1.5 rounded-full bg-accent" />}
            </span>
            <span className="mt-0.5 line-clamp-2 block text-[14px] font-semibold leading-snug text-foreground">{post.title}</span>
            {post.preview && <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-foreground-muted">{post.preview}</span>}
          </span>
        </button>
      )}

      <div className="flex flex-col p-2">
        {onSyllabus && <LinkRow icon={<ScrollText className="size-4" />} label="Syllabus" onClick={onSyllabus} color={color} />}
        {onPeople && <LinkRow icon={<UsersRound className="size-4" />} label="People" meta={peopleCount > 0 ? String(peopleCount) : undefined} onClick={onPeople} color={color} />}
        {canvasHref && <LinkRow icon={<ExternalLink className="size-4" />} label="Open in Canvas" href={canvasHref} color={color} />}
      </div>
    </aside>
  );
}

function Row({ icon, label, children, accent }: { icon: ReactNode; label: string; children: ReactNode; accent?: boolean }) {
  return (
    <div className="flex gap-3 px-5 py-4">
      <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center", accent ? "text-success" : "text-foreground-muted")}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[12px] font-semibold", accent ? "text-success" : "text-foreground-muted")}>{label}</span>
        {children}
      </span>
    </div>
  );
}

function LinkRow({ icon, label, meta, onClick, href, color }: { icon: ReactNode; label: string; meta?: string; onClick?: () => void; href?: string; color: string }) {
  const inner = (
    <>
      <span className="flex size-5 shrink-0 items-center justify-center" style={{ color }}>{icon}</span>
      <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{label}</span>
      {meta && <span className="fade-in-soft text-[13px] tabular-nums text-foreground-subtle">{meta}</span>}
    </>
  );
  const cls = "flex h-10 items-center gap-3 rounded-[10px] px-3 transition-colors hover:bg-overlay-hover";
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>{inner}</a>
  ) : (
    <button type="button" onClick={onClick} className={cn(cls, "text-left")}>{inner}</button>
  );
}
