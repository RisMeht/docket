"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, ExternalLink, Flag, HelpCircle, Loader2, X } from "@/components/icons";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { canvasWrite, useCanvas } from "@/lib/use-canvas";
import { cn } from "@/lib/utils";
import type { AssignmentDTO } from "@/lib/types";

/* Classic Canvas quizzes, taken in Docket: start an attempt, answer (saved
   as you go), flag, submit, and see the score. New Quizzes, lockdown
   browsers and file-upload questions stay on Canvas, and say so. */

type Quiz = {
  id: number;
  title: string;
  description?: string | null;
  time_limit?: number | null;
  allowed_attempts?: number;
  question_count?: number;
  points_possible?: number | null;
  one_question_at_a_time?: boolean;
  locked_for_user?: boolean;
  lock_explanation?: string | null;
  require_lockdown_browser?: boolean;
  has_access_code?: boolean;
  ip_filter?: string | null;
  html_url?: string;
};
type QSub = {
  id: number;
  attempt: number;
  workflow_state: string;
  validation_token?: string;
  started_at?: string | null;
  end_at?: string | null;
  score?: number | null;
  kept_score?: number | null;
  quiz_points_possible?: number | null;
  attempts_left?: number;
};
type Question = {
  id: number;
  question_name?: string;
  question_type: string;
  question_text?: string;
  position?: number;
  flagged?: boolean;
  answer?: unknown;
  answers?: { id: number; text?: string; html?: string; blank_id?: string; left?: string }[];
  matches?: { match_id: number; text: string }[];
};

const SUPPORTED = new Set([
  "multiple_choice_question",
  "true_false_question",
  "short_answer_question",
  "multiple_answers_question",
  "numerical_question",
  "calculated_question",
  "essay_question",
  "text_only_question",
  "fill_in_multiple_blanks_question",
  "multiple_dropdowns_question",
  "matching_question",
]);

