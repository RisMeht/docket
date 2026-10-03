"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DateTime } from "luxon";
import { useRouter } from "next/navigation";
import { mutate as globalMutate } from "swr";
import { motion, AnimatePresence } from "framer-motion";
import { MessageSquare, X, ArrowUp, CheckCircle2, Target, CheckCheck, ListPlus, SquarePen } from "@/components/icons";
import { useMe, useAssignments } from "@/lib/hooks";
import { useUiEvent } from "@/lib/ui-bus";
import { useApplyAgentActions, type ClientAction } from "@/lib/agent-actions";
import { ChatMessageText } from "@/components/agent/chat-text";
import { cn } from "@/lib/utils";

interface AgentChatMessage {
  role: "user" | "assistant";
  content: string;
  actions?: string[];
  /** Assignments this reply pulled up, shown as cards to open. */
  opens?: string[];
}

const SUGGESTIONS = [
  { text: "What should I focus on today?", icon: Target },
  { text: "Mark my oldest missing assignment done", icon: CheckCheck },
  { text: "Add a task: buy new backpack", icon: ListPlus },
];

/** The assistant's mark: a small solid tile with a chat glyph — plain,
 * like a contact photo, rather than a glowing "AI" orb. */
function AssistantMark({ className }: { className?: string }) {
  return (
    <span
      className={cn("flex shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-foreground text-background", className)}
      aria-hidden="true"
    >
      <MessageSquare className="size-[55%]" weight="fill" />
    </span>
  );
}

