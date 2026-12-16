"use client";

import { useScanDevice } from "@/lib/scan/device";
import { openScan, scannable } from "@/components/scan/scan-picker";
import { ScanIcon } from "@/components/scan/scan-icon";
import { SwipeRow } from "@/components/motion/swipe-row";
import { friendlyCourseName } from "@/lib/course-name";
import { afterPaint, useOptimisticValue } from "@/lib/quick-action";
import { preloadAssignmentDescription } from "@/lib/hooks";

import { memo, useEffect, useRef, useState } from "react";
import { collapseRow, useCollapseOnExit, useExpandOnEnter, useFlipOnMove } from "@/components/motion/presence";
import { Clock, Eye, EyeOff } from "@/components/icons";
import { formatMinutes } from "@/lib/plan";
import { AnimatedCheckToggle, AnimatedStarToggle } from "@/components/motion/animated-icons";
import { PriorityFlag } from "@/components/priority-flag";
import { needsCanvasSubmission } from "@/lib/status";
import { primarySubmissionType } from "@/lib/submission-types";
import { useDueLabel } from "@/components/today/due-style";
import { cn } from "@/lib/utils";
import { useRowBadge } from "@/components/assignment/row-badges";
import type { AssignmentDTO } from "@/lib/types";
import { openAssignment } from "@/lib/open-item";
import { SubmissionRequiredDialog } from "@/components/assignment/submission-required-dialog";
import { setAssignmentHidden } from "@/lib/hide-assignment";

interface AssignmentRowProps {
  assignment: AssignmentDTO;
  timezone: string;
  onToggleComplete: (id: string, next: boolean) => void;
  onToggleStar: (id: string, next: boolean) => unknown;
  onUpdated: (id: string, patch: Partial<AssignmentDTO>) => void;
  /** Drops secondary metadata (due date, points) that would otherwise crowd
   * out the name in a narrow container — viewport breakpoints alone can't
   * catch this since the container can be narrow on a wide screen (e.g. the
   * Calendar day sidebar). */
  compact?: boolean;
  /** The row disappears from this list once toggled (e.g. To-do lists):
   * it collapses itself first, then saves — so the list update has nothing
   * left to animate and can't jump. */
  leavesOnToggle?: boolean;
  /** Duplicate previews (Today side rail, for example) share an assignment id
   * with its primary row and must not FLIP across the whole page. */
  glideOnMove?: boolean;
  /** Parent owns transform/opacity layout motion (Today dashboard). */
  animateLayout?: boolean;
  /** On a class page: the class name would repeat on every row, so leave it out. */
  hideCourse?: boolean;
}

