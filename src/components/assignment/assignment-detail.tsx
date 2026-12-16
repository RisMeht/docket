"use client";
import { afterDialogExitMs, CALM_EASE, MOTION } from "@/lib/motion";
import { afterPaint, useOptimisticValue } from "@/lib/quick-action";

import { setAssignmentHidden } from "@/lib/hide-assignment";
import { useEffect, useRef, useState } from "react";
import { mutate as globalMutate } from "swr";
import { X, ExternalLink, Eye, EyeOff, Star, BookOpen, CloudCheck, Flag, NotebookPen, Clock, CalendarClock, AlignLeft, Layers, Users } from "@/components/icons";
import { sharedPost, useSharedList } from "@/components/shared/use-shared";
import { useRouter } from "next/navigation";
import { AskMark } from "@/components/ui/ask-mark";
import { CompleteButton, DialogClose, IconButton, SectionLabel, SmoothHeight } from "@/components/detail/parts";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge, PRIORITY_META } from "@/components/status-badge";
import { CanvasHtml } from "@/components/canvas-html";
import { acceptsCanvasSubmission, canvasSubmissionWindow, hasCanvasSubmission, needsCanvasSubmission } from "@/lib/status";
import { acceptsSentence, primarySubmissionType } from "@/lib/submission-types";
import { cn } from "@/lib/utils";
import type { AssignmentDTO } from "@/lib/types";
import { SubmissionRequiredDialog } from "@/components/assignment/submission-required-dialog";
import { SubmitPanel, docketSubmitTypes } from "@/components/assignment/submit-panel";
import { LiveThread } from "@/components/discuss/live-thread";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { SubmissionHistory, AssignmentComments } from "@/components/assignment/submission-history";
import { SubmissionPreview } from "@/components/assignment/submission-preview";
import { resolveAssignmentDescription } from "@/lib/assignment-instructions";
import { useAssignmentDescription } from "@/lib/hooks";
import { playEquippedFx } from "@/lib/rewards/fx";
import { RubricFeedback } from "@/components/assignment/rubric-feedback";
import { AssignmentFacts, useLiveAssignment } from "@/components/assignment/assignment-facts";
import { PeerReviews } from "@/components/assignment/peer-reviews";
import { QuizCard } from "@/components/quiz/quiz-card";
import { PlanControls } from "@/components/assignment/plan-controls";
import { openFocusRoom } from "@/components/focus/focus-room";
import { Journey } from "@/components/detail/journey";
import { RichNotes } from "@/components/detail/rich-notes";
import { planDayLabel } from "@/lib/plan";
import { materialLine, type MaterialReport } from "@/lib/material/summary-line";
import { askDocket } from "@/lib/ui-bus";

interface Props {
  assignment: AssignmentDTO;
  timezone: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleComplete: (id: string, next: boolean) => void;
  onToggleStar: (id: string, next: boolean) => unknown;
  onUpdated: (id: string, patch: Partial<AssignmentDTO>) => void;
}

const PRIORITIES: { key: "low" | "medium" | "high" | null; label: string }[] = [
  { key: null, label: "None" },
  { key: "low", label: "Low" },
  { key: "medium", label: "Medium" },
  { key: "high", label: "High" },
];

