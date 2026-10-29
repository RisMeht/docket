"use client";
import { MOTION, CALM_EASE, CALM_TRANSITION } from "@/lib/motion";

import { openAssignment as openAssignmentWindow } from "@/lib/open-item";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DateTime } from "luxon";
import { mutate as globalMutate } from "swr";
import { motion, AnimatePresence } from "framer-motion";
import { X, ArrowUp, CheckCircle2, Target, CheckCheck, ListPlus, SquarePen, CalendarDays, Sparkles, Zap } from "@/components/icons";
import { useMe, useAssignments } from "@/lib/hooks";
import { useAskEvent, useUiEvent } from "@/lib/ui-bus";
import { studyTier } from "@/lib/ai-tier";
import { useApplyAgentActions, type ClientAction } from "@/lib/agent-actions";
import { ChatMessageText } from "@/components/agent/chat-text";
import { AgentSuggestions, type AgentSuggestion } from "@/components/agent/agent-suggestions";
import { askAgent } from "@/lib/agent-stream";
import { settleStreaming } from "@/components/agent/chat-parse";
import { LivingOrb, type OrbState } from "@/components/agent/living-orb";
import { cn } from "@/lib/utils";

interface AgentChatMessage {
  role: "user" | "assistant";
  content: string;
  actions?: string[];
  /** Assignments this reply pulled up, shown as cards to open. */
  opens?: string[];
  links?: { url: string; title?: string }[];
  /** Buttons the assistant offered for a next step. */
  suggestions?: AgentSuggestion[];
}

