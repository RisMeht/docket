"use client";
import { crisisSignal } from "@/lib/wellbeing";
import { CrisisCard } from "@/components/wellbeing/crisis-card";
import { MOTION, CALM_EASE, CALM_TRANSITION } from "@/lib/motion";

import { openAssignment as openAssignmentWindow } from "@/lib/open-item";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { DateTime } from "luxon";
import { mutate as globalMutate } from "swr";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUp, CheckCircle2, Target, CheckCheck, ListPlus, SquarePen, CalendarDays, Zap, GraduationCap, Paperclip, X, FileText } from "@/components/icons";
import { toast } from "sonner";
import { UPLOAD_ACCEPT, type ChatFile } from "@/lib/material/uploads";
import { materialLine, mergeReports, type MaterialReport } from "@/lib/material/summary-line";
import { useAssignments } from "@/lib/hooks";
import { useAskEvent, useUiEvent, type AskContext } from "@/lib/ui-bus";
import { studyTier } from "@/lib/ai-tier";
import { useApplyAgentActions, type ClientAction } from "@/lib/agent-actions";
import { ChatMessageText } from "@/components/agent/chat-text";
import { AgentSuggestions, type AgentSuggestion } from "@/components/agent/agent-suggestions";
import { ApprovalCards, type PendingAction } from "@/components/agent/approval-cards";
import { askAgent, type PendingDraft } from "@/lib/agent-stream";
import { settleStreaming } from "@/components/agent/chat-parse";
import { LivingOrb, type OrbState } from "@/components/agent/living-orb";
import { cn } from "@/lib/utils";

interface AgentChatMessage {
  role: "user" | "assistant";
  content: string;
  /** Typed in live: already on screen, so it doesn't animate in again. */
  streamed?: boolean;
  actions?: string[];
  /** Assignments this reply pulled up, shown as cards to open. */
  opens?: string[];
  links?: { url: string; title?: string }[];
  /** Buttons the assistant offered for a next step. */
  suggestions?: AgentSuggestion[];
  /** Changes waiting for the student's OK. */
  pending?: PendingAction[];
  /** Files attached with this message (names only; shown under it). */
  files?: string[];
  /** The quiet "Read: … Skipped: …" line under an answer. */
  sourcesLine?: string;
}

type Starter = { text: string; hint: string; icon: typeof Target; /** What's sent (the full name), when the label is shortened. */ prompt?: string };

/** An assignment name short enough to read in one line, in quotes. */
const quoteName = (name: string) => `“${name.length > 38 ? `${name.slice(0, 36).trimEnd()}…` : name}”`;

/** Starters built from the student's own work (what's missing, what's
 * next, a quiz coming up), so the first tap is useful, not generic. */
function startersFor(assignments: { name: string; status: string; dueAt: string | null; hidden?: boolean; submissionTypes: string[]; course: { courseCode: string | null; name: string } }[]): Starter[] {
  const now = Date.now();
  const missing = assignments.filter((a) => (a.status === "missing" || a.status === "overdue") && !a.hidden);
  const ahead = assignments
    .filter((a) => a.dueAt && Date.parse(a.dueAt) > now && a.status !== "completed" && a.status !== "excused")
    .sort((x, y) => Date.parse(x.dueAt!) - Date.parse(y.dueAt!));
  const quiz = ahead.find((a) => a.submissionTypes.includes("online_quiz") || /quiz|test|exam/i.test(a.name));
  const out: Starter[] = [{ text: "What should I focus on today?", hint: "A short plan from what's due and what's missing", icon: Target }];
  if (missing.length) out.push({ text: `Help me catch up on my ${missing.length} missing`, hint: "Which to do first, and how long each takes", icon: CheckCheck });
  if (ahead[0]) out.push({ text: "Help me start what's next", hint: `${quoteName(ahead[0].name)} · ${ahead[0].course.courseCode ?? ahead[0].course.name}`, prompt: `Help me get started on "${ahead[0].name}" for ${ahead[0].course.name}. What are the first steps?`, icon: ListPlus });
  if (quiz) out.push({ text: "Quiz me for my next test", hint: `${quoteName(quiz.name)} · practice questions`, prompt: `Quiz me with practice questions for "${quiz.name}" in ${quiz.course.name}.`, icon: CalendarDays });
  else out.push({ text: "Make me a study plan for this week", hint: "Spread across your evenings", icon: CalendarDays });
  return out.slice(0, 4);
}