export function AssignmentDetail({
  assignment,
  timezone,
  open,
  onOpenChange,
  onToggleComplete,
  onToggleStar,
  onUpdated,
}: Props) {
  const [notes, setNotes] = useState(assignment.personalNotes ?? "");
  const [lastSaved, setLastSaved] = useState(assignment.personalNotes ?? "");
  // Instructions, your notes, and the conversation, one at a time.
  const [pane, setPane] = useState<"instructions" | "notes" | "activity">("instructions");
  // Reading room (3.21.0): the bar turns compact once the title scrolls
  // under it; Focus reading hides the header and the side panel.
  const [focusRead, setFocusRead] = useState(false);
  const [compact, setCompact] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // A callback ref: the window's content mounts after this component, so
  // the observers start once the bar is really there.
  const [barEl, setBarEl] = useState<HTMLDivElement | null>(null);
  // A different assignment starts out of focus reading.
  const [focusFor, setFocusFor] = useState(assignment.id);
  if (focusFor !== assignment.id) {
    setFocusFor(assignment.id);
    setFocusRead(false);
  }
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [summarySources, setSummarySources] = useState<MaterialReport | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [makingCards, setMakingCards] = useState(false);
  const router = useRouter();
  const shared = useSharedList();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [completing, setCompleting] = useState(false);
  const completeTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => completeTimers.current.forEach(clearTimeout), []);
  // Reopening starts fresh (reset while rendering, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setCompleting(false);
  }

  // Plays the done state inside the dialog, closes it, and only then runs
  // `commit` (the list update). The dialog is rendered by the list row, so
  // committing first would unmount it mid-animation.
  function runCompletion(commit: () => void, hold = 620, celebrate = true) {
    if (completing) return;
    setCompleting(true);
    if (celebrate) playEquippedFx(document.querySelector("[role=dialog] [data-complete-btn]"));
    completeTimers.current.push(
      setTimeout(() => onOpenChange(false), hold),
      setTimeout(commit, hold + afterDialogExitMs())
    );
  }
  // The dialog body only ever renders in the browser, so reading the saved
  // size up front can't cause a hydration mismatch.
  const [textSize, setTextSize] = useState(() => {
    try {
      const saved = Number(localStorage.getItem("docket-desc-size"));
      if (saved >= 13 && saved <= 20) return saved;
    } catch {}
    return 15;
  });
  function cycleSize() {
    const next = textSize < 16 ? 17 : textSize < 19 ? 19 : 15;
    setTextSize(next);
    try {
      localStorage.setItem("docket-desc-size", String(next));
    } catch {}
  }
  // Fetched the first time the window opens, then kept (so closing doesn't
  // blank it mid-animation, and reopening is instant).
  const [everOpened, setEverOpened] = useState(open);
  if (open && !everOpened) setEverOpened(true);
  const savedInstructions = useAssignmentDescription(everOpened ? assignment.id : null);
  const { live, latePolicy, loading: liveLoading, error: liveError, retry: retryLive } = useLiveAssignment(assignment, everOpened);
  const description = resolveAssignmentDescription(savedInstructions.description, live);
  const descLoading = savedInstructions.isLoading || liveLoading;
  const instructionError = savedInstructions.error || liveError;
  const [retryingInstructions, setRetryingInstructions] = useState(false);
  const retryInstructions = async () => {
    setRetryingInstructions(true);
    await Promise.allSettled([savedInstructions.retry(), retryLive()]);
    setRetryingInstructions(false);
  };
  const descText = (description ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  const readMins = Math.max(1, Math.round(descText.split(" ").filter(Boolean).length / 220));
  const isDone = assignment.status === "completed";
  const currentSubmission = {
    submissionStatus: live?.submission?.workflow_state ?? assignment.submissionStatus,
    submittedAt: live?.submission?.submitted_at !== undefined ? live.submission.submitted_at : assignment.submittedAt,
  };
  const needsSubmission = needsCanvasSubmission({
    dueAt: assignment.dueAt ? new Date(assignment.dueAt) : null,
    submissionTypes: assignment.submissionTypes,
    ...currentSubmission,
    excused: assignment.excused,
    missingFlag: assignment.missingFlag,
    completedOverride: assignment.completedOverride,
  });
  const submissionType = primarySubmissionType(assignment.submissionTypes);
  const due = assignment.dueAt ? DateTime.fromISO(assignment.dueAt).setZone(timezone) : null;
  const overdueish = assignment.status === "missing" || assignment.status === "overdue";
  const dueRelative = due && !isDone ? `${due < DateTime.now() ? "Was due" : "Due"} ${due.toRelative({ style: "long" })}` : null;
  const acceptsSubmission = acceptsCanvasSubmission(assignment.submissionTypes);
  const alreadySubmitted = hasCanvasSubmission(currentSubmission);
  const docketTypes = docketSubmitTypes(assignment.submissionTypes);
  const submittedAt = currentSubmission.submittedAt ? DateTime.fromISO(currentSubmission.submittedAt).setZone(timezone) : null;
  const submittedLate = Boolean(submittedAt && due && submittedAt > due);
  const submissionWindow = canvasSubmissionWindow({ lockAt: live?.lock_at !== undefined ? live.lock_at : assignment.lockAt, unlockAt: live?.unlock_at !== undefined ? live.unlock_at : assignment.unlockAt });
  const locked = submissionWindow !== "open" || !!live?.locked_for_user;
  const [resubmitting, setResubmitting] = useState(false);
  const isQuiz = assignment.submissionTypes.includes("online_quiz") || !!live?.quiz_id || !!live?.is_quiz_lti_assignment;
  const canTurnIn = !assignment.excused && !locked && docketTypes.length > 0 && (!alreadySubmitted || resubmitting);
  // The status pill in the compact bar.
  const pill = isDone
    ? { label: "Done", tone: "bg-success/15 text-success" }
    : alreadySubmitted
      ? { label: "Turned in", tone: "bg-success/15 text-success" }
      : assignment.status === "missing"
        ? { label: "Missing", tone: "bg-danger/15 text-danger" }
        : assignment.status === "overdue"
          ? { label: "Late", tone: "bg-danger/15 text-danger" }
          : due
            ? { label: `Due ${due.toRelative({ style: "short" }) ?? ""}`.trim(), tone: "bg-overlay-hover-strong text-foreground-muted" }
            : { label: "No due date", tone: "bg-overlay-hover-strong text-foreground-muted" };

  // Compact once the title has scrolled under the bar. An observer, not a
  // scroll handler: nothing runs while the reading scrolls.
  useEffect(() => {
    const bar = barEl;
    const scroller = bar?.parentElement;
    const title = scroller?.querySelector("[data-detail-title]");
    const top = scroller?.querySelector("[data-detail-top]");
    if (!bar || !scroller || !title || !top) return;
    const h = bar.offsetHeight || 56;
    const under = (e: IntersectionObserverEntry) => !e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0) + h;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.target === title) setCompact(under(e));
          else setScrolled(under(e));
        }
      },
      { root: scroller, rootMargin: `-${h}px 0px 0px 0px`, threshold: 0 }
    );
    io.observe(title);
    io.observe(top);
    return () => io.disconnect();
  }, [barEl]);

  // Reset per assignment only — not on every personalNotes change, so a
  // background refresh can't overwrite what's being typed.
  const [notesFor, setNotesFor] = useState(assignment.id);
  if (notesFor !== assignment.id) {
    setNotesFor(assignment.id);
    setNotes(assignment.personalNotes ?? "");
    setLastSaved(assignment.personalNotes ?? "");
    setPane("instructions");
    setAiSummary(null);
    setSummarySources(null);
    setResubmitting(false);
  }

  // Notes save themselves: shortly after typing stops, and immediately
  // when the assignment is closed.
  const savedNotes = useRef(assignment.personalNotes ?? "");
  const pendingNotes = useRef(notes);
  useEffect(() => {
    pendingNotes.current = notes;
    if (notes === savedNotes.current) return;
    const t = setTimeout(() => void persistNotes(assignment.id, notes), 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes, assignment.id]);
  useEffect(() => {
    if (open) return;
    if (pendingNotes.current !== savedNotes.current) void persistNotes(assignment.id, pendingNotes.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // A direct link can switch assignments without closing the dialog. Flush
  // the old note to its own assignment before that keyed instance unmounts.
  useEffect(() => () => {
    if (pendingNotes.current !== savedNotes.current) void persistNotes(assignment.id, pendingNotes.current);
    // The assignment boundary owns this cleanup; values come from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignment.id]);

  // The periodic background sync (topbar.tsx) can be up to ~30s stale — long
  // enough to notice right after submitting on Canvas and immediately
  // checking back here. Opening the dialog on an assignment that still
  // *looks* unsubmitted is exactly the moment to double-check for real,
  // rather than trusting whatever was last synced.
  const checkedFreshnessRef = useRef<string | null>(null);
  useEffect(() => {
    if (!open) {
      checkedFreshnessRef.current = null;
      return;
    }
    if (!acceptsSubmission || alreadySubmitted || assignment.excused || checkedFreshnessRef.current === assignment.id) return;
    checkedFreshnessRef.current = assignment.id;
    fetch("/api/canvas/sync-light", { method: "POST" })
      .then((res) => (res.ok ? globalMutate("/api/assignments") : undefined))
      .catch(() => {});
  }, [open, acceptsSubmission, alreadySubmitted, assignment.excused, assignment.id]);

  async function summarize() {
    setSummarizing(true);
    try {
      const res = await fetch("/api/ai/summarize-description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId: assignment.id, description: description ?? undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; summary?: string; sources?: MaterialReport };
      if (!res.ok || !data.summary) throw new Error(data.error ?? "Couldn't summarize this");
      setAiSummary(data.summary);
      setSummarySources(data.sources ?? null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't summarize this");
    } finally {
      setSummarizing(false);
    }
  }

  /** One tap: AI writes notecards from the instructions and notes, saves
   * them as a Flashcards deck, and opens it. A second tap opens the same deck. */
  async function makeNotecards() {
    if (makingCards) return;
    setMakingCards(true);
    try {
      const res = await fetch("/api/flashcards/from-assignment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId: assignment.id, description: description ?? undefined, notes: notes || undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; deckId?: string; cards?: number; existing?: boolean; trimmed?: boolean; sources?: MaterialReport };
      if (!res.ok || !data.deckId) throw new Error(data.error ?? "Couldn't make notecards. Try again in a moment.");
      await globalMutate("/api/flashcards");
      // Which files and links the cards came from, in one quiet line.
      const line = materialLine(data.sources);
      if (!data.existing) toast.success(`${data.cards} notecards ready${data.trimmed ? ", from the most important parts" : ""}`, line ? { description: line } : undefined);
      onOpenChange(false);
      router.push(`/flashcards?deck=${encodeURIComponent(data.deckId)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't make notecards. Try again in a moment.");
    } finally {
      setMakingCards(false);
    }
  }

  // The star flips on the tap's frame; the list catches up after paint.
  const [starredNow, setStarredNow, resetStar] = useOptimisticValue(assignment.starred);

  async function persistNotes(id: string, value: string) {
    if (value === savedNotes.current) return;
    savedNotes.current = value;
    setLastSaved(value);
    // onUpdated saves it (optimistic, keepalive): one request, not two.
    onUpdated(id, { personalNotes: value });
  }

  async function setPriority(priority: "low" | "medium" | "high" | null) {
    onUpdated(assignment.id, { priority });
  }

  const color = assignment.course.color;

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        detents
        className={cn(
          "assignment-detail-window flex max-h-[90dvh] w-full max-w-2xl flex-col gap-0 overflow-y-auto overscroll-contain p-0 lg:h-[86dvh] lg:max-w-[1120px]",
          completing && "done-closing"
        )}
        data-focus-read={focusRead ? "" : undefined}
        showClose={false}
      >
        {/* Header: class, title, the one primary action. Everything else
            (dates, points, priority) lives in the details panel. */}
        {/* The bar: class, star, hide, share, Canvas, close. It stays at the
            top while you read; once the title scrolls under it, the class
            chip gives way to the title and a status pill (opacity and
            transform only, see .detail-bar in globals.css). */}
        <div ref={setBarEl} className="detail-bar sticky top-0 z-20 shrink-0" data-compact={compact || focusRead ? "" : undefined} data-scrolled={scrolled || focusRead ? "" : undefined}>
          <div className={cn("done-bar absolute inset-x-0 top-0 z-10 h-1 bg-[#22c55e]", completing && "is-on")} />
          <div className="relative flex h-14 items-center justify-between gap-3 px-6 sm:px-8">
            <div className="relative h-9 min-w-0 flex-1">
            <span
              className="detail-bar-chip absolute left-0 top-1/2 flex max-w-full min-w-0 -translate-y-1/2 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[13px] font-semibold"
              style={{ background: `color-mix(in srgb, ${color} 13%, transparent)`, color: `color-mix(in srgb, ${color} 72%, var(--foreground))` }}
            >
              {(() => {
                // A short code chip only when it adds something: "English 11"
                // used to render as "Englis English 11".
                const code = (assignment.course.courseCode ?? "").replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/)[0]?.slice(0, 6) ?? "";
                const redundant = !code || assignment.course.name.toLowerCase().startsWith(code.toLowerCase());
                return redundant
                  ? <span className="ml-1.5 size-2.5 shrink-0 rounded-full" style={{ background: color }} />
                  : <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold text-white" style={{ background: color }}>{code}</span>;
              })()}
              <span className="truncate">{assignment.course.name}</span>
            </span>
            <span className="detail-bar-title absolute inset-0 flex min-w-0 items-center gap-2" aria-hidden={!(compact || focusRead)}>
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />
              <span className="truncate text-[15px] font-semibold text-foreground">{assignment.name}</span>
              <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[12px] font-semibold", pill.tone)}>{pill.label}</span>
            </span>
            </div>
            <div className="-mr-1.5 flex shrink-0 items-center gap-0.5">
              <IconButton label={focusRead ? "Leave focus reading" : "Focus reading"} onClick={() => setFocusRead((v) => !v)} className={focusRead ? "text-accent" : undefined}>
                <BookOpen className="size-[17px]" />
              </IconButton>
              <IconButton
                label={starredNow ? "Unstar" : "Star"}
                onClick={() => {
                  const next = !starredNow;
                  setStarredNow(next);
                  afterPaint(() => void Promise.resolve(onToggleStar(assignment.id, next)).then((ok) => { if (ok === false) resetStar(); }));
                }}
                className={starredNow ? "text-warning" : undefined}
              >
                <Star className={cn("size-[17px] transition-transform duration-300", starredNow && "scale-110 fill-warning")} />
              </IconButton>
              <span className="detail-bar-extra flex items-center gap-0.5">
              <IconButton
                label={assignment.hidden ? "Show on Today again" : "Hide from Today"}
                onClick={() => {
                  setAssignmentHidden(assignment.id, assignment.name, !assignment.hidden, onUpdated);
                }}
              >
                {assignment.hidden ? <Eye className="size-[17px]" /> : <EyeOff className="size-[17px]" />}
              </IconButton>
              {shared.data && (
                <IconButton
                  label="Share as a group project"
                  onClick={async () => {
                    const existing = shared.data?.projects.find((p) => p.title === assignment.name && p.myRole === "owner" && !p.doneAt);
                    try {
                      const id = existing?.id ?? (await sharedPost<{ id: string }>("/api/shared", { action: "create", kind: "project", assignmentId: assignment.id })).id;
                      router.push(`/projects?p=${id}`);
                    } catch (e) { toast.error((e as Error).message); }
                  }}
                >
                  <Users className="size-[17px]" />
                </IconButton>
              )}
              {/* Its slot is kept while the list loads, so the title doesn't shift. */}
              {!shared.data && shared.isLoading && <span aria-hidden className="size-9 shrink-0" />}
              {assignment.htmlUrl && (
                <IconButton label="Open in Canvas" href={assignment.htmlUrl}>
                  <ExternalLink className="size-[17px]" />
                </IconButton>
              )}
              </span>
              <DialogClose />
            </div>
          </div>
        </div>
        {/* Marks the top of the content: once it's under the bar, the bar gets its glass. */}
        <div data-detail-top="" aria-hidden className="pointer-events-none h-px shrink-0 -mb-px" />
        <header className="detail-hero relative shrink-0 overflow-hidden border-b border-border px-6 pb-5 pt-0 sm:px-8">
          <DialogTitle data-detail-title="" className="detail-title relative mt-1.5 max-w-[40ch] text-balance text-[24px] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[32px]">
            {assignment.name}
          </DialogTitle>

          {/* One plain line of facts instead of a row of chips; the due
              date also sits in the panel beside the instructions. */}
          <div className="relative mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-[14px] text-foreground-muted">
            {dueRelative && <span className={cn(overdueish && "font-semibold text-danger")}>{dueRelative}</span>}
            {assignment.pointsPossible != null && (
              <>
                {dueRelative && <span aria-hidden className="text-foreground-subtle">·</span>}
                <span className="tabular-nums">{assignment.score != null ? `${assignment.score} of ${assignment.pointsPossible} points` : `${assignment.pointsPossible} points`}</span>
              </>
            )}
            {submissionType && (
              <>
                <span aria-hidden className="text-foreground-subtle">·</span>
                <span>{submissionType.label}</span>
              </>
            )}
            {(assignment.status === "missing" || assignment.status === "excused") && (
              <>
                <span aria-hidden className="text-foreground-subtle">·</span>
                <StatusBadge status={assignment.status} />
              </>
            )}
          </p>
          <div className="flex shrink-0 items-center gap-3">
            <CompleteButton
              quiet={canTurnIn && !alreadySubmitted && !isDone}
              done={isDone}
              completing={completing}
              onClick={() => {
                if (completing) return;
                if (isDone) {
                  // Close first, save after the window has faded (the row may
                  // leave the list, e.g. the Done tab).
                  onOpenChange(false);
                  completeTimers.current.push(setTimeout(() => onToggleComplete(assignment.id, false), afterDialogExitMs()));
                } else if (needsSubmission) {
                  setConfirmOpen(true);
                } else {
                  runCompletion(() => onToggleComplete(assignment.id, true));
                }
              }}
            />
          </div>
          </div>
          <Journey
            color={color}
            steps={[
              { label: "Planned", done: !!assignment.plannedFor || isDone || alreadySubmitted, hint: assignment.plannedFor ? planDayLabel(assignment.plannedFor, timezone) : undefined },
              { label: "Working on it", short: "Working", done: !!notes.trim() || isDone || alreadySubmitted },
              { label: acceptsSubmission ? "Turned in" : "Done", done: alreadySubmitted || isDone, hint: submittedAt ? submittedAt.toRelative() ?? undefined : undefined },
              { label: "Graded", done: assignment.score != null, hint: assignment.score != null && assignment.pointsPossible ? `${assignment.score}/${assignment.pointsPossible}` : undefined },
            ]}
          />
        </header>

        {/* Body: reading on the left; details and turning it in on the right
            (stacked below on phones, where the whole sheet scrolls). */}
        <div className="detail-body flex flex-col lg:grid lg:flex-1 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="detail-read min-w-0 overflow-x-hidden px-6 pb-6 pt-4 sm:px-8">
            {/* One thing at a time: what to do, your notes, the conversation. */}
            <div className="mb-4 pt-1">
              <SlidingSegment
                size="sm"
                fill
                className="sm:inline-flex sm:w-auto"
                // Equal thirds fit a phone, where the labels are short. On
                // wider screens the control hugs its labels, so each option
                // must size to its own text: equal shares of a hugging track
                // squeezed "Comments and history" past its pill.
                itemClassName="whitespace-nowrap sm:flex-none"
                value={pane}
                onChange={setPane}
                options={[
                  { value: "instructions", label: "Instructions" },
                  { value: "notes", label: <span className="flex items-center gap-1.5">Notes{notes.trim() && <span className="size-1.5 rounded-full bg-accent" />}</span> },
                  { value: "activity", label: <><span className="sm:hidden">Comments</span><span className="max-sm:hidden">Comments and history</span></> },
                ]}
              />
            </div>
            {pane === "instructions" && (
            <section className="desc-in">
              <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2">
                <SectionLabel>
                  Instructions
                  {description && <span className="ml-2 font-normal normal-case tracking-normal text-foreground-subtle">· {readMins} min read</span>}
                </SectionLabel>
                {(description || notes.trim()) && (
                  <div className="flex flex-wrap items-center gap-1">
                    {description && <>
                    {/* One tap cycles the reading size: regular → large → larger. */}
                    <button
                      type="button"
                      aria-label="Text size"
                      title="Text size"
                      onClick={cycleSize}
                      className="flex h-8 items-center gap-px rounded-full px-2.5 font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground"
                    >
                      <span className="text-[11px]">A</span>
                      <span className="text-[15px]">A</span>
                    </button>
                    <button
                      type="button"
                      onClick={summarize}
                      disabled={summarizing}
                      className="flex h-8 items-center gap-1.5 rounded-full bg-accent-soft px-3 text-[13px] font-semibold text-accent transition-[filter] hover:brightness-95 disabled:opacity-60"
                    >
                      <AlignLeft className="size-3.5" />
                      {aiSummary ? "Summarize again" : "Summarize"}
                    </button>
                    </>}
                    <button
                      type="button"
                      onClick={makeNotecards}
                      disabled={makingCards}
                      aria-busy={makingCards}
                      className="flex h-8 items-center gap-1.5 rounded-full bg-accent-soft px-3 text-[13px] font-semibold text-accent transition-[filter] hover:brightness-95 disabled:opacity-60"
                    >
                      <Layers className={cn("size-3.5", makingCards && "animate-pulse")} />
                      {makingCards ? "Making cards…" : "Make notecards"}
                    </button>
                  </div>
                )}
              </div>

              <AiSummary loading={summarizing} text={aiSummary} sources={summarySources} onDismiss={() => { setAiSummary(null); setSummarySources(null); }} />

              {description ? (
                <CanvasHtml
                  className="desc-in canvas-content max-w-[68ch] leading-[1.75] text-foreground"
                  style={{ fontSize: textSize }}
                  html={description}
                />
              ) : descLoading ? (
                // On phones the side panel sits under the reading: the loading
                // lines hold a typical description's room so it isn't pushed
                // down (a layout shift) when the instructions arrive.
                <div className="flex flex-col gap-2.5 py-1 max-lg:min-h-[60dvh]">
                  <span className="ai-shimmer h-3.5 w-[92%] rounded-full" />
                  <span className="ai-shimmer h-3.5 w-[84%] rounded-full" />
                  <span className="ai-shimmer h-3.5 w-[60%] rounded-full" />
                </div>
              ) : (
                <div className="rounded-[var(--radius-md)] bg-overlay-hover px-4 py-5 text-[14px] text-foreground-muted" role="status">
                  <p>{instructionError ? "We couldn’t load the instructions. Your work and notes are still here." : "No instructions came through from Canvas for this assignment."}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <button type="button" onClick={() => void retryInstructions()} disabled={retryingInstructions} className="glass-control min-h-11 rounded-full px-4 font-semibold text-foreground">{retryingInstructions ? "Checking…" : instructionError ? "Try again" : "Check again"}</button>
                    {assignment.htmlUrl && <a href={assignment.htmlUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium text-accent hover:underline">View in Canvas</a>}
                  </div>
                </div>
              )}
            </section>

            )}
            {pane === "notes" && (
              <section className="desc-in">
                <p className="mb-3 text-[13px] text-foreground-muted">Only you can see these. Start a line with [ ] to make a checklist.</p>
                <RichNotes
                  title={assignment.name}
                  value={notes}
                  onChange={(v) => { pendingNotes.current = v; setNotes(v); }}
                  onBlur={() => void persistNotes(assignment.id, notes)}
                  saved={notes === lastSaved}
                  placeholder={"What the teacher said, ideas, links…\n[ ] Read the rubric\n[ ] Outline"}
                />
              </section>
            )}
            {pane === "activity" && (
              <section className="desc-in flex flex-col gap-6">
                <AssignmentComments assignmentId={assignment.id} timezone={timezone} className="mt-0" />
                {alreadySubmitted && <SubmissionHistory assignmentId={assignment.id} timezone={timezone} />}
              </section>
            )}
          </div>

          <aside className="detail-side border-t border-border bg-overlay-hover/40 lg:border-l lg:border-t-0">
          {/* Sticky beside the reading on computers (the window scrolls as one). */}
          <div className="flex flex-col gap-5 px-6 py-6 sm:px-8 lg:sticky lg:top-14 lg:max-h-[calc(86dvh-3.5rem)] lg:overflow-y-auto lg:overscroll-contain lg:px-6">
            {isQuiz && !isDone ? (
              <QuizCard assignment={assignment} quizId={live?.quiz_id ?? null} isNewQuiz={!!live?.is_quiz_lti_assignment || (assignment.submissionTypes.includes("external_tool") && !live?.quiz_id)} canvasUrl={assignment.htmlUrl} />
            ) : canTurnIn ? (
              <div className="turn-in-card glass-control flex shrink-0 flex-col rounded-[var(--radius-xl)] p-5">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[18px] font-semibold tracking-tight text-foreground">{alreadySubmitted ? "Submit again" : "Turn it in"}</h3>
                    <p className="mt-0.5 text-[13px] leading-snug text-foreground-muted">{acceptsSentence(assignment.submissionTypes, live?.allowed_extensions) ?? "Goes straight to Canvas."}</p>
                    {!alreadySubmitted && currentSubmission.submissionStatus === "graded" && <p className="mt-2 text-[13px] leading-relaxed text-foreground-muted">Canvas has a grade, but no submission is recorded. You can still turn in your work here.</p>}
                    {!alreadySubmitted && assignment.completedOverride === true && <p className="mt-2 text-[13px] leading-relaxed text-foreground-muted">Marked done in Docket. No Canvas submission is recorded.</p>}
                  </div>
                  {alreadySubmitted && (
                    <button onClick={() => setResubmitting(false)} className="rounded-full px-2.5 py-1 text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
                      Cancel
                    </button>
                  )}
                </div>
                <SubmitPanel
                  assignment={assignment}
                  allowedExtensions={live?.allowed_extensions ?? null}
                  onSubmitted={() => {
                    const refresh = () => globalMutate((key) => typeof key === "string" && key.startsWith("/api/assignments"));
                    if (alreadySubmitted) {
                      void refresh();
                      onOpenChange(false);
                      completeTimers.current.push(setTimeout(() => setResubmitting(false), afterDialogExitMs()));
                    } else {
                      runCompletion(refresh, 0, false);
                    }
                  }}
                />
              </div>
            ) : alreadySubmitted ? (
              <>
              <div className="glass-control flex shrink-0 items-center gap-3.5 rounded-[var(--radius-xl)] p-4">
                <span className="flex size-10 shrink-0 items-center justify-center text-success">
                  <CloudCheck className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold tracking-tight text-foreground">Turned in</p>
                  <p className="text-[13px] text-foreground-muted">
                    {submittedAt ? `Submitted ${submittedAt.toRelative()}` : "Canvas has your submission"}
                    {submittedLate && <span className="font-medium text-warning"> · late</span>}
                  </p>
                </div>
                {docketTypes.length > 0 && !locked && (
                  <button
                    onClick={() => setResubmitting(true)}
                    className="shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold text-accent transition-colors hover:bg-accent-soft"
                  >
                    Submit again
                  </button>
                )}
              </div>
              {/* What you actually turned in, and the grade once it's back. */}
              <SubmissionPreview assignmentId={assignment.id} timezone={timezone} score={assignment.score} grade={assignment.grade} pointsPossible={assignment.pointsPossible} />
              </>
            ) : acceptsSubmission && !assignment.excused && locked ? (
              <div className="glass-control rounded-[var(--radius-xl)] p-5">
                <p className="text-[15px] font-semibold text-foreground">{submissionWindow === "not_open" ? "Not open for submissions yet" : submissionWindow === "locked" ? "Closed for submissions" : "Submission unavailable"}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-foreground-muted">{live?.lock_explanation?.replace(/<[^>]*>/g, " ") || (submissionWindow === "not_open" ? "Your teacher has set a later opening time. You can read the instructions now." : "Canvas is not accepting submissions for this assignment right now.")}</p>
              </div>
            ) : acceptsSubmission && !assignment.excused && live?.discussion_topic?.id ? (
              // A graded discussion is turned in by posting, which Docket
              // does itself: show the live thread and its reply box here
              // instead of sending the student to Canvas.
              <div data-turn-in className="glass-control flex shrink-0 flex-col gap-3 rounded-[var(--radius-xl)] p-5">
                <div>
                  <p className="text-[15px] font-semibold tracking-tight text-foreground">Post in the discussion</p>
                  <p className="mt-0.5 text-[13px] leading-snug text-foreground-muted">
                    Your reply goes straight to Canvas and counts as your submission.{live.discussion_topic.require_initial_post ? " You'll see classmates' posts after you post." : ""}
                  </p>
                </div>
                <LiveThread context={{ kind: "courses", canvasId: assignment.course.canvasId }} topicId={String(live.discussion_topic.id)} tz={timezone} />
              </div>
            ) : acceptsSubmission && !assignment.excused ? (
              // Quizzes, discussions, recordings… still happen on Canvas —
              // say so plainly and make it one tap away.
              <div data-turn-in className="glass-control flex shrink-0 flex-col gap-3 rounded-[var(--radius-xl)] p-5">
                <div className="flex items-start gap-3">
                  {submissionType && (
                    <span className="flex size-10 shrink-0 items-center justify-center text-accent">
                      <submissionType.icon className="size-[18px]" />
                    </span>
                  )}
                  <div>
                    <p className="text-[15px] font-semibold tracking-tight text-foreground">Turn it in on Canvas</p>
                    <p className="mt-0.5 text-[13px] leading-snug text-foreground-muted">
                      {acceptsSentence(assignment.submissionTypes) ?? "Canvas handles this submission."} It&apos;ll show as done here once you finish.
                    </p>
                  </div>
                </div>
                {assignment.htmlUrl && (
                  <a
                    href={assignment.htmlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glass-tint flex h-10 items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold text-accent-foreground transition-[filter,transform,scale] hover:brightness-105 active:scale-[0.98]"
                  >
                    Open in Canvas <ExternalLink className="size-4" />
                  </a>
                )}
              </div>
            ) : (
              <p className="rounded-[var(--radius-lg)] bg-overlay-hover px-4 py-3 text-[13px] leading-snug text-foreground-muted">
                {assignment.excused ? "Your teacher excused this assignment. You don’t need to submit it." : assignment.submissionTypes.length === 0 ? "Canvas hasn’t provided a submission method for this assignment yet." : "Nothing to hand in on Canvas for this one. Check it off when it’s done."}
              </p>
            )}
            {/* Details, like a properties panel: label left, value right. */}
            <section className="glass-control rounded-[var(--radius-xl)] p-4">
              <div className="mb-1 flex items-center justify-between gap-3">
                <h3 className="text-[15px] font-semibold text-foreground">Details</h3>
                {assignment.score != null && assignment.pointsPossible ? (
                  <ScoreRing value={assignment.score / assignment.pointsPossible} color={color} label={assignment.grade ?? `${Math.round((assignment.score / assignment.pointsPossible) * 100)}%`} />
                ) : null}
              </div>
              <div className="divide-y divide-border/70">
                <PropRow label="Due" value={due ? <span className={cn(overdueish && "font-semibold text-danger")}>{due.toFormat("ccc, LLL d · h:mm a")}</span> : "No due date"} />
                {assignment.pointsPossible != null && <PropRow label="Points" value={assignment.score != null ? `${assignment.score} of ${assignment.pointsPossible}` : `${assignment.pointsPossible}`} />}
                {submissionType && <PropRow label="Turn in by" value={submissionType.label} />}
                <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-1 text-[14px]">
                  <span className="shrink-0 text-foreground-subtle">Priority</span>
                  <SlidingSegment
                    className="min-w-0"
                    size="sm"
                    value={assignment.priority ?? "none"}
                    onChange={(v) => setPriority(v === "none" ? null : (v as "low" | "medium" | "high"))}
                    options={PRIORITIES.map((p) => ({
                      value: p.key ?? "none",
                      color: p.key ? PRIORITY_META[p.key].color : undefined,
                      label: (
                        <>
                          {p.key ? <Flag className="size-3" style={{ fill: "currentColor" }} /> : null}
                          {p.key ? p.label : "None"}
                        </>
                      ),
                    }))}
                  />
                </div>
              </div>
              <PlanControls assignment={assignment} timezone={timezone} onUpdated={onUpdated} />
            </section>

            {/* The things you'd do next, one tap each. */}
            {!isDone && (
              <section className="grid grid-cols-2 gap-2">
                <QuickAction icon={<Clock className="size-4" />} label="Focus on this" onClick={() => openFocusRoom("assignment", assignment.id)} />
                <QuickAction icon={<CalendarClock className="size-4" />} label={assignment.plannedFor === DateTime.now().setZone(timezone).toISODate() ? "Planned tonight" : "Do it tonight"} onClick={() => onUpdated(assignment.id, { plannedFor: DateTime.now().setZone(timezone).toISODate()! })} />
                <QuickAction icon={<NotebookPen className="size-4" />} label="Take notes" onClick={() => setPane("notes")} />
                <QuickAction icon={<AlignLeft className="size-4" />} label="Summarize" onClick={() => { setPane("instructions"); void summarize(); }} />
                {/* The assistant reads this assignment's files and links to answer. */}
                <QuickAction className="col-span-2" icon={<AskMark className="size-4" />} label="Ask Docket about this" onClick={() => { onOpenChange(false); askDocket(`Help me with "${assignment.name}". What does it ask for, and what do its files say?`, { assignmentId: assignment.id }); }} />
              </section>
            )}

            <AssignmentFacts live={live} latePolicy={latePolicy} timezone={timezone} description={description} />

            <PeerReviews assignment={assignment} enabled={!!live?.peer_reviews} />

            {(assignment.score != null || (live?.rubric?.length ?? 0) > 0) && <RubricFeedback assignmentId={assignment.id} color={color} />}

          </div>
          </aside>
        </div>
        {/* Focus reading: the panel is hidden, so Turn in floats. */}
        {focusRead && canTurnIn && !alreadySubmitted && (
          <div className="pointer-events-none sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 -mt-14 flex justify-end px-6 sm:px-8">
            <button
              type="button"
              onClick={() => {
                setFocusRead(false);
                requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector<HTMLElement>(".turn-in-card")?.scrollIntoView({ behavior: "smooth", block: "start" })));
              }}
              className="glass-tint pointer-events-auto flex h-12 items-center gap-2 rounded-full px-5 text-[15px] font-semibold text-accent-foreground shadow-[0_12px_28px_-10px_var(--accent)] transition-[scale] active:scale-[0.97]"
            >
              Turn in
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>

      <SubmissionRequiredDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        // Already in the assignment: bring the turn-in panel into view.
        onOpenAssignment={() =>
          setTimeout(() => {
            const el = document.querySelector<HTMLElement>(".turn-in-card, [data-turn-in]");
            el?.scrollIntoView({ behavior: "smooth", block: "center" });
          }, afterDialogExitMs())
        }
        onMarkDoneAnyway={() => {
          // Let the confirm popup fade out, then play the same finish as
          // "Mark done": fill, glide closed, and only then save (saving
          // removes the row, which would otherwise yank this window away).
          setConfirmOpen(false);
          completeTimers.current.push(setTimeout(() => runCompletion(() => onToggleComplete(assignment.id, true)), afterDialogExitMs()));
        }}
      />
    </>
  );
}

/** One property: label on the left, value on the right. */
function PropRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-3 py-1 text-[14px]">
      <span className="shrink-0 text-foreground-subtle">{label}</span>
      <span className="min-w-0 truncate text-right font-medium text-foreground">{value}</span>
    </div>
  );
}

function QuickAction({ icon, label, onClick, className }: { icon: React.ReactNode; label: string; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={cn("glass-control flex h-11 items-center gap-2 rounded-[14px] px-3 text-left text-[13px] font-semibold text-foreground transition-[scale] active:scale-[0.98]", className)}>
      <span className="text-accent">{icon}</span>
      <span className="min-w-0 truncate">{label}</span>
    </button>
  );
}

/** Graded: the score as a small ring in the class color. */
function ScoreRing({ value, color, label }: { value: number; color: string; label: string }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative flex size-[76px] shrink-0 items-center justify-center rounded-[18px] bg-[var(--surface)]/70 shadow-[inset_0_0_0_1px_var(--border)]">
      <svg width="64" height="64" className="-rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth="6" />
        <motion.circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, value))) }}
          transition={{ duration: 1, ease: CALM_EASE, delay: 0.15 }}
        />
      </svg>
      <span className="absolute text-[13px] font-semibold tabular-nums tracking-[-0.02em] text-foreground">{label}</span>
    </div>
  );
}


/**
 * The AI summary: opens the moment you ask (with a soft shimmer while the
 * model thinks), then the text fades in as the card glides to its height.
 * Everything stays inside the rounded card — no glow spilling past the
 * corners, and no fading wrapper that flattens it mid-animation.
 */
function AiSummary({ loading, text, sources, onDismiss }: { loading: boolean; text: string | null; sources?: MaterialReport | null; onDismiss: () => void }) {
  const line = materialLine(sources);
  const open = loading || !!text;
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="ai-summary"
          initial={{ height: 0 }}
          animate={{ height: "auto" }}
          exit={{ height: 0 }}
          transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
          className="overflow-hidden"
        >
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
            className="ai-summary relative mb-5 rounded-[16px] px-4 pb-4 pt-3.5"
          >
            <div className="mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-accent">
                <AskMark className="size-3.5" thinking={loading} />
                {loading ? "Reading the assignment…" : "Summary"}
              </span>
              {!loading && (
                <button
                  type="button"
                  onClick={onDismiss}
                  aria-label="Hide summary"
                  className="-mr-1.5 flex size-6 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            <SmoothHeight>
              <AnimatePresence mode="popLayout" initial={false}>
                {loading ? (
                  <motion.div key="shimmer" exit={{ opacity: 0 }} transition={{ duration: MOTION.content / 1000 }} className="flex flex-col gap-2 py-1">
                    <span className="ai-shimmer h-3 w-[92%] rounded-full" />
                    <span className="ai-shimmer h-3 w-[78%] rounded-full" />
                    <span className="ai-shimmer h-3 w-[55%] rounded-full" />
                  </motion.div>
                ) : (
                  <motion.div
                    key="text"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: MOTION.content / 1000, ease: CALM_EASE, delay: 0.05 }}
                  >
                    <p className="text-[14px] leading-relaxed text-foreground">{text}</p>
                    {line && <p className="mt-2 text-[12px] leading-snug text-foreground-subtle">{line}</p>}
                  </motion.div>
                )}
              </AnimatePresence>
            </SmoothHeight>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