export function AgentLauncher() {
  const router = useRouter();
  const applyActions = useApplyAgentActions();
  const { data: me } = useMe();
  const { assignments } = useAssignments();
  const firstName = me?.user?.name?.split(" ")[0];
  const [open, setOpen] = useState(false);
  useUiEvent("assistant", () => setOpen(true));
  const [messages, setMessages] = useState<AgentChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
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

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);
  // Coming back after stepping aside: land on the latest message.
  const shownNow = open && !windowOpen;
  useEffect(() => {
    if (shownNow) requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }));
  }, [shownNow]);

  function openAssignment(id: string) {
    router.push(`${window.location.pathname}?assignment=${id}`, { scroll: false });
  }

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setError(null);
    const nextHistory = [...messages, { role: "user" as const, content: trimmed }];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/ai/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextHistory.map((m) => ({ role: m.role, content: m.content })) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      const clientActions: ClientAction[] = data.clientActions ?? [];
      // Assignments it pulled up: one opens right away; several become cards
      // to tap (opening them all at once only ever showed the last one).
      const opens = clientActions
        .filter((a): a is { type: "navigate"; path: string } => a.type === "navigate" && a.path.startsWith("?assignment="))
        .map((a) => a.path.slice("?assignment=".length));
      const otherActions = (data.actions as string[] | undefined)?.filter((a) => !(opens.length && a.startsWith("Opened "))) ?? [];
      setMessages((cur) => [...cur, { role: "assistant", content: data.reply, actions: otherActions, opens }]);
      if (data.actions?.length > 0) {
        globalMutate("/api/assignments");
        globalMutate("/api/tasks");
        globalMutate("/api/notes");
        globalMutate("/api/auth/me");
      }
      applyActions(clientActions);
      if (opens.length === 1) setTimeout(() => openAssignment(opens[0]), 350);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setMessages((cur) => cur.slice(0, -1));
      setInput(trimmed);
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

  return (
    <>
      <AnimatePresence>
        {shown && (
          <motion.div
            key="assistant"
            initial={{ opacity: 0, y: 18, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.94, transition: { duration: 0.22, ease: [0.4, 0, 0.6, 1] } }}
            transition={{ type: "spring", stiffness: 340, damping: 30, mass: 0.9 }}
            style={{ transformOrigin: "bottom right" }}
            className="fixed bottom-48 right-4 z-[90] h-[min(640px,calc(100dvh-200px))] w-[420px] max-w-[calc(100vw-32px)] md:bottom-24 md:right-6 md:h-[min(640px,calc(100dvh-140px))]"
          >
            <div data-tour="assistant-panel" className="glass assistant-surface relative flex h-full flex-col overflow-hidden rounded-[var(--radius-xl)]">
              <header className="flex shrink-0 items-center gap-2.5 border-b border-border px-4 py-3">
                <AssistantMark className="size-8" />
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-semibold leading-tight text-foreground">Assistant</p>
                  <p className="relative h-4 overflow-hidden whitespace-nowrap text-[11.5px] text-foreground-subtle">
                    <span className={cn("absolute inset-0 transition-[opacity,transform] duration-300", loading ? "-translate-y-2 opacity-0" : "opacity-100")}>Knows your classes and assignments</span>
                    <span className={cn("absolute inset-0 transition-[opacity,transform] duration-300", loading ? "opacity-100" : "translate-y-2 opacity-0")}>Working on it…</span>
                  </p>
                </div>
                <AnimatePresence initial={false}>
                  {messages.length > 0 && (
                    <motion.button
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      onClick={() => {
                        setMessages([]);
                        setError(null);
                      }}
                      title="New chat"
                      aria-label="New chat"
                      className="flex size-8 items-center justify-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground"
                    >
                      <SquarePen className="size-4" />
                    </motion.button>
                  )}
                </AnimatePresence>
                <button
                  onClick={() => setOpen(false)}
                  className="flex size-8 items-center justify-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground"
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
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className="flex h-full flex-col justify-end gap-5 pb-1 pt-6"
                    >
                      <div className="flex flex-col items-center gap-4 text-center">
                        <AssistantMark className="size-12 rounded-[var(--radius-md)]" />
                        <div>
                          <p className="text-[19px] font-semibold tracking-tight text-foreground">Hi{firstName ? ` ${firstName}` : ""}, how can I help?</p>
                          <p className="mt-1 text-[13px] leading-relaxed text-foreground-muted">Ask about what&apos;s due, mark things done, add tasks or notes, or open an assignment.</p>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {SUGGESTIONS.map((sg, i) => (
                          <motion.button
                            key={sg.text}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.36, delay: 0.08 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                            onClick={() => send(sg.text)}
                            className="group flex items-center gap-3 rounded-[var(--radius-md)] border border-border bg-surface/50 px-3.5 py-2.5 text-left text-[13.5px] font-medium text-foreground transition-[background-color,transform] duration-200 hover:bg-overlay-hover active:scale-[0.98]"
                          >
                            <span className="flex size-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-overlay-hover text-foreground-muted">
                              <sg.icon className="size-3.5" />
                            </span>
                            <span className="flex-1">{sg.text}</span>
                            <ArrowUp className="size-3.5 rotate-45 text-foreground-subtle transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </motion.button>
                        ))}
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div key="chat" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} className="flex flex-col gap-4 pt-4">
                      {messages.map((m, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, y: 12, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ type: "spring", stiffness: 380, damping: 32 }}
                          style={{ transformOrigin: m.role === "user" ? "bottom right" : "bottom left" }}
                          className={cn("flex gap-2.5", m.role === "user" ? "justify-end" : "justify-start")}
                        >
                          {m.role === "assistant" && <AssistantMark className="mt-0.5 size-6" />}
                          {m.role === "user" ? (
                            <div className="glass-tint max-w-[82%] rounded-[14px] rounded-br-[4px] px-3.5 py-2 text-[14px] leading-relaxed text-accent-foreground">
                              <ChatMessageText text={m.content} />
                            </div>
                          ) : (
                            // Assistant replies read like a document, not a bubble.
                            <div className="min-w-0 flex-1 pt-0.5 text-[14px] leading-relaxed text-foreground">
                              <ChatMessageText text={m.content} />
                              {m.opens && m.opens.length > 0 && (
                                <div className="mt-3 flex flex-col gap-1.5">
                                  {m.opens.map((id, oi) => {
                                    const a = assignments.find((x) => x.id === id);
                                    if (!a) return null;
                                    return (
                                      <motion.button
                                        key={id}
                                        initial={{ opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.32, delay: 0.12 + oi * 0.06, ease: [0.22, 1, 0.36, 1] }}
                                        onClick={() => openAssignment(id)}
                                        className="group flex items-center gap-3 rounded-[14px] border border-border bg-surface/60 px-3 py-2.5 text-left transition-[background-color,transform] duration-200 hover:bg-overlay-hover active:scale-[0.98]"
                                      >
                                        <span className="h-8 w-[3px] shrink-0 rounded-full" style={{ background: a.course.color }} />
                                        <span className="min-w-0 flex-1">
                                          <span className="block truncate text-[13.5px] font-semibold text-foreground">{a.name}</span>
                                          <span className="block truncate text-[12px] text-foreground-muted">
                                            {a.course.courseCode ?? a.course.name}
                                            {a.dueAt ? ` · due ${DateTime.fromISO(a.dueAt).toFormat("ccc, LLL d")}` : ""}
                                          </span>
                                        </span>
                                        <span className="shrink-0 rounded-[var(--radius-pill)] bg-accent-soft px-2.5 py-1 text-[11.5px] font-semibold text-accent transition-colors group-hover:bg-accent group-hover:text-accent-foreground">Open</span>
                                      </motion.button>
                                    );
                                  })}
                                </div>
                              )}
                              {m.actions && m.actions.length > 0 && (
                                <div className="mt-2.5 flex flex-wrap gap-1.5">
                                  {m.actions.map((a, ai) => (
                                    <span key={ai} className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] bg-success/12 px-2.5 py-1 text-[11.5px] font-medium text-success">
                                      <CheckCircle2 className="size-3 shrink-0" /> {a}
                                    </span>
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
                            exit={{ opacity: 0, height: 0, marginTop: -16 }}
                            transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
                            className="flex items-center gap-2.5 overflow-hidden"
                          >
                            <AssistantMark className="size-6" />
                            <span className="flex gap-1" aria-hidden="true">
                              {[0, 1, 2].map((d) => (
                                <span key={d} className="ai-dot size-1.5 rounded-full bg-foreground-subtle" style={{ animationDelay: `${d * 140}ms` }} />
                              ))}
                            </span>
                            <span className="text-[12.5px] font-medium text-foreground-muted">Thinking</span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                      {error && <p className="px-1 text-[12px] text-danger">{error}</p>}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="shrink-0 border-t border-border p-3">
                <div className="glass-field flex items-end gap-2 rounded-[22px] py-1.5 pl-4 pr-1.5 transition-shadow focus-within:shadow-[0_0_0_3px_var(--accent-ring)]">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    rows={1}
                    placeholder="Ask anything…"
                    className="field-sizing-content max-h-28 min-h-6 flex-1 resize-none bg-transparent py-1.5 text-[14px] text-foreground placeholder:text-foreground-subtle focus:outline-none"
                  />
                  <motion.button
                    onClick={() => send(input)}
                    disabled={!input.trim() || loading}
                    animate={{ scale: input.trim() ? 1 : 0.88, opacity: input.trim() && !loading ? 1 : 0.4 }}
                    whileTap={{ scale: 0.85 }}
                    transition={{ type: "spring", stiffness: 500, damping: 28 }}
                    className="glass-tint flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-pill)] text-accent-foreground"
                    aria-label="Send"
                  >
                    <ArrowUp className="size-4" strokeWidth={2.5} />
                  </motion.button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        onClick={() => setOpen((v) => !v)}
        data-tour="assistant"
        whileTap={{ scale: 0.94 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
        className="agent-launcher fixed bottom-28 right-4 z-[90] flex size-12 items-center justify-center rounded-[14px] bg-foreground text-background shadow-[0_2px_6px_rgba(0,0,0,0.18),0_8px_24px_-8px_rgba(0,0,0,0.3)] md:bottom-6 md:right-6"
        aria-label={open ? "Close assistant" : "Open assistant"}
      >
                <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={open ? "close" : "chat"}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex items-center justify-center"
          >
            {open ? <X className="size-5" weight="bold" /> : <MessageSquare className="size-[22px]" weight="fill" />}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </>
  );
}
