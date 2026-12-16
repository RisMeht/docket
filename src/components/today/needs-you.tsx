"use client";

import { useRouter, usePathname } from "next/navigation";
import type { DateTime } from "luxon";
import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { SPRING } from "@/lib/motion";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AlertCircle, ChevronRight, Mail, Star, CheckCircle2, MessageSquare, Megaphone } from "@/components/icons";
import { CatchUpRow, type CatchUpItem } from "@/components/today/catch-up";
import { feedItemHref, feedKindLabel, markFeedItemOpened, type FeedItem } from "@/lib/inbox-feed";
import { friendlyCourseName } from "@/lib/course-name";
import { gradeLabel } from "@/lib/seen-grades";
import { openAssignment, openTask } from "@/lib/open-item";
import { cn } from "@/lib/utils";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";

/*
 * What needs you, as counts (docs/SIMPLIFY_PLAN.md §4): missing work, new
 * from teachers (posts, messages, comments, new grades) and starred. Each
 * chip shows only when its count isn't zero and opens a short list (a sheet
 * on phones) with one way on. Replaces Today's side column.
 */
export type Update = { key: string; icon: "mail" | "comment" | "announce" | "grade"; title: string; detail: string; go: () => void };

export function NeedsYou({
  missing,
  catchUpItems,
  now,
  onCatchUp,
  onOpenMissing,
  onDoneItem,
  onHideItem,
  updates,
  starred,
  className,
}: {
  missing: number;
  catchUpItems: CatchUpItem[];
  now: DateTime;
  onCatchUp: () => void;
  onOpenMissing: (item: CatchUpItem) => void;
  onDoneItem: (item: CatchUpItem) => void;
  onHideItem: (item: CatchUpItem) => void;
  updates: Update[];
  starred: { assignments: AssignmentDTO[]; tasks: TaskDTO[] };
  className?: string;
}) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const starCount = starred.assignments.length + starred.tasks.length;
  if (!missing && !updates.length && !starCount) return null;
  // Chips come and go with a small scale and fade; the others glide over.
  const chip = (key: string, node: ReactNode) => (
    <motion.span
      key={key}
      layout={reduce ? false : "position"}
      initial={reduce ? false : { opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1, transition: SPRING.snappy }}
      exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.92, transition: { duration: 0.12, ease: "easeOut" } }}
      transition={SPRING.default}
      className="inline-flex"
    >
      {node}
    </motion.span>
  );
  return (
    <div className={cn("needs-you relative mt-3 flex flex-wrap gap-2", className)}>
      <AnimatePresence initial={false} mode="popLayout">
      {missing > 0 && chip("missing",
        <Peek
          label={<><AlertCircle className="size-[15px] text-danger" weight="bold" /><span className="t-num font-semibold text-danger">{missing}</span> missing</>}
          aria={`${missing} missing. Show them`}
          title={`${missing} missing`}
          foot={{ label: `Catch up on ${missing}`, onClick: onCatchUp }}
          more={{ label: "Missing tab", onClick: () => router.push("/today?tab=missing") }}
        >
          {catchUpItems.slice(0, 6).map((item) => (
            <CatchUpRow key={`${item.kind}-${item.id}`} item={item} now={now} onOpen={() => onOpenMissing(item)} onDone={() => onDoneItem(item)} onHide={() => onHideItem(item)} />
          ))}
        </Peek>
      )}
      {updates.length > 0 && chip("teachers",
        <Peek
          label={<><Mail className="size-[15px] text-accent" weight="duotone" /><span className="t-num font-semibold">{updates.length}</span> from teachers</>}
          aria={`${updates.length} new from teachers. Show them`}
          title={`${updates.length} new from teachers`}
          foot={{ label: "Open Inbox", onClick: () => router.push("/inbox") }}
        >
          {updates.slice(0, 6).map((u) => (
            <PeekRow key={u.key} onClick={u.go} icon={u.icon === "grade" ? <CheckCircle2 className="size-4 text-success" weight="duotone" /> : u.icon === "comment" ? <MessageSquare className="size-4 text-accent" weight="duotone" /> : u.icon === "announce" ? <Megaphone className="size-4 text-accent" weight="duotone" /> : <Mail className="size-4 text-accent" weight="duotone" />} title={u.title} detail={u.detail} />
          ))}
        </Peek>
      )}
      {starCount > 0 && chip("starred",
        <Peek
          label={<><Star className="size-[15px] text-amber-500" weight="bold" /><span className="t-num font-semibold">{starCount}</span> starred</>}
          aria={`${starCount} starred. Show them`}
          title={`${starCount} starred`}
          foot={{ label: "All starred", onClick: () => router.push("/starred") }}
        >
          {starred.assignments.slice(0, 6).map((a) => (
            <PeekRow key={a.id} onClick={() => openAssignment(a.id)} icon={<span className="size-2 rounded-full" style={{ background: a.course?.color ?? "var(--foreground-subtle)" }} />} title={a.name} detail={a.course ? friendlyCourseName(a.course.courseCode, a.course.name) : "Assignment"} />
          ))}
          {starred.tasks.slice(0, Math.max(0, 6 - starred.assignments.length)).map((t) => (
            <PeekRow key={t.id} onClick={() => openTask(t.id)} icon={<span className="size-2 rounded-full bg-foreground-subtle" />} title={t.title} detail="Your task" />
          ))}
        </Peek>
      )}
      </AnimatePresence>
    </div>
  );
}

