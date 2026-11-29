"use client";

import type { ReactNode } from "react";
import { DateTime } from "luxon";
import { CalendarClock, ExternalLink, MapPin, MessageSquare, ScrollText, UsersRound, ChevronRight } from "@/components/icons";
import { cn } from "@/lib/utils";

export type NextMeeting = { start: DateTime; end: DateTime | null; location: string | null; title: string; now: boolean };
export type PanelPost = { id: string; title: string; label: string; preview: string | null; unread: boolean; onOpen: () => void };

/**
 * "This class" beside the work on wide screens: when it meets, the newest
 * words from the teacher, and the syllabus, people and Canvas. The grade
 * and workload live in the header, so nothing here repeats them.
 */
export function ClassPanel({
  color,
  next,
  posts,
  onAllUpdates,
  onSyllabus,
  onPeople,
  peopleCount,
  canvasHref,
  className,
}: {
  color: string;
  next: NextMeeting | null;
  posts: PanelPost[];
  onAllUpdates: () => void;
  onSyllabus?: () => void;
  onPeople?: () => void;
  peopleCount: number;
  canvasHref: string | null;
  className?: string;
}) {
  const today = DateTime.now().setZone(next?.start.zone ?? undefined);
  const day = next ? (next.start.hasSame(today, "day") ? "Today" : next.start.hasSame(today.plus({ days: 1 }), "day") ? "Tomorrow" : next.start.toFormat("cccc")) : "";
  return (
    <aside className={cn("flex min-h-0 flex-col gap-4", className)}>
      {next && (
        <section className="glass relative overflow-hidden rounded-[var(--radius-xl)] px-5 py-4">
          <p className={cn("flex items-center gap-1.5 text-[12px] font-semibold", next.now ? "text-success" : "text-foreground-muted")}>
            {next.now && <span className="size-1.5 animate-pulse rounded-full bg-success" />}
            <CalendarClock className={cn("size-3.5", next.now && "hidden")} />
            {next.now ? "In class now" : "Next class"}
          </p>
          <p className="mt-1 text-[17px] font-semibold tracking-[-0.01em] text-foreground">
            {next.now ? `Until ${next.end?.toFormat("h:mm a") ?? "later"}` : `${day}, ${next.start.toFormat("h:mm a")}`}
          </p>
          {next.location && (
            <p className="mt-0.5 flex items-center gap-1 text-[13px] text-foreground-muted">
              <MapPin className="size-3.5 shrink-0" /> <span className="truncate">{next.location}</span>
            </p>
          )}
        </section>
      )}

      {posts.length > 0 && (
        <section className="glass relative flex flex-col overflow-hidden rounded-[var(--radius-xl)] p-1.5">
          <div className="flex items-center justify-between px-3.5 pb-1 pt-2.5">
            <h2 className="text-[13px] font-semibold text-foreground-muted">From your teacher</h2>
            <button type="button" onClick={onAllUpdates} className="flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[12px] font-semibold text-accent transition-colors hover:bg-accent-soft">
              All <ChevronRight className="size-3" />
            </button>
          </div>
          {posts.map((post) => (
            <button key={post.id} type="button" onClick={post.onOpen} className="hover-surface flex gap-3 rounded-[16px] px-3.5 py-2.5 text-left">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center" style={{ color }}>
                <MessageSquare className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-[12px] font-medium text-foreground-subtle">
                  {post.label}
                  {post.unread && <span className="size-1.5 rounded-full bg-accent" aria-label="Unread" />}
                </span>
                <span className="mt-0.5 line-clamp-2 block text-[14px] font-semibold leading-snug text-foreground">{post.title}</span>
                {post.preview && <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-foreground-muted">{post.preview}</span>}
              </span>
            </button>
          ))}
        </section>
      )}

      {(onSyllabus || onPeople || canvasHref) && (
        <nav className="glass relative flex flex-col overflow-hidden rounded-[var(--radius-xl)] p-1.5">
          {onSyllabus && <LinkRow icon={<ScrollText className="size-4" />} label="Syllabus" onClick={onSyllabus} color={color} />}
          {onPeople && <LinkRow icon={<UsersRound className="size-4" />} label="People" meta={peopleCount > 0 ? String(peopleCount) : undefined} onClick={onPeople} color={color} />}
          {canvasHref && <LinkRow icon={<ExternalLink className="size-4" />} label="Open in Canvas" href={canvasHref} color={color} />}
        </nav>
      )}
    </aside>
  );
}

function LinkRow({ icon, label, meta, onClick, href, color }: { icon: ReactNode; label: string; meta?: string; onClick?: () => void; href?: string; color: string }) {
  const inner = (
    <>
      <span className="flex size-5 shrink-0 items-center justify-center" style={{ color }}>{icon}</span>
      <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{label}</span>
      {meta && <span className="fade-in-soft text-[13px] tabular-nums text-foreground-subtle">{meta}</span>}
      {!href && <ChevronRight className="size-3.5 shrink-0 text-foreground-subtle/70" />}
    </>
  );
  const cls = "hover-surface flex h-10 items-center gap-3 rounded-[12px] px-3.5";
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>{inner}</a>
  ) : (
    <button type="button" onClick={onClick} className={cn(cls, "text-left")}>{inner}</button>
  );
}