const SUGGESTIONS = [
  { text: "What should I focus on today?", icon: Target },
  { text: "Make me a study plan for this week", icon: CalendarDays },
  { text: "Give me practice questions for my next quiz", icon: ListPlus },
  { text: "Mark my oldest missing assignment done", icon: CheckCheck },
];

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
  const { data: me } = useMe();
  const { assignments } = useAssignments();
  const firstName = me?.user?.name?.split(" ")[0];
  const [open, setOpen] = useState(false);
  useUiEvent("assistant", () => setOpen(true));
  // Search hands questions over here, so there's one assistant in one place.
  useAskEvent((text) => { setOpen(true); void send(text); });
  const [messages, setMessages] = useState<AgentChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [orbState, setOrbState] = useState<OrbState>("idle");
  const [inputFocused, setInputFocused] = useState(false);
  const [launcherHover, setLauncherHover] = useState(false);
  const responseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [error, setError] = useState<string | null>(null);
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
  const [startedAt, setStartedAt] = useState(0);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setError(null);
    const nextHistory = [...messages, { role: "user" as const, content: trimmed }];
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
        { messages: nextHistory.map((m) => ({ role: m.role, content: m.content })), page: window.location.pathname + window.location.search },
        { onStatus: (t) => { setSteps((cur) => cur.at(-1) === t ? cur : [...cur, t]); }, onText: setLiveText },
      ) as { reply: string; actions?: string[]; clientActions?: ClientAction[]; suggestions?: AgentSuggestion[] };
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
      setMessages((cur) => [...cur, { role: "assistant", content: data.reply, actions: otherActions, opens, links, suggestions: data.suggestions ?? [] }]);
      // Did something (checked off, added, opened…): the orb celebrates.
      setOrbState(data.actions?.length ? "done" : "responding");
      responseTimer.current = setTimeout(() => setOrbState("idle"), 1600);
      if ((data.actions?.length ?? 0) > 0) {
        globalMutate("/api/assignments");
        globalMutate("/api/tasks");
        globalMutate("/api/notes");
        globalMutate("/api/auth/me");
        for (const k of ["/api/events", "/api/calendar/hidden", "/api/inbox", "/api/lists", "/api/courses"]) globalMutate(k);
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

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  }

  const shown = shownNow;
  const empty = messages.length === 0 && !error;
  const lastAsk = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const deep = !!lastAsk && studyTier(lastAsk) === "deep";
  // At rest the orb perks up while you're about to talk to it.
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
            exit={{ opacity: 0, transition: { duration: MOTION.exit / 1000 } }}
            transition={{ duration: MOTION.content / 1000 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[89] bg-black/20 backdrop-blur-[3px]"
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {shown && (
          <motion.div
            key="assistant"
            role="dialog"
            aria-label="Docket assistant"
            aria-modal={false}
            initial={{ opacity: 0, transform: "translateY(8px) scale(0.995)" }}
            animate={{ opacity: 1, transform: "translateY(0) scale(1)" }}
            exit={{ opacity: 0, transform: "translateY(8px) scale(0.995)", transition: { duration: MOTION.exit / 1000, ease: CALM_EASE } }}
            transition={{ ...CALM_TRANSITION }}
            style={{ transformOrigin: "50% 0%" }}
            className={cn(
              // Where search opens: centred near the top, a little wider.
              "ai-panel fixed inset-x-2 top-[calc(env(safe-area-inset-top)+0.5rem)] bottom-[calc(var(--tabbar-clear)+80px)] z-[90] md:inset-x-0 md:mx-auto md:top-[9vh] md:bottom-auto md:h-[min(680px,82dvh)] md:w-[min(760px,calc(100vw-3rem))]",
              loading && "is-thinking",
              orbState === "responding" && "is-responding",
              orbState === "done" && "is-done"
            )}
          >
            {/* Apple-Intelligence-style light: a soft halo blooming outside
                the edges and a crisp iridescent rim. Faint at rest; while it
                thinks they flare up and turn. (No filter on any ancestor —
                that's what made the old glow glitch.) */}
            <span className="ai-glow-halo" aria-hidden="true" />
            <span className="ai-glow-ring" aria-hidden="true" />
            <div data-tour="assistant-panel" className="glass assistant-surface relative flex h-full flex-col overflow-hidden rounded-[calc(var(--radius-xl)+4px)]">
              <span className="ai-glow-inner" aria-hidden="true" />
              <header className="flex shrink-0 items-center gap-2.5 px-4 pb-2 pt-3.5">
                {/* The same orb as the corner button, flown up into the window
                    (shared layoutId). It swells while Docket thinks. */}
                {empty ? <span className="block size-9 shrink-0" aria-hidden /> : <motion.span layoutId="docket-orb" animate={{ scale: loading ? 1.16 : 1 }} transition={{ type: "spring", stiffness: 320, damping: 20 }} className="relative block size-9 shrink-0">
                  <LivingOrb state={liveOrb} className="size-9" />
                </motion.span>}
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold leading-tight tracking-[-0.01em] text-foreground">Docket</p>
                  <p className="relative h-4 overflow-hidden whitespace-nowrap text-[12px] text-foreground-subtle">
                    <span className={cn("absolute inset-0 transition-[opacity,transform] duration-300", loading ? "-translate-y-2 opacity-0" : "opacity-100")}>Knows your classes, grades and Canvas</span>
                    <span className={cn("ai-thinking-text absolute inset-0 transition-[opacity,transform] duration-300", loading ? "opacity-100" : "translate-y-2 opacity-0")}>{deep ? "Thinking it through…" : "Thinking…"}</span>
                  </p>
                </div>
                {lastAsk && <span className={cn("ai-tier", deep && "is-deep")} title={deep ? "Study help uses Docket's deeper model" : "Quick answers use Docket's fastest model"}>{deep ? <Sparkles className="size-3.5" /> : <Zap className="size-3.5" />}{deep ? "Deep" : "Fast"}</span>}
                <AnimatePresence initial={false}>
                  {messages.length > 0 && (
                    <motion.button
                      initial={false}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.985 }}
                      onClick={() => {
                        setMessages([]);
                        setError(null);
                      }}
                      title="New chat"
                      aria-label="New chat"
                      className="glass-control flex size-11 shrink-0 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground"
                    >
                      <SquarePen className="size-4" />
                    </motion.button>
                  )}
                </AnimatePresence>
                <button
                  onClick={() => setOpen(false)}
                  className="glass-control flex size-11 shrink-0 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground"
                  aria-label="Close assistant"
                >
                  <X className="size-4" />
                </button>
              </header>

              <div ref={listRef} className="flex-1 overflow-y-auto px-4 pb-4">
                <AnimatePresence mode="wait" initial={false}>
                  {messages.length === 0 && !error ? (
                    <motion.div
                      key="welcome"
                      initial={false}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 1, transition: { duration: 0 } }}
                      transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
                      className="flex h-full flex-col justify-between gap-6 pb-1 pt-4"
                    >
                      <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
                        {/* Lands here when the window opens; the first message
                            sends it up to the header. */}
                        <motion.div layoutId="docket-orb" transition={{ type: "spring", stiffness: 260, damping: 24 }} className="relative size-24">
                          <LivingOrb state={liveOrb} className="size-24" />
                        </motion.div>
                        <div>
                          <motion.p
                            initial={false}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.6, delay: 0.12, ease: CALM_EASE }}
                            className="ai-greeting text-[30px] font-semibold leading-[1.1] tracking-[-0.025em]"
                          >
                            Hi{firstName ? ` ${firstName}` : ""}.
                            <br />
                            What can I do?
                          </motion.p>
                          <motion.p
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: MOTION.content / 1000, delay: 0.3 }}
                            className="mx-auto mt-2.5 max-w-[19rem] text-[13px] leading-relaxed text-foreground-muted"
                          >
                            Ask what&apos;s due, make a study plan, get practice questions, check things off, or open anything.
                          </motion.p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {SUGGESTIONS.map((sg, i) => (
                          <motion.button
                            key={sg.text}
                            initial={false}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: MOTION.content / 1000, delay: 0.25 + i * 0.06, ease: CALM_EASE }}
                            onClick={() => send(sg.text)}
                            className={cn(
                              "glass-control flex flex-col items-start gap-2 rounded-[18px] p-3 text-left text-[13px] font-medium leading-snug text-foreground transition-[filter] duration-200 hover:brightness-[1.04] active:scale-[0.98]",
                              "flex-row items-center"
                            )}
                          >
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] text-accent">
                              <sg.icon className="size-4" />
                            </span>
                            <span className="flex-1">{sg.text}</span>
                          </motion.button>
                        ))}
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div key="chat" initial={false} animate={{ opacity: 1 }} transition={{ duration: MOTION.content / 1000 }} className="flex flex-col gap-5 pt-3">
                      {messages.map((m, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, transform: "translateY(4px)" }}
                          animate={{ opacity: 1, transform: "translateY(0)" }}
                          transition={{ ...CALM_TRANSITION }}
                          style={{ transformOrigin: m.role === "user" ? "bottom right" : "bottom left" }}
                          className={cn("flex gap-2.5", m.role === "user" ? "justify-end" : "justify-start")}
                        >
                          {m.role === "assistant" && <LivingOrb state={i === messages.length - 1 && (orbState === "responding" || orbState === "done") ? orbState : "idle"} still={i !== messages.length - 1} className="mt-0.5 size-6" />}
                          {m.role === "user" ? (
                            <div className="glass-tint max-w-[82%] rounded-[22px] rounded-br-[8px] px-4 py-2.5 text-[14px] leading-relaxed text-accent-foreground">
                              <ChatMessageText text={m.content} />
                            </div>
                          ) : (
                            // Assistant replies read like a document, not a bubble.
                            <div className={cn("min-w-0 flex-1 pt-0.5 text-[15px] leading-relaxed text-foreground")}>
                              <ChatMessageText text={m.content} />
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
                                        className="glass-control group flex items-center gap-3 rounded-[16px] px-3 py-2.5 text-left transition-[filter,transform] duration-200 hover:brightness-[1.04] active:scale-[0.98]"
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
                                      className="glass-control group flex items-center gap-3 rounded-[16px] px-3 py-2.5 text-left transition-[filter,transform] duration-200 hover:brightness-[1.04] active:scale-[0.98]"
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
                            exit={{ opacity: 0, height: 0, marginTop: -20 }}
                            transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
                            className="-mx-3 -my-3 flex items-center gap-2.5 overflow-hidden px-3 py-3"
                          >
                            <LivingOrb state={liveText ? "responding" : "thinking"} className="size-6 shrink-0 self-start" />
                            {liveText ? (
                              // The reply as it's written; the finished message replaces it.
                              <div className="min-w-0 flex-1 pt-0.5 text-[15px] leading-relaxed text-foreground"><ChatMessageText text={settleStreaming(liveText)} /></div>
                            ) : <ThinkingSteps steps={steps} startedAt={startedAt} />}
                          </motion.div>
                        )}
                      </AnimatePresence>
                      {error && <div role="status" className="rounded-2xl bg-surface-2/80 px-3.5 py-3 text-[13px] leading-relaxed text-foreground-muted"><p>{error}</p><p className="mt-1 text-[12px] text-foreground-subtle">Your message is saved below.</p></div>}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="shrink-0 px-3 pb-3 pt-1">
                <div className="ai-composer glass-field flex items-end gap-2 rounded-[24px] py-1.5 pl-4 pr-1.5">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={() => setInputFocused(true)}
                    onBlur={() => setInputFocused(false)}
                    rows={1}
                    placeholder="Ask Docket anything…"
                    aria-label="Message Docket"
                    className="field-sizing-content max-h-28 min-h-6 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-[16px] md:text-[14px] text-foreground placeholder:text-foreground-subtle focus:outline-none"
                  />
                  <motion.button
                    onClick={() => send(input)}
                    disabled={!input.trim() || loading}
                    animate={{ scale: input.trim() ? 1 : 0.88, opacity: input.trim() && !loading ? 1 : 0.4 }}
                    whileTap={{ scale: 0.985 }}
                    transition={{ ...CALM_TRANSITION }}
                    className="glass-tint flex size-8 shrink-0 items-center justify-center rounded-full text-accent-foreground"
                    aria-label="Send"
                  >
                    <ArrowUp className="size-4" strokeWidth={2.5} />
                  </motion.button>
                </div>
                <p className="mt-2 hidden items-center gap-3 px-2 text-[11.5px] text-foreground-subtle md:flex" aria-hidden>
                  <span><kbd className="search-kbd">↵</kbd> send</span>
                  <span><kbd className="search-kbd">⇧↵</kbd> new line</span>
                  <span className="ml-auto"><kbd className="search-kbd">esc</kbd> close</span>
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* The assistant: a living orb. Coloured light swirls inside a glass
          sphere, an iridescent rim turns around it, and the whole thing
          slowly changes shape like a drop of liquid. Hovering wakes it up
          and slides out a label; while it's working the rim spins faster. */}
      {/* The corner orb. Opening the assistant flies it into the window, and
          closing flies it back. */}
      <AnimatePresence initial={false}>
        {!shown && (
        <motion.button
          onClick={() => setOpen(true)}
          data-tour="assistant"
          whileHover="hover"
          onHoverStart={() => setLauncherHover(true)}
          onHoverEnd={() => setLauncherHover(false)}
          whileTap={{ scale: 0.92 }}
          transition={{ ...CALM_TRANSITION }}
          // The button is exactly the orb: the label below is out of flow and
          // can't be tapped, so there's no dead space left of the orb.
          className={cn("agent-launcher group fixed bottom-[calc(var(--tabbar-clear)+12px)] right-3 z-[90] block size-14 rounded-full lg:bottom-6 lg:right-6", loading && "is-thinking", open && "is-open")}
          aria-label="Ask Docket"
        >
          <motion.span
            variants={{ hover: { opacity: 1, x: 0 } }}
            initial={{ opacity: 0, x: 8 }}
            transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
            className="glass-lite pointer-events-none absolute right-full top-1/2 mr-3 hidden -translate-y-1/2 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold text-foreground md:block"
            style={{ position: "absolute" }}
            aria-hidden="true"
          >
            Ask Docket
          </motion.span>
          <motion.span layoutId="docket-orb" variants={{ hover: { scale: 1.04 } }} transition={{ type: "spring", stiffness: 320, damping: 24 }} className="relative block size-14">
            <LivingOrb state={liveOrb} className="size-14" />
          </motion.span>
        </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}