function Peek({ label, aria, title, foot, more, children }: { label: ReactNode; aria: string; title: string; foot: { label: string; onClick: () => void }; more?: { label: string; onClick: () => void }; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label={aria} className="needs-chip glass-control flex h-8 items-center gap-1.5 rounded-full pl-2.5 pr-3 text-[14px] text-foreground transition-[scale,background-color] hover:bg-overlay-hover active:scale-[0.97]">
          {label}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(360px,calc(100vw-1rem))] p-1.5">
        <p className="px-2.5 pb-1 pt-1.5 text-[13px] font-semibold text-foreground-muted">{title}</p>
        <div className="flex flex-col">{children}</div>
        <div className="mt-1 flex items-center gap-1 border-t border-[var(--lg-separator)] px-1 pt-1.5">
          <button type="button" onClick={foot.onClick} className="flex h-9 items-center gap-1 rounded-full px-2.5 text-[14px] font-semibold text-accent hover:bg-overlay-hover">
            {foot.label} <ChevronRight className="size-3.5" />
          </button>
          {more && (
            <button type="button" onClick={more.onClick} className="ml-auto flex h-9 items-center rounded-full px-2.5 text-[13px] text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
              {more.label}
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function PeekRow({ icon, title, detail, onClick }: { icon: ReactNode; title: string; detail: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-12 w-full items-center gap-3 rounded-[var(--r-md)] px-2.5 py-2 text-left hover:bg-overlay-hover">
      <span className="grid size-5 shrink-0 place-items-center">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[14px] leading-snug text-foreground">{title}</span>
        <span className="block truncate text-[12px] text-foreground-subtle">{detail}</span>
      </span>
    </button>
  );
}

/** Teacher posts, messages and comments (unread), then new grades, newest
 * first, as rows for the "from teachers" chip. */
export function useUpdates(feed: FeedItem[], grades: AssignmentDTO[]): Update[] {
  const router = useRouter();
  const pathname = usePathname();
  const fromFeed: Update[] = feed.map((item) => ({
    key: item.id,
    icon: item.kind === "comment" ? "comment" : item.kind === "message" ? "mail" : "announce",
    title: item.title,
    detail: [item.course?.name ? friendlyCourseName(null, item.course.name) : null, feedKindLabel(item.kind)].filter(Boolean).join(" · "),
    go: () => {
      markFeedItemOpened(item);
      router.push(feedItemHref(item, pathname));
    },
  }));
  const fromGrades: Update[] = grades.map((a) => ({
    key: `grade-${a.id}`,
    icon: "grade",
    title: `${a.name}: ${gradeLabel(a)}`,
    detail: [a.course ? friendlyCourseName(a.course.courseCode, a.course.name) : null, "Graded"].filter(Boolean).join(" · "),
    go: () => openAssignment(a.id),
  }));
  return [...fromFeed, ...fromGrades];
}