const stripHtml = (h?: string | null) => (h ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** The quiz block in the assignment window: details, status, and a button. */
export function QuizCard({ assignment, quizId, isNewQuiz, canvasUrl }: { assignment: AssignmentDTO; quizId: number | null; isNewQuiz: boolean; canvasUrl: string | null }) {
  const cid = assignment.course.canvasId;
  const classic = !!quizId && !isNewQuiz;
  const quiz = useCanvas<Quiz>(classic ? `/courses/${cid}/quizzes/${quizId}` : null);
  const subs = useCanvas<{ quiz_submissions?: QSub[] }>(classic ? `/courses/${cid}/quizzes/${quizId}/submissions` : null);
  const [open, setOpen] = useState(false);
  const [resumeId, setResumeId] = useState<number | null>(null);

  const q = quiz.data;
  const list = subs.data?.quiz_submissions ?? [];
  const inProgress = list.find((s) => s.workflow_state === "untaken");
  const done = list.filter((s) => s.workflow_state !== "untaken");
  const best = done.reduce<number | null>((m, s) => Math.max(m ?? -Infinity, s.kept_score ?? s.score ?? -Infinity) as number, null);
  const attemptsLeft = q?.allowed_attempts && q.allowed_attempts > 0 ? q.allowed_attempts - done.length : null;

  const blocked = !classic ? (isNewQuiz ? "This is a New Quiz, which only runs inside Canvas." : "This quiz runs inside Canvas.") : q?.require_lockdown_browser ? "This quiz needs a lockdown browser, so it has to be taken on Canvas." : null;

  const external = canvasUrl ? (
    <a href={canvasUrl} target="_blank" rel="noopener noreferrer" className="glass-tint flex h-10 items-center justify-center gap-2 rounded-full px-5 text-[13.5px] font-semibold text-accent-foreground">
      Open on Canvas <ExternalLink className="size-4" />
    </a>
  ) : null;

  return (
    <div data-turn-in className="glass-control flex shrink-0 flex-col gap-3 rounded-[var(--radius-xl)] p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          <HelpCircle className="size-[18px]" />
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold tracking-tight text-foreground">{blocked ? "Quiz on Canvas" : "Take this quiz here"}</p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-foreground-muted">
            {blocked ??
              [
                q?.question_count ? `${q.question_count} questions` : null,
                q?.time_limit ? `${q.time_limit} minute limit` : "No time limit",
                attemptsLeft != null ? `${attemptsLeft} attempt${attemptsLeft === 1 ? "" : "s"} left` : q?.allowed_attempts === -1 ? "Unlimited attempts" : null,
              ]
                .filter(Boolean)
                .join(" · ")}
          </p>
        </div>
      </div>

      {!blocked && best != null && best > -Infinity && (
        <p className="rounded-[12px] bg-overlay-hover px-3 py-2 text-[13px] text-foreground-muted">
          Best score so far: <b className="text-foreground">{best}</b>
          {q?.points_possible ? ` of ${q.points_possible}` : ""}
        </p>
      )}
      {!blocked && q?.locked_for_user && <p className="rounded-[12px] bg-warning/10 px-3 py-2 text-[13px] text-foreground-muted">{stripHtml(q.lock_explanation) || "This quiz is locked right now."}</p>}

      {blocked ? (
        external
      ) : (
        <button
          disabled={!q || !!q.locked_for_user || (attemptsLeft != null && attemptsLeft <= 0 && !inProgress)}
          onClick={() => {
            setResumeId(inProgress?.id ?? null);
            setOpen(true);
          }}
          className="glass-tint flex h-11 items-center justify-center rounded-full px-5 text-[14px] font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-105 active:scale-[0.98] disabled:opacity-50"
        >
          {!q ? "Loading…" : inProgress ? "Continue your attempt" : done.length ? "Take it again" : "Start the quiz"}
        </button>
      )}
      {!blocked && external && <p className="text-center text-[12px] text-foreground-subtle">Prefer Canvas? It&apos;s one tap away.</p>}

      {open && q && (
        <QuizRunner
          assignment={assignment}
          quiz={q}
          resumeId={resumeId}
          previous={inProgress ?? null}
          onClose={() => {
            setOpen(false);
            void subs.mutate();
            void quiz.mutate();
          }}
          canvasUrl={canvasUrl}
        />
      )}
    </div>
  );
}

function QuizRunner({ assignment, quiz, previous, onClose, canvasUrl }: { assignment: AssignmentDTO; quiz: Quiz; resumeId: number | null; previous: QSub | null; onClose: () => void; canvasUrl: string | null }) {
  const cid = assignment.course.canvasId;
  const [phase, setPhase] = useState<"intro" | "loading" | "taking" | "done" | "error">(previous ? "loading" : "intro");
  const [sub, setSub] = useState<QSub | null>(previous);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<number, unknown>>({});
  const [flags, setFlags] = useState<Record<number, boolean>>({});
  const [index, setIndex] = useState(0);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [result, setResult] = useState<QSub | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [online, setOnline] = useState(true);
  const dirty = useRef<Set<number>>(new Set());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warned = useRef<Set<number>>(new Set());
  const subRef = useRef<QSub | null>(previous);
  const answersRef = useRef(answers);
  useEffect(() => {
    subRef.current = sub;
    answersRef.current = answers;
  }, [sub, answers]);

  const loadQuestions = useCallback(
    async (s: QSub) => {
      const res = await fetch(`/api/canvas/live?path=${encodeURIComponent(`/quiz_submissions/${s.id}/questions`)}`);
      const json = (await res.json().catch(() => ({}))) as { data?: { quiz_submission_questions?: Question[] }; error?: string };
      if (!res.ok) throw new Error(json.error ?? "Couldn't load the questions.");
      const qs = (json.data?.quiz_submission_questions ?? []).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
      setQuestions(qs);
      setAnswers(Object.fromEntries(qs.filter((x) => x.answer !== undefined && x.answer !== null).map((x) => [x.id, x.answer])));
      setFlags(Object.fromEntries(qs.map((x) => [x.id, !!x.flagged])));
      setPhase("taking");
    },
    []
  );

  useEffect(() => {
    if (!previous) return;
    const t = setTimeout(() => {
      loadQuestions(previous).catch((e) => {
        setError(e instanceof Error ? e.message : "Couldn't resume");
        setPhase("error");
      });
    }, 0);
    return () => clearTimeout(t);
  }, [previous, loadQuestions]);

  // The clock, and the reminders at five minutes and one minute.
  const endsAt = sub?.end_at ? new Date(sub.end_at).getTime() : null;
  useEffect(() => {
    if (phase !== "taking") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase]);
  const left = endsAt ? endsAt - now : null;
  useEffect(() => {
    if (left == null || phase !== "taking") return;
    for (const m of [5, 1]) {
      if (left <= m * 60_000 && left > 0 && !warned.current.has(m)) {
        warned.current.add(m);
        toast.warning(`${m} minute${m === 1 ? "" : "s"} left`);
      }
    }
  }, [left, phase]);

  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    on();
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);

  const flush = useCallback(async (): Promise<boolean> => {
    const s = subRef.current;
    if (!s || dirty.current.size === 0) return true;
    const ids = [...dirty.current];
    setSaved("saving");
    try {
      await canvasWrite("POST", `/quiz_submissions/${s.id}/questions`, {
        attempt: s.attempt,
        validation_token: s.validation_token,
        quiz_questions: ids.map((id) => ({ id, answer: answersRef.current[id] ?? null })),
      });
      ids.forEach((id) => dirty.current.delete(id));
      setSaved("saved");
      return true;
    } catch {
      setSaved("failed");
      return false;
    }
  }, []);

  function setAnswer(id: number, value: unknown) {
    setAnswers((a) => ({ ...a, [id]: value }));
    dirty.current.add(id);
    setSaved("idle");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 1500);
  }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  async function start() {
    setPhase("loading");
    try {
      const out = await canvasWrite<{ quiz_submissions?: QSub[] }>("POST", `/courses/${cid}/quizzes/${quiz.id}/submissions`, quiz.has_access_code ? { access_code: code } : {});
      const s = out?.quiz_submissions?.[0];
      if (!s) throw new Error("Canvas didn't start the quiz.");
      setSub(s);
      subRef.current = s;
      await loadQuestions(s);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start the quiz.");
      setPhase(quiz.has_access_code ? "intro" : "error");
    }
  }

  async function toggleFlag(q: Question) {
    const s = subRef.current;
    if (!s) return;
    const next = !flags[q.id];
    setFlags((f) => ({ ...f, [q.id]: next }));
    try {
      await canvasWrite("PUT", `/quiz_submissions/${s.id}/questions/${q.id}/${next ? "flag" : "unflag"}`, { attempt: s.attempt, validation_token: s.validation_token });
    } catch {
      setFlags((f) => ({ ...f, [q.id]: !next }));
    }
  }

  async function submit() {
    const s = subRef.current;
    if (!s) return;
    setConfirmSubmit(false);
    setPhase("loading");
    if (!(await flush())) {
      setPhase("taking");
      setError("Your last answers didn't save. Check your connection and try again.");
      return;
    }
    try {
      const out = await canvasWrite<{ quiz_submissions?: QSub[] }>("POST", `/courses/${cid}/quizzes/${quiz.id}/submissions/${s.id}/complete`, { attempt: s.attempt, validation_token: s.validation_token });
      setResult(out?.quiz_submissions?.[0] ?? null);
      setPhase("done");
    } catch (e) {
      setPhase("taking");
      setError(e instanceof Error ? e.message : "Canvas didn't accept the submit. Your answers are saved. Try again.");
    }
  }

  const answerable = questions.filter((q) => q.question_type !== "text_only_question");
  const unanswered = answerable.filter((q) => {
    const a = answers[q.id];
    return a === undefined || a === null || a === "" || (Array.isArray(a) && !a.length);
  });
  const unsupported = questions.filter((q) => !SUPPORTED.has(q.question_type));
  const visible = quiz.one_question_at_a_time || questions.length > 12 ? [questions[index]].filter(Boolean) : questions;

  return (
    <DialogPrimitive.Root open onOpenChange={(v) => { if (!v && phase !== "taking") onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[120] bg-black/50" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => { if (phase === "taking") e.preventDefault(); }}
          onPointerDownOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="fixed inset-0 z-[121] flex flex-col overflow-hidden bg-background outline-none sm:inset-5 sm:mx-auto sm:max-w-3xl sm:rounded-[28px] sm:shadow-2xl"
        >
          <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:px-4">
            <button
              onClick={() => {
                if (phase === "taking" && !window.confirm("Leave the quiz? Your answers are saved and you can continue later (the clock keeps running).")) return;
                void flush().then(onClose);
              }}
              aria-label="Close"
              className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-overlay-hover active:scale-95"
            >
              <X className="size-5" />
            </button>
            <DialogPrimitive.Title className="min-w-0 flex-1 truncate text-[15.5px] font-semibold text-foreground">{quiz.title}</DialogPrimitive.Title>
            {phase === "taking" && (
              <div className="flex items-center gap-3 text-[12.5px] font-semibold tabular-nums">
                <span className={cn(saved === "failed" ? "text-danger" : "text-foreground-subtle")}>{saved === "saving" ? "Saving…" : saved === "saved" ? "Saved" : saved === "failed" ? "Not saved" : ""}</span>
                {left != null && <span className={cn("rounded-full px-3 py-1.5", left < 5 * 60_000 ? "bg-danger-soft text-danger" : "bg-overlay-hover text-foreground")}>{clock(left)}</span>}
              </div>
            )}
          </div>

          {!online && phase === "taking" && <p className="shrink-0 bg-warning/15 px-4 py-2 text-center text-[13px] font-medium text-foreground">You&apos;re offline. Answers will save when you&apos;re back.</p>}
          {error && phase === "taking" && <p className="shrink-0 bg-danger-soft px-4 py-2 text-center text-[13px] font-medium text-danger">{error}</p>}

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8">
            {phase === "intro" && (
              <div className="mx-auto flex max-w-md flex-col gap-4 py-6 text-center">
                <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <HelpCircle className="size-7" />
                </span>
                <h2 className="text-[22px] font-semibold tracking-tight text-foreground">Ready to start?</h2>
                <ul className="mx-auto flex flex-col gap-1.5 text-[14px] text-foreground-muted">
                  {quiz.question_count ? <li>{quiz.question_count} questions</li> : null}
                  <li>{quiz.time_limit ? `You have ${quiz.time_limit} minutes. The clock starts now and keeps running if you leave.` : "No time limit."}</li>
                  <li>Answers save as you go.</li>
                  {quiz.allowed_attempts && quiz.allowed_attempts > 0 ? <li>Starting uses one of your {quiz.allowed_attempts} attempts.</li> : null}
                </ul>
                {stripHtml(quiz.description) && <p className="rounded-[14px] bg-overlay-hover px-4 py-3 text-left text-[13.5px] text-foreground-muted">{stripHtml(quiz.description).slice(0, 400)}</p>}
                {quiz.has_access_code && <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Access code from your teacher" className="glass-field h-11 rounded-[12px] px-3.5 text-[14px] outline-none" />}
                {error && <p className="text-[13px] font-medium text-danger">{error}</p>}
                <button onClick={() => void start()} disabled={quiz.has_access_code && !code.trim()} className="glass-tint h-12 rounded-full text-[15px] font-semibold text-accent-foreground disabled:opacity-50">
                  Start the quiz
                </button>
                {quiz.html_url && (
                  <a href={quiz.html_url} target="_blank" rel="noopener noreferrer" className="text-[13px] font-semibold text-foreground-muted underline">
                    Take it on Canvas instead
                  </a>
                )}
              </div>
            )}

            {phase === "loading" && <Loader2 className="mx-auto mt-24 size-6 animate-spin text-foreground-subtle" />}

            {phase === "error" && (
              <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
                <AlertTriangle className="size-8 text-danger" />
                <p className="text-[14.5px] text-foreground">{error ?? "Something went wrong."}</p>
                {canvasUrl && (
                  <a href={canvasUrl} target="_blank" rel="noopener noreferrer" className="glass-tint flex h-10 items-center gap-2 rounded-full px-5 text-[13.5px] font-semibold text-accent-foreground">
                    Open on Canvas <ExternalLink className="size-4" />
                  </a>
                )}
              </div>
            )}

            {phase === "taking" && (
              <div className="mx-auto flex max-w-2xl flex-col gap-4">
                {unsupported.length > 0 && (
                  <p className="rounded-[14px] bg-warning/10 px-4 py-3 text-[13.5px] text-foreground-muted">
                    {unsupported.length} question{unsupported.length === 1 ? "" : "s"} here (like file uploads) can only be answered on Canvas.{" "}
                    {canvasUrl && (
                      <a href={canvasUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline">
                        Open on Canvas
                      </a>
                    )}
                  </p>
                )}
                {visible.map((q) => {
                  const n = questions.indexOf(q) + 1;
                  return (
                    <section key={q.id} className="glass rounded-[var(--radius-xl)] p-4 sm:p-5">
                      <div className="mb-2 flex items-center gap-2">
                        {q.question_type !== "text_only_question" && <span className="rounded-full bg-overlay-hover px-2.5 py-0.5 text-[12px] font-semibold text-foreground-muted">Question {n}</span>}
                        {q.question_type !== "text_only_question" && (
                          <button onClick={() => void toggleFlag(q)} aria-pressed={!!flags[q.id]} className={cn("ml-auto flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-semibold", flags[q.id] ? "bg-warning/15 text-warning" : "text-foreground-subtle hover:bg-overlay-hover")}>
                            <Flag className="size-3.5" /> {flags[q.id] ? "Flagged" : "Flag"}
                          </button>
                        )}
                      </div>
                      <div className="canvas-content break-words text-[15px] leading-relaxed text-foreground" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(q.question_text ?? "") }} />
                      <div className="mt-3">
                        <AnswerInput q={q} value={answers[q.id]} onChange={(v) => setAnswer(q.id, v)} />
                      </div>
                    </section>
                  );
                })}

                <div className="flex items-center gap-2 pb-2">
                  {(quiz.one_question_at_a_time || questions.length > 12) && (
                    <>
                      <button onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} className="glass-control flex h-11 items-center gap-1 rounded-full px-4 text-[14px] font-semibold disabled:opacity-40">
                        <ChevronLeft className="size-4" /> Back
                      </button>
                      <span className="flex-1 text-center text-[13px] tabular-nums text-foreground-muted">
                        {index + 1} of {questions.length}
                      </span>
                      <button onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))} disabled={index >= questions.length - 1} className="glass-control flex h-11 items-center gap-1 rounded-full px-4 text-[14px] font-semibold disabled:opacity-40">
                        Next <ChevronRight className="size-4" />
                      </button>
                    </>
                  )}
                </div>
                <button onClick={() => (unanswered.length || Object.values(flags).some(Boolean) ? setConfirmSubmit(true) : void submit())} className="glass-tint mb-2 h-12 rounded-full text-[15px] font-semibold text-accent-foreground">
                  Submit quiz
                </button>
              </div>
            )}

            {phase === "done" && (
              <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-success-soft text-success">
                  <Check className="size-7" weight="bold" />
                </span>
                <h2 className="text-[22px] font-semibold tracking-tight text-foreground">Quiz submitted</h2>
                <p className="text-[14px] text-foreground-muted">
                  {result?.workflow_state === "pending_review"
                    ? "Your teacher still needs to review a few answers. Your score will show up here once they do."
                    : result?.score != null
                      ? `Score: ${result.score}${result.quiz_points_possible ? ` of ${result.quiz_points_possible}` : ""}`
                      : "Your teacher may hide the score until the quiz closes."}
                </p>
                <button onClick={onClose} className="glass-tint mt-2 h-11 rounded-full px-8 text-[14px] font-semibold text-accent-foreground">
                  Done
                </button>
              </div>
            )}
          </div>

          {confirmSubmit && (
            <div className="absolute inset-0 z-10 flex items-end justify-center bg-black/40 p-4 sm:items-center">
              <div className="w-full max-w-sm rounded-[24px] bg-background p-5 shadow-2xl">
                <h3 className="text-[18px] font-semibold text-foreground">Submit now?</h3>
                <p className="mt-1.5 text-[14px] leading-snug text-foreground-muted">
                  {unanswered.length ? `${unanswered.length} question${unanswered.length === 1 ? " is" : "s are"} unanswered. ` : ""}
                  {Object.values(flags).some(Boolean) ? "Some questions are flagged. " : ""}
                  You can&apos;t change answers after you submit.
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <button onClick={() => void submit()} className="glass-tint h-11 rounded-full text-[14.5px] font-semibold text-accent-foreground">Submit</button>
                  <button onClick={() => setConfirmSubmit(false)} className="h-11 rounded-full text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">Keep working</button>
                </div>
              </div>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function AnswerInput({ q, value, onChange }: { q: Question; value: unknown; onChange: (v: unknown) => void }) {
  const opt = "flex w-full items-start gap-3 rounded-[14px] border px-3.5 py-3 text-left text-[14.5px] transition-colors";
  const field = "glass-field w-full rounded-[12px] px-3.5 py-2.5 text-[15px] outline-none";
  switch (q.question_type) {
    case "text_only_question":
      return null;
    case "multiple_choice_question":
    case "true_false_question":
      return (
        <div role="radiogroup" className="flex flex-col gap-2">
          {(q.answers ?? []).map((a) => {
            const on = value === a.id;
            return (
              <button key={a.id} role="radio" aria-checked={on} onClick={() => onChange(a.id)} className={cn(opt, on ? "border-accent bg-accent-soft" : "border-border hover:bg-overlay-hover")}>
                <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border", on ? "border-accent bg-accent" : "border-border-strong")}>{on && <span className="size-2 rounded-full bg-white" />}</span>
                <span className="canvas-content min-w-0 break-words" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(a.html || a.text || "") }} />
              </button>
            );
          })}
        </div>
      );
    case "multiple_answers_question": {
      const picked = Array.isArray(value) ? (value as number[]) : [];
      return (
        <div className="flex flex-col gap-2">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-foreground-subtle">Select all that apply</p>
          {(q.answers ?? []).map((a) => {
            const on = picked.includes(a.id);
            return (
              <button key={a.id} role="checkbox" aria-checked={on} onClick={() => onChange(on ? picked.filter((x) => x !== a.id) : [...picked, a.id])} className={cn(opt, on ? "border-accent bg-accent-soft" : "border-border hover:bg-overlay-hover")}>
                <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border", on ? "border-accent bg-accent text-white" : "border-border-strong")}>{on && <Check className="size-3.5" weight="bold" />}</span>
                <span className="canvas-content min-w-0 break-words" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(a.html || a.text || "") }} />
              </button>
            );
          })}
        </div>
      );
    }
    case "short_answer_question":
      return <input value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value)} className={field} placeholder="Your answer" />;
    case "numerical_question":
    case "calculated_question":
      return <input inputMode="decimal" value={value == null ? "" : String(value)} onChange={(e) => onChange(e.target.value)} className={field} placeholder="Type a number" />;
    case "essay_question":
      return <textarea value={typeof value === "string" ? value.replace(/<[^>]+>/g, "") : ""} onChange={(e) => onChange(e.target.value)} rows={8} className={cn(field, "resize-y")} placeholder="Write your answer" />;
    case "fill_in_multiple_blanks_question": {
      const blanks = [...new Set((q.answers ?? []).map((a) => a.blank_id).filter(Boolean))] as string[];
      const cur = (value && typeof value === "object" ? value : {}) as Record<string, string>;
      return (
        <div className="flex flex-col gap-2">
          {blanks.map((b) => (
            <label key={b} className="flex flex-col gap-1 text-[12px] font-semibold uppercase tracking-wide text-foreground-subtle">
              {b}
              <input value={cur[b] ?? ""} onChange={(e) => onChange({ ...cur, [b]: e.target.value })} className={cn(field, "normal-case")} />
            </label>
          ))}
        </div>
      );
    }
    case "multiple_dropdowns_question": {
      const blanks = [...new Set((q.answers ?? []).map((a) => a.blank_id).filter(Boolean))] as string[];
      const cur = (value && typeof value === "object" ? value : {}) as Record<string, number>;
      return (
        <div className="flex flex-col gap-2">
          {blanks.map((b) => (
            <label key={b} className="flex flex-col gap-1 text-[12px] font-semibold uppercase tracking-wide text-foreground-subtle">
              {b}
              <select value={cur[b] ?? ""} onChange={(e) => onChange({ ...cur, [b]: Number(e.target.value) })} className={cn(field, "normal-case")}>
                <option value="">Choose…</option>
                {(q.answers ?? []).filter((a) => a.blank_id === b).map((a) => (
                  <option key={a.id} value={a.id}>
                    {stripHtml(a.text || a.html)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      );
    }
    case "matching_question": {
      const cur = (Array.isArray(value) ? value : []) as { answer_id: number; match_id: number }[];
      return (
        <div className="flex flex-col gap-2.5">
          {(q.answers ?? []).map((a) => {
            const chosen = cur.find((c) => c.answer_id === a.id)?.match_id;
            return (
              <label key={a.id} className="flex flex-col gap-1 text-[14px] text-foreground">
                {a.left ?? a.text}
                <select
                  value={chosen ?? ""}
                  onChange={(e) => onChange([...cur.filter((c) => c.answer_id !== a.id), ...(e.target.value ? [{ answer_id: a.id, match_id: Number(e.target.value) }] : [])])}
                  className={field}
                >
                  <option value="">Match with…</option>
                  {(q.matches ?? []).map((m) => (
                    <option key={m.match_id} value={m.match_id}>
                      {m.text}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      );
    }
    default:
      return <p className="rounded-[12px] bg-overlay-hover px-3 py-2.5 text-[13.5px] text-foreground-muted">This kind of question can only be answered on Canvas.</p>;
  }
}