export const AssignmentRow = memo(function AssignmentRow({ assignment, timezone, onToggleComplete, onToggleStar, onUpdated, compact, leavesOnToggle, glideOnMove = true, animateLayout = false, hideCourse = false }: AssignmentRowProps) {
  const badge = useRowBadge(assignment.id);
  const [leaving, setLeaving] = useState<boolean | null>(null);
  const committed = useRef(false);
  const rowRef = useRef<HTMLDivElement>(null);
  // The star flips on the frame you tap; the shared list catches up after paint.
  const [starred, setStarredNow, resetStar] = useOptimisticValue(assignment.starred);
  const toggleStarNow = () => {
    const next = !starred;
    setStarredNow(next);
    afterPaint(() => void Promise.resolve(onToggleStar(assignment.id, next)).then((ok) => { if (ok === false) resetStar(); }));
  };
  // Removed by the list (another view, a filter): close up smoothly.
  useCollapseOnExit(rowRef, true, !animateLayout);
  // Added to a list that's already showing (starred, un-done…): slide in.
  useExpandOnEnter(rowRef, { fade: true, skip: animateLayout });
  // Re-sorted after a sync, or moved to another day: glide there.
  useFlipOnMove(rowRef, !animateLayout && glideOnMove ? assignment.id : undefined);
  // Toggled in a list it no longer belongs in: close all the way up —
  // gap and all — and only then save, so the list has nothing left to jump.
  useEffect(() => {
    const el = rowRef.current;
    if (leaving === null || !el || committed.current) return;
    const next = leaving;
    void collapseRow(el).then(() => {
      if (committed.current) return;
      committed.current = true;
      onToggleComplete(assignment.id, next);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  // The "needs a submission" window mounts the first time it's needed and
  // then stays (so it can animate shut). A closed Radix dialog in every row
  // was hundreds of idle components on long lists.
  const [confirmMounted, setConfirmMounted] = useState(false);
  if (confirmOpen && !confirmMounted) setConfirmMounted(true);
  const sweepTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Finishing plays out in the row first (tick + strike-through), and only
  // then commits — committing removes the row from most lists, which used
  // to cut the animation off mid-way.
  // null = show the real state; otherwise the state we're animating to.
  const [pending, setPending] = useState<boolean | null>(null);
  const isDone = pending ?? assignment.status === "completed";
  // Hold the new look until the real data agrees (no one-frame flicker
  // back), with a fail-safe in case the save never lands.
  if (pending !== null && (assignment.status === "completed") === pending) setPending(null);
  useEffect(() => {
    if (pending === null) return;
    const t = setTimeout(() => setPending(null), 4000);
    return () => clearTimeout(t);
  }, [pending]);
  useEffect(() => () => {
    if (sweepTimer.current) clearTimeout(sweepTimer.current);
  }, []);

  function animateThenCommit(next: boolean) {
    setPending(next);
    if (sweepTimer.current) clearTimeout(sweepTimer.current);
    // Leaving rows: start gliding away almost immediately, overlapping the
    // check + sweep, so it's one continuous motion with no pause.
    sweepTimer.current = setTimeout(
      () => {
        if (leavesOnToggle) setLeaving(next);
        else afterPaint(() => onToggleComplete(assignment.id, next));
      },
      leavesOnToggle ? (next ? 200 : 60) : 0
    );
  }
  const playSweepAndComplete = () => animateThenCommit(true);

  function handleToggle(e: React.MouseEvent) {
    e.stopPropagation();
    const next = !isDone;
    if (pending !== null) return;
    if (!next) {
      animateThenCommit(false);
      return;
    }
    if (needsCanvasSubmission({ ...assignment, dueAt: assignment.dueAt ? new Date(assignment.dueAt) : null })) {
      setConfirmOpen(true);
      return;
    }
    playSweepAndComplete();
  }


  const dueLabel = useDueLabel();
  // File-upload work due in the next 3 days gets a scan button.
  const scanHere = useScanDevice();
  const canScan = scanHere && !isDone && scannable([assignment], Date.now(), 3).length > 0;
  // How it gets turned in (upload, quiz, on paper, nothing…) at a glance.
  const kind = primarySubmissionType(assignment.submissionTypes);

  return (
    <>
      <SwipeRow onRight={() => handleToggle({ stopPropagation() {} } as React.MouseEvent)} onLeft={toggleStarNow} done={isDone} starred={starred}>
      <div
        ref={rowRef}
        data-row
        className={cn(
          "group relative flex items-center gap-3 overflow-hidden rounded-[var(--radius-md)] border border-transparent py-3 pl-3.5 pr-3",
          "hover-surface cursor-pointer",
          assignment.hidden && "[&_.row-title]:text-foreground-muted"
        )}
        onClick={() => openAssignment(assignment.id)}
        onPointerEnter={() => preloadAssignmentDescription(assignment.id)}
        onPointerDown={() => preloadAssignmentDescription(assignment.id)}
      >
        

        <AnimatedCheckToggle done={isDone} onClick={handleToggle} className="relative z-10" />

        <div className="relative z-10 min-w-0 flex-1">
          <p className={cn("row-title truncate text-[15px] font-medium text-foreground transition-colors duration-300", isDone && "text-foreground-subtle")}>
            <span className={cn("strike-draw", isDone && "is-struck")}>{assignment.name}</span>
          </p>
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 overflow-hidden text-[13px] text-foreground-muted">
            {badge && <span className="shrink-0 rounded-full bg-accent/12 px-1.5 py-px text-[12px] font-semibold text-accent">{badge}</span>}
            {!hideCourse && (
              <>
                <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full" style={{ background: isDone ? "var(--foreground-subtle)" : assignment.course.color }} />
                <span className="truncate" title={assignment.course.name}>{friendlyCourseName(assignment.course.courseCode, assignment.course.name)}</span>
              </>
            )}
            {!compact && assignment.dueAt && (
              <>
                {!hideCourse && <span aria-hidden="true" className="text-foreground-subtle">·</span>}
                <span
                  className={cn(
                    "shrink-0",
                    (assignment.status === "due_today" || assignment.status === "overdue" || assignment.status === "missing") && !isDone && "font-semibold text-danger"
                  )}
                >
                  {dueLabel(assignment.dueAt, timezone)}
                </span>
              </>
            )}
            {assignment.estimateMinutes ? (
              <>
                <span aria-hidden="true" className="text-foreground-subtle">·</span>
                <span title="Time it'll take" className="flex shrink-0 items-center gap-1 text-foreground-subtle">
                  <Clock className="size-3.5" />
                  {formatMinutes(assignment.estimateMinutes)}
                </span>
              </>
            ) : null}
            {kind && (
              <>
                <span aria-hidden="true" className="text-foreground-subtle">·</span>
                <span title={kind.label} className="flex min-w-0 shrink items-center gap-1 text-foreground-subtle">
                  <kind.icon className="size-3.5 shrink-0" />
                  {!compact && <span className="hidden truncate sm:inline">{kind.label}</span>}
                </span>
              </>
            )}
          </p>
        </div>

        {/* No status badge: due-today times are already red, and missing work
            has its own tab and group, so a badge only repeated them. */}

        {/* Priority is set in the assignment view; the row just shows it. */}
        {assignment.priority && <PriorityFlag
          priority={assignment.priority}
          onChange={(next) => onUpdated(assignment.id, { priority: next })}
          className="relative z-10"
        />}

        {/* Hide (on hover) or, for a hidden one, a visible Unhide. */}
        {assignment.hidden ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setAssignmentHidden(assignment.id, assignment.name, false, onUpdated);
            }}
            title="Hidden from Today. Click to show it there again"
            className="relative z-10 flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-overlay-hover px-2.5 text-[12px] font-semibold text-foreground transition-colors hover:bg-overlay-hover-strong"
          >
            <Eye className="size-3.5" /> Unhide
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setAssignmentHidden(assignment.id, assignment.name, true, onUpdated);
            }}
            title="Hide from Today"
            aria-label="Hide from Today"
            className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full text-foreground-subtle transition-[color,background-color,opacity] hover:bg-overlay-hover hover:text-foreground focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:none)]:hidden"
          >
            <EyeOff className="size-3.5" />
          </button>
        )}

        {canScan && (
          <button type="button" onClick={(e) => { e.stopPropagation(); openScan(assignment.id); }} title="Scan homework" aria-label={`Scan homework for ${assignment.name}`} className="hit-44 relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-accent max-sm:hidden">
            <ScanIcon className="size-[18px]" />
          </button>
        )}

        <AnimatedStarToggle
          starred={starred}
          onClick={(e) => {
            e.stopPropagation();
            toggleStarNow();
          }}
          // Phones: the title gets the room. Swipe left stars it, and the
          // scan button lives in the assignment view and the + menu.
          className={cn("relative z-10", !starred && "max-sm:hidden [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100")}
        />
      </div>
      </SwipeRow>

      {confirmMounted && (
        <SubmissionRequiredDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          htmlUrl={assignment.htmlUrl}
          onMarkDoneAnyway={playSweepAndComplete}
          onOpenAssignment={() => openAssignment(assignment.id)}
        />
      )}
    </>
  );
});