/** Streamed text, revealed at a steady pace instead of in network-sized
 * bursts: each frame shows a slice of the backlog (more when it's long),
 * so a burst of 200 characters still glides in. A target that changes
 * underneath (the tidied final reply) continues from the shared prefix. */
function useSmoothText(target: string) {
  const [shown, setShown] = useState("");
  const current = useRef("");
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      let cur = current.current;
      if (!target.startsWith(cur)) {
        let i = 0;
        while (i < cur.length && i < target.length && cur[i] === target[i]) i++;
        cur = target.slice(0, i);
      }
      const backlog = target.length - cur.length;
      if (backlog > 0) cur = target.slice(0, cur.length + Math.max(1, Math.ceil(backlog / 16)));
      current.current = cur;
      setShown(cur);
      if (cur.length < target.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return { shown, length: current };
}

/** Each step the server reports, ticking off as the next begins, with a
 * running timer on the current one. */
function ThinkingSteps({ steps, startedAt }: { steps: string[]; startedAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const list = steps.length ? steps : ["Thinking"];
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  return (
    <div className="ai-steps" role="status" aria-live="polite">
      {list.map((step, i) => i < list.length - 1 ? (
        <span key={step + i} className="ai-step"><CheckCircle2 className="size-3.5" weight="bold" />{step.replace(/…$/, "")}</span>
      ) : (
        <span key={step + i} className="ai-step"><span className="ai-step-dot" aria-hidden /><span className="ai-thinking-text font-medium">{step}</span>{seconds >= 2 && <span className="ai-step-time">{seconds}s</span>}</span>
      ))}
    </div>
  );
}


export function AgentLauncher() {
  const applyActions = useApplyAgentActions();
  const { assignments } = useAssignments();
  const starters = useMemo(() => startersFor(assignments), [assignments]);
  const [open, setOpen] = useState(false);
  useUiEvent("assistant", () => setOpen(true));
  const [messages, setMessages] = useState<AgentChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [orbState, setOrbState] = useState<OrbState>("idle");
  const [inputFocused, setInputFocused] = useState(false);
  const [launcherHover, setLauncherHover] = useState(false);
  const responseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // A teacher message waiting on the student's yes (see agent-stream).
  const pendingDraft = useRef<PendingDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Files attached in this chat: their text (or a shrunken picture) stays in
  // this tab and goes with each question. Never saved anywhere.
  const [files, setFiles] = useState<ChatFile[]>([]);
  const [reading, setReading] = useState<string[]>([]);
  const [dropping, setDropping] = useState(false);
  const [sentIds, setSentIds] = useState<string[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  // The assignment this chat was opened from ("Ask Docket about this").
  const focusId = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // While a window (an assignment, a dialog) is open, the assistant steps
  // aside instead of floating over it and fighting it for clicks — then
  // comes back exactly as it was when the window closes.
  const windowOpen = useSyncExternalStore(
    (cb) => {
      const mo = new MutationObserver(cb);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-dialog-open"] });
      return () => mo.disconnect();
    },
    () => document.documentElement.hasAttribute("data-dialog-open"),
    () => false
  );

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 150);
  }, [open]);

  useEffect(() => () => {
    if (responseTimer.current) clearTimeout(responseTimer.current);
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);
  // Coming back after stepping aside: land on the latest message.
  const shownNow = open && !windowOpen;
  useEffect(() => {
    if (shownNow) requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }));
  }, [shownNow]);

  useEffect(() => {
    if (!shownNow) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        setOpen(false);
        document.querySelector<HTMLButtonElement>('[data-tour="assistant"]')?.focus();
      }
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [shownNow]);

  function openAssignment(id: string) {
    openAssignmentWindow(id);
  }

  const [liveText, setLiveText] = useState("");
  const [steps, setSteps] = useState<string[]>([]);
  const smooth = useSmoothText(liveText);
  // The sheet's height follows its content with a CSS transition (never a
  // transform, which stretched the text), capped by the scroll area.
  const contentRef = useRef<HTMLDivElement>(null);
  const [sheetHeight, setSheetHeight] = useState(0);
  const hasChat = messages.length > 0;
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const max = Math.min(window.innerHeight * 0.62, 620);
      const full = el.scrollHeight + 40;
      setSheetHeight(Math.min(full, max));
      // Once the answer outgrows the sheet, stay on the newest line (unless
      // the student scrolled up to read). Before that the sheet just grows;
      // scrolling while it grew made everything jump up and back.
      const list = listRef.current;
      if (full > max && list && list.scrollHeight - list.scrollTop - list.clientHeight < 120) list.scrollTop = list.scrollHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasChat, shownNow]);
  const [startedAt, setStartedAt] = useState(0);

  async function attach(list: FileList | File[]) {
    const incoming = [...list];
    if (!incoming.length) return;
    const { prepareChatFile } = await import("@/lib/material/upload-client");
    let current = { count: files.length + reading.length, images: files.filter((f) => f.kind === "image").length };
    for (const file of incoming) {
      setReading((r) => [...r, file.name]);
      try {
        const ready = await prepareChatFile(file, current);
        current = { count: current.count + 1, images: current.images + (ready.kind === "image" ? 1 : 0) };
        setFiles((f) => [...f, ready]);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : `Docket couldn't read ${file.name}.`);
      } finally {
        setReading((r) => { const i = r.indexOf(file.name); return i < 0 ? r : [...r.slice(0, i), ...r.slice(i + 1)]; });
      }
    }
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function startOver() {
    setMessages([]);
    setError(null);
    pendingDraft.current = null;
    focusId.current = null;
    setFiles([]);
    setSentIds([]);
  }

  async function send(text: string, opts?: { fresh?: boolean; focusId?: string }) {
    const newFiles = files.filter((f) => !sentIds.includes(f.id));
    const trimmed = text.trim() || (newFiles.length ? "Help me with what I attached." : "");
    if (!trimmed || loading || reading.length) return;
    setError(null);
    // "Ask Docket about this" from an assignment starts its own chat.
    const base = opts?.fresh ? [] : messages;
    if (opts?.fresh) {
      pendingDraft.current = null;
      setFiles([]);
      setSentIds([]);
    }
    if (opts?.focusId) focusId.current = opts.focusId;
    const chatFiles = opts?.fresh ? [] : files;
    const firstSeen = opts?.fresh ? [] : newFiles;
    const nextHistory = [...base, { role: "user" as const, content: trimmed, ...(firstSeen.length ? { files: firstSeen.map((f) => f.name) } : {}) }];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);
    setOrbState("thinking");
    if (responseTimer.current) clearTimeout(responseTimer.current);
    try {
      setLiveText("");
      setSteps([]);
      setStartedAt(Date.now());
      const data = await askAgent(
        { messages: nextHistory.map((m) => ({ role: m.role, content: m.content })), page: window.location.pathname + window.location.search, pendingDraft: pendingDraft.current, files: chatFiles, focusAssignmentId: focusId.current },
        { onStatus: (t) => { setSteps((cur) => cur.at(-1) === t ? cur : [...cur, t]); }, onText: setLiveText },
      ) as { reply: string; actions?: string[]; clientActions?: ClientAction[]; suggestions?: AgentSuggestion[]; pendingActions?: PendingAction[]; pendingDraft?: PendingDraft | null; sources?: MaterialReport };
      pendingDraft.current = data.pendingDraft ?? null;
      if (firstSeen.length) setSentIds((cur) => [...cur, ...firstSeen.map((f) => f.id)]);
      // What it read: files attached with this question, then the
      // assignment's own files and links.
      const sourcesLine = materialLine(mergeReports({ read: firstSeen.map((f) => ({ label: f.name, kind: "upload" as const })), skipped: [] }, data.sources));
      // Let the typing finish on the final text before it becomes the
      // message, so the answer never jumps when streaming ends.
      const streamed = !!smooth.length.current;
      if (streamed) {
        setLiveText(data.reply);
        await new Promise<void>((resolve) => {
          const started = Date.now();
          const check = () => (smooth.length.current.length >= data.reply.length || Date.now() - started > 2000 ? resolve() : requestAnimationFrame(check));
          requestAnimationFrame(check);
        });
      }
      setLiveText("");
      const clientActions: ClientAction[] = data.clientActions ?? [];
      // Assignments it pulled up: one opens right away; several become cards
      // to tap (opening them all at once only ever showed the last one).
      const opens = clientActions
        .filter((a): a is { type: "navigate"; path: string } => a.type === "navigate" && a.path.startsWith("?assignment="))
        .map((a) => a.path.slice("?assignment=".length));
      const otherActions = (data.actions as string[] | undefined)?.filter((a) => !(opens.length && a.startsWith("Opened "))) ?? [];
      const links = clientActions
        .filter((a): a is { type: "open_url"; url: string; title?: string } => a.type === "open_url")
        .map((a) => ({ url: a.url, title: a.title }));
      setMessages((cur) => [...cur, { role: "assistant", content: data.reply, streamed, actions: otherActions, opens, links, suggestions: data.suggestions ?? [], pending: data.pendingActions ?? [], sourcesLine }]);
      // Did something (checked off, added, opened…): the orb celebrates.
      setOrbState(data.actions?.length ? "done" : "responding");
      responseTimer.current = setTimeout(() => setOrbState("idle"), 1600);
      if ((data.actions?.length ?? 0) > 0) {
        globalMutate("/api/assignments");
        globalMutate("/api/tasks");
        globalMutate("/api/notes");
        globalMutate("/api/auth/me");
        for (const k of ["/api/events", "/api/calendar/hidden", "/api/inbox", "/api/lists", "/api/courses", "/api/flashcards"]) globalMutate(k);
      }
      applyActions(clientActions);
      if (opens.length === 1) setTimeout(() => openAssignment(opens[0]), 350);
    } catch (err) {
      setOrbState("error");
      responseTimer.current = setTimeout(() => setOrbState("idle"), 1200);
      setError(err instanceof Error ? err.message : "Something went wrong");
      setMessages((cur) => cur.slice(0, -1));
      setInput(trimmed);
      setLiveText("");
    } finally {
      setLoading(false);
    }
  }

  // Search and "Ask Docket about this" hand questions over here, so there's
  // one assistant in one place.
  useAskEvent((text, context?: AskContext) => { setOpen(true); void send(text, context?.assignmentId ? { fresh: true, focusId: context.assignmentId } : undefined); });

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  }

  const shown = shownNow;
  const empty = messages.length === 0 && !error;
  const canSend = !loading && !reading.length && (!!input.trim() || files.some((f) => !sentIds.includes(f.id)));
  const lastAsk = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const deep = !!lastAsk && studyTier(lastAsk) === "deep";
  // At rest the orb perks up while you're about to talk to it.
  const launcherHidden = open || windowOpen;
  const liveOrb: OrbState = orbState !== "idle" ? orbState : launcherHover || (open && (inputFocused || !!input.trim())) ? "listening" : "idle";

  return (
    <>
      {shown && loading && !liveText && <span className="ai-screen-glow" aria-hidden />}
      <AnimatePresence>
        {shown && (
          <motion.div
            key="assistant-scrim"
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            // The blur lands first and the bar follows, so the bar never sits
            // over sharp page text; closing clears both together, quickly.
            exit={{ opacity: 0, transition: { duration: 0.14, ease: [0.23, 1, 0.32, 1] } }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[89] bg-black/10 backdrop-blur-[6px]"
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {shown && (
          <motion.div
            key="assistant"
            data-tour="assistant-panel"
            role="dialog"
            aria-label="Docket assistant"
            aria-modal={false}
            // Drops in from the top like Siri's bar: a quick slide and a
            // slight stretch that settles.
            // Opacity goes through --ask-o to each glass piece (see
            // globals.css): fading this wrapper would turn off their blur.
            initial={{ "--ask-o": 0, y: -18, scaleX: 0.92 } as never}
            animate={{ "--ask-o": 1, y: 0, scaleX: 1 } as never}
            exit={{ "--ask-o": 0, y: -8, scaleX: 0.97, transition: { duration: 0.12, ease: [0.23, 1, 0.32, 1] } } as never}
            transition={{ type: "spring", stiffness: 420, damping: 32, delay: 0.06, "--ask-o": { duration: 0.14, ease: "easeOut", delay: 0.06 } } as never}
            style={{ transformOrigin: "50% 0%" }}
            onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDropping(true); } }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false); }}
            onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); setDropping(false); void attach(e.dataTransfer.files); }}
            className={cn("ask-wrap fixed inset-x-3 top-[calc(env(safe-area-inset-top)+10px)] z-[90] mx-auto flex max-h-[calc(100dvh-var(--tabbar-clear)-90px)] w-auto max-w-[720px] flex-col gap-2.5 md:top-[7vh] md:max-h-[84dvh]", loading && "is-thinking", dropping && "is-dropping")}
          >
            {/* The bar: dark glass, the orb inside it, the question in large type. */}
            <div className="ask-bar">
              <span className="ask-bar-light" aria-hidden />
              <span className="ask-bar-orb"><LivingOrb state={liveOrb} className="size-9" /></span>
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={() => setInputFocused(true)}
                onBlur={() => setInputFocused(false)}
                rows={1}
                placeholder={dropping ? "Drop to attach" : files.length && empty ? "Ask about your file" : empty ? "Ask Docket anything" : "Ask a follow-up"}
                data-gramm="false"
                data-gramm_editor="false"
                data-enable-grammarly="false"
                aria-label="Message Docket"
                className="ask-bar-input field-sizing-content"
              />
              {/* Attach a file: PDF, Word, PowerPoint, text or a picture. */}
              <input ref={fileInput} type="file" multiple accept={UPLOAD_ACCEPT} className="hidden" tabIndex={-1} onChange={(e) => { if (e.target.files) void attach(e.target.files); e.target.value = ""; }} />
              <button type="button" onClick={() => fileInput.current?.click()} className="ask-bar-btn" aria-label="Attach a file" title="Attach a file (PDF, Word, PowerPoint, text or a picture)">
                <Paperclip className="size-[18px]" />
              </button>
              <motion.button
                type="button"
                onClick={() => send(input)}
                disabled={!canSend}
                animate={{ scale: canSend ? 1 : 0.85, opacity: canSend ? 1 : 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                className="ask-bar-send"
                aria-label="Send"
              >
                <ArrowUp className="size-4" strokeWidth={2.6} />
              </motion.button>
            </div>

            {/* Files in this chat, and ones still being read. */}
            {(files.length > 0 || reading.length > 0) && (
              <div className="ask-files" aria-label="Attached files">
                {files.map((f) => (
                  <span key={f.id} className="ask-file">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL, never fetched */}
                    {f.kind === "image" ? <img src={f.dataUrl} alt="" className="ask-file-thumb" /> : <FileText className="size-4 shrink-0" />}
                    <span className="min-w-0 truncate">{f.name}</span>
                    {f.kind === "text" && f.truncated && <span className="shrink-0 text-foreground-subtle" title="Only the first part of a long file is used">· first part</span>}
                    <button type="button" disabled={loading} onClick={() => { setFiles((cur) => cur.filter((x) => x.id !== f.id)); setSentIds((cur) => cur.filter((x) => x !== f.id)); }} aria-label={`Remove ${f.name}`} className="ask-file-x"><X className="size-3" /></button>
                  </span>
                ))}
                {reading.map((name, i) => (
                  <span key={`r-${i}-${name}`} className="ask-file is-reading" role="status"><span className="ask-file-dot" aria-hidden /><span className="min-w-0 truncate">Reading {name}…</span></span>
                ))}
              </div>
            )}

            {/* Below the bar: starters, or the conversation. Whichever leaves
                fades out at once on its own glass (its own opacity keeps its
                blur), instead of holding fully visible over the other through a
                slow spring and then vanishing (the New chat flash). */}
            <AnimatePresence initial={false} mode="popLayout">
              {empty ? (
                // One aligned list of starters (like Spotlight's suggestions),
                // instead of chips wrapping into uneven centered rows.
                <motion.div key="starters" initial={{ y: -6 }} animate={{ y: 0 }} exit={{ "--ask-o": 0, transition: { duration: 0.1, ease: "easeOut" } } as never} transition={{ duration: 0.22, ease: CALM_EASE }} className="ask-starters ask-starters-list">
                  {starters.map((sg) => (
                    <button key={sg.text} type="button" onClick={() => send(sg.prompt ?? sg.text)} className="ask-starter">
                      <sg.icon className="ask-starter-icon size-4" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold text-foreground">{sg.text}</span>
                        <span className="block truncate text-[12px] text-foreground-muted">{sg.hint}</span>
                      </span>
                    </button>
                  ))}
                </motion.div>
              ) : (
                <motion.div key="sheet" initial={{ y: -10, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ "--ask-o": 0, transition: { duration: 0.1, ease: "easeOut" } } as never} transition={{ type: "spring", stiffness: 380, damping: 34 }} style={{ transformOrigin: "50% 0%" }} className="ask-sheet">
                  <div ref={listRef} className="ask-sheet-scroll" style={{ height: sheetHeight || undefined }}>
                    <div ref={contentRef} className="flex flex-col gap-5">
                      <div className="flex items-center justify-between gap-2 text-[12px] font-medium text-foreground-subtle">
                        {lastAsk ? <span className={cn("ai-tier", deep && "is-deep")} title={deep ? "Study help uses Docket's deeper model" : "Quick answers use Docket's fastest model"}>{deep ? <GraduationCap className="size-3.5" /> : <Zap className="size-3.5" />}{deep ? "Deep" : "Fast"}</span> : <span />}
                        {/* Starting over is a labeled action, not a bare icon in the bar. */}
                        <button type="button" disabled={loading} onClick={() => { startOver(); requestAnimationFrame(() => inputRef.current?.focus()); }} className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground disabled:opacity-40">
                          <SquarePen className="size-3.5" /> New chat
                        </button>
                      </div>
                      {messages.map((m, i) => (
                        <motion.div
                          key={i}
                          initial={m.streamed ? false : { opacity: 0, transform: "translateY(4px)" }}
                          animate={{ opacity: 1, transform: "translateY(0)" }}
                          transition={{ ...CALM_TRANSITION }}
                          style={{ transformOrigin: m.role === "user" ? "bottom right" : "bottom left" }}
                          className={cn("flex gap-2.5", m.role === "user" ? "justify-end" : "justify-start")}
                        >
                          {m.role === "assistant" && <LivingOrb state={i === messages.length - 1 && (orbState === "responding" || orbState === "done") ? orbState : "idle"} still={i !== messages.length - 1} className="mt-0.5 size-6" />}
                          {m.role === "user" ? (
                            <div className="flex max-w-[80%] flex-col items-end gap-1">
                              <div className="ask-you">
                                <ChatMessageText text={m.content} />
                              </div>
                              {m.files && m.files.length > 0 && <span className="flex items-center gap-1 text-[12px] text-foreground-subtle"><Paperclip className="size-3" />{m.files.join(", ")}</span>}
                              {crisisSignal(m.content) && <CrisisCard className="mt-1 w-[min(340px,72vw)]" />}
                            </div>
                          ) : (
                            // Assistant replies read like a document, not a bubble.
                            <div className={cn("min-w-0 flex-1 pt-0.5 text-[15px] leading-relaxed text-foreground")}>
                              <ChatMessageText text={m.content} />
                              {m.sourcesLine && <p className="mt-2 text-[12px] leading-snug text-foreground-subtle">{m.sourcesLine}</p>}
                              {m.pending && m.pending.length > 0 && <ApprovalCards items={m.pending} />}
                              {m.suggestions && m.suggestions.length > 0 && <AgentSuggestions items={m.suggestions} />}
                              {m.opens && m.opens.length > 0 && (
                                <div className="mt-3 flex flex-col gap-1.5">
                                  {m.opens.map((id) => {
                                    const a = assignments.find((x) => x.id === id);
                                    if (!a) return null;
                                    return (
                                      <motion.button
                                        key={id}
                                        initial={false}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
                                        onClick={() => openAssignment(id)}
                                        className="glass-control group flex items-center gap-3 rounded-[16px] px-3 py-2.5 text-left transition-[filter,transform,scale] duration-200 hover:brightness-[1.04] active:scale-[0.98]"
                                      >
                                        <span className="h-8 w-[3px] shrink-0 rounded-full" style={{ background: a.course.color }} />
                                        <span className="min-w-0 flex-1">
                                          <span className="block truncate text-[14px] font-semibold text-foreground">{a.name}</span>
                                          <span className="block truncate text-[12px] text-foreground-muted">
                                            {a.course.courseCode ?? a.course.name}
                                            {a.dueAt ? ` · due ${DateTime.fromISO(a.dueAt).toFormat("ccc, LLL d")}` : ""}
                                          </span>
                                        </span>
                                        <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-semibold text-accent transition-colors group-hover:bg-accent group-hover:text-accent-foreground">Open</span>
                                      </motion.button>
                                    );
                                  })}
                                </div>
                              )}
                              {m.links && m.links.length > 0 && (
                                <div className="mt-3 flex flex-col gap-1.5">
                                  {m.links.map((l) => (
                                    <motion.a
                                      key={l.url}
                                      href={l.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      initial={false}
                                      animate={{ opacity: 1, y: 0 }}
                                      transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
                                      className="glass-control group flex items-center gap-3 rounded-[16px] px-3 py-2.5 text-left transition-[filter,transform,scale] duration-200 hover:brightness-[1.04] active:scale-[0.98]"
                                    >
                                      <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[14px] font-semibold text-foreground">{l.title || "Link"}</span>
                                        <span className="block truncate text-[12px] text-foreground-muted">{l.url.replace(/^https?:\/\//, "").slice(0, 60)}</span>
                                      </span>
                                      <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-semibold text-accent transition-colors group-hover:bg-accent group-hover:text-accent-foreground">Open ↗</span>
                                    </motion.a>
                                  ))}
                                </div>
                              )}
                              {m.actions && m.actions.length > 0 && (
                                <div className="mt-2.5 flex flex-wrap gap-1.5">
                                  {m.actions.map((a, ai) => (
                                    <motion.span
                                      key={ai}
                                      initial={false}
                                      animate={{ opacity: 1, scale: 1 }}
                                      transition={{ ...CALM_TRANSITION, delay: 0.15 + ai * 0.06 }}
                                      className="inline-flex items-center gap-1.5 rounded-full bg-success/12 px-2.5 py-1 text-[12px] font-medium text-success"
                                    >
                                      <CheckCircle2 className="size-3 shrink-0" weight="bold" /> {a}
                                    </motion.span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </motion.div>
                      ))}
                      <AnimatePresence initial={false}>
                        {loading && (
                          <motion.div
                            key="thinking"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            // Hands over to the finished message in the same frame:
                            // a fading copy left the answer on screen twice.
                            exit={{ opacity: 0, transition: { duration: 0 } }}
                            transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
                            // Same orb size and gap as a finished reply, so the
                            // hand-off doesn't shift the text sideways.
                            className="flex items-start gap-2.5"
                          >
                            <LivingOrb state={liveText ? "responding" : "thinking"} className="ask-think-orb mt-0.5 size-6 shrink-0" />
                            {liveText ? (
                              // The reply as it's written; the finished message replaces it.
                              <div className="min-h-[76px] min-w-0 flex-1 pt-0.5 text-[15px] leading-relaxed text-foreground"><ChatMessageText text={settleStreaming(smooth.shown)} /></div>
                            ) : (
                              // Thinking: the live step on top, then light sweeping
                              // through lines where the answer will be.
                              <div className="min-w-0 flex-1 pt-1">
                                <ThinkingSteps steps={steps} startedAt={startedAt} />
                                <div className="ask-lines" aria-hidden><i /><i /><i /></div>
                              </div>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                      {error && <div role="status" className="rounded-2xl bg-surface-2/80 px-3.5 py-3 text-[13px] leading-relaxed text-foreground-muted"><p>{error}</p><p className="mt-1 text-[12px] text-foreground-subtle">Your message is saved below.</p></div>}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <p className="ask-hints" aria-hidden><span><kbd>↵</kbd> send</span><span><kbd>⇧↵</kbd> new line</span><span className="ml-auto"><kbd>esc</kbd> close</span></p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* The corner orb opens the bar. It stays mounted and only fades:
          rebuilding it each time the bar closed showed its blank glass (a
          pale disc) for a few frames before the light was drawn again. */}
      <motion.button
        key="launcher"
        initial={false}
        animate={launcherHidden ? { opacity: 0, scale: 0.8, transitionEnd: { visibility: "hidden" } } : { opacity: 1, scale: 1, visibility: "visible" }}
        onClick={() => setOpen(true)}
        data-tour="assistant"
        onHoverStart={() => setLauncherHover(true)}
        onHoverEnd={() => setLauncherHover(false)}
        whileHover={launcherHidden ? undefined : { scale: 1.05 }}
        whileTap={launcherHidden ? undefined : { scale: 0.92 }}
        transition={launcherHidden ? { duration: 0.15, ease: [0.4, 0, 1, 1] } : { type: "spring", stiffness: 420, damping: 30 }}
        tabIndex={launcherHidden ? -1 : undefined}
        aria-hidden={launcherHidden || undefined}
        className={cn("agent-launcher group fixed bottom-[calc(var(--tabbar-clear)+12px)] right-3 z-[90] block size-14 rounded-full lg:bottom-6 lg:right-6", loading && "is-thinking", launcherHidden && "pointer-events-none")}
        aria-label="Ask Docket"
      >
        <LivingOrb state={launcherHidden ? "idle" : liveOrb} className="size-14" />
      </motion.button>
    </>
  );
}
