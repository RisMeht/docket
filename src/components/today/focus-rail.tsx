"use client";

import { useRouter } from "next/navigation";
import type { DateTime } from "luxon";
import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, CheckCircle2, ChevronRight, Mail, Megaphone, MessageSquare, Star } from "@/components/icons";
import { CatchUpRow, type CatchUpItem } from "@/components/today/catch-up";
import { PeekRow, type Update } from "@/components/today/needs-you";
import { friendlyCourseName } from "@/lib/course-name";
import { openAssignment, openTask } from "@/lib/open-item";
import { SPRING } from "@/lib/motion";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";

/*
 * The Focus rail (2026-12-15, Rishaan's pick): on wide screens Today is the
 * list plus this pinned column. Missing first, then Starred, then what's new
 * from teachers, each with the first few items and one way on. Sections and
 * rows come and go with a short slide and fade (transform and opacity only),
 * and the rest glide into place. On narrow screens the same counts sit in a
 * compact card in the greeting instead (needs-you.tsx).
 */
const ROWS = 5;

export function FocusRail({
  missing,
  catchUpItems,
  now,
  onCatchUp,
  onOpenMissing,
  onDoneItem,
  onHideItem,
  updates,
  starred,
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
}) {
  const router = useRouter();
  const starCount = starred.assignments.length + starred.tasks.length;
  const clear = !missing && !starCount && !updates.length;
  const starRows = [
    ...starred.assignments.map((a) => ({ key: `a-${a.id}`, color: a.course?.color ?? null, title: a.name, detail: a.course ? friendlyCourseName(a.course.courseCode, a.course.name) : "Assignment", open: () => openAssignment(a.id) })),
    ...starred.tasks.map((t) => ({ key: `t-${t.id}`, color: null, title: t.title, detail: "Your task", open: () => openTask(t.id) })),
  ].slice(0, ROWS);

  return (
    <aside aria-label="Focus" className="focus-rail glass relative rounded-[var(--r-xl)] p-2">
      <AnimatePresence initial={false} mode="popLayout">
        {missing > 0 && (
          <Section
            key="missing"
            icon={<AlertCircle className="size-[16px] text-danger" weight="bold" />}
            title={<><span className="t-num text-danger">{missing}</span> missing</>}
            more={{ label: "See all", onClick: () => router.push("/today?tab=missing") }}
            foot={{ label: `Catch up on ${missing}`, onClick: onCatchUp }}
          >
            {catchUpItems.slice(0, ROWS).map((item) => (
              <Row key={`${item.kind}-${item.id}`}>
                <CatchUpRow item={item} now={now} onOpen={() => onOpenMissing(item)} onDone={() => onDoneItem(item)} onHide={() => onHideItem(item)} />
              </Row>
            ))}
          </Section>
        )}
        {starCount > 0 && (
          <Section
            key="starred"
            icon={<Star className="size-[16px] text-amber-500" weight="bold" />}
            title={<><span className="t-num">{starCount}</span> starred</>}
            more={{ label: "See all", onClick: () => router.push("/starred") }}
          >
            {starRows.map((r) => (
              <Row key={r.key}>
                <PeekRow onClick={r.open} icon={<span className="size-2 rounded-full" style={{ background: r.color ?? "var(--foreground-subtle)" }} />} title={r.title} detail={r.detail} />
              </Row>
            ))}
          </Section>
        )}
        {updates.length > 0 && (
          <Section
            key="teachers"
            icon={<Mail className="size-[16px] text-accent" weight="duotone" />}
            title={<><span className="t-num">{updates.length}</span> from teachers</>}
            more={{ label: "Inbox", onClick: () => router.push("/inbox") }}
          >
            {updates.slice(0, ROWS - 1).map((u) => (
              <Row key={u.key}>
                <PeekRow onClick={u.go} icon={u.icon === "grade" ? <CheckCircle2 className="size-4 text-success" weight="duotone" /> : u.icon === "comment" ? <MessageSquare className="size-4 text-accent" weight="duotone" /> : u.icon === "announce" ? <Megaphone className="size-4 text-accent" weight="duotone" /> : <Mail className="size-4 text-accent" weight="duotone" />} title={u.title} detail={u.detail} />
              </Row>
            ))}
          </Section>
        )}
        {clear && (
          <Section key="clear" icon={<CheckCircle2 className="size-[16px] text-success" weight="duotone" />} title="All caught up">
            <p className="px-2.5 pb-2 text-[13px] leading-snug text-foreground-muted">Nothing missing, starred or new from teachers. Missing work and new posts show up here first.</p>
          </Section>
        )}
      </AnimatePresence>
    </aside>
  );
}

/** A section of the rail: enters with a short rise and fade, leaves quicker,
 * and the sections below glide up (layout position, so no glass is scaled). */
function Section({ icon, title, more, foot, children }: { icon: ReactNode; title: ReactNode; more?: { label: string; onClick: () => void }; foot?: { label: string; onClick: () => void }; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      layout={reduce ? false : "position"}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: SPRING.default }}
      exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -4, transition: { duration: 0.14, ease: "easeOut" } }}
      transition={SPRING.default}
      className="focus-section [&+&]:mt-1 [&+&]:border-t [&+&]:border-[var(--lg-separator)] [&+&]:pt-1"
    >
      <div className="flex min-h-10 items-center gap-2 px-2.5 pt-1">
        {icon}
        <h2 className="flex-1 text-[15px] font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
        {more && (
          <button type="button" onClick={more.onClick} className="-mr-1 flex h-8 items-center gap-0.5 rounded-full px-2 text-[13px] text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
            {more.label} <ChevronRight className="size-3.5" />
          </button>
        )}
      </div>
      <div className="flex flex-col">
        <AnimatePresence initial={false}>{children}</AnimatePresence>
      </div>
      {foot && (
        <div className="px-1 pb-1 pt-0.5">
          <button type="button" onClick={foot.onClick} className="glass-control flex h-10 w-full items-center justify-center gap-1 rounded-full text-[14px] font-semibold text-foreground transition-[scale] active:scale-[0.98]">
            {foot.label} <ChevronRight className="size-3.5" />
          </button>
        </div>
      )}
    </motion.section>
  );
}

/** One item: fades and slides in a little; leaving, it fades while the rows
 * below glide up into its place. Transform and opacity only. */
function Row({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      layout={reduce ? false : "position"}
      initial={reduce ? false : { opacity: 0, x: 6 }}
      animate={{ opacity: 1, x: 0, transition: SPRING.snappy }}
      exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, x: -6, transition: { duration: 0.12, ease: "easeOut" } }}
      transition={SPRING.default}
    >
      {children}
    </motion.div>
  );
}
