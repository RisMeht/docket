"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { mutate as globalMutate } from "swr";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, X, ArrowUp, CheckCircle2, Loader2 } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { ChatMessageText } from "@/components/agent/chat-text";
import { cn } from "@/lib/utils";

interface AgentChatMessage {
  role: "user" | "assistant";
  content: string;
  actions?: string[];
}

type ClientAction = { type: "set_theme"; theme: "light" | "dark" } | { type: "navigate"; path: string };

const SUGGESTIONS = ["What should I focus on today?", "Mark my oldest missing assignment done", "Add a task: buy new backpack"];

export function AgentLauncher() {
  const router = useRouter();
  const { setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AgentChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 150);
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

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
      setMessages((cur) => [...cur, { role: "assistant", content: data.reply, actions: data.actions }]);
      if (data.actions?.length > 0) {
        globalMutate("/api/assignments");
        globalMutate("/api/tasks");
        globalMutate("/api/notes");
        globalMutate("/api/auth/me");
      }
      const clientActions: ClientAction[] = data.clientActions ?? [];
      for (const action of clientActions) {
        if (action.type === "set_theme") setTheme(action.theme);
        if (action.type === "navigate") router.push(action.path);
      }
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

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
            className="fixed bottom-44 right-4 z-[90] flex h-[min(600px,calc(100dvh-200px))] w-[380px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-lg)] md:bottom-24 md:right-6 md:h-[min(600px,calc(100dvh-140px))]"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="flex size-7 items-center justify-center rounded-full bg-accent-soft">
                  <Sparkles className="size-3.5 text-accent" />
                </div>
                <p className="text-[14px] font-semibold text-foreground">Docket Assistant</p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="flex size-7 items-center justify-center rounded-[var(--radius-sm)] text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground"
                aria-label="Close assistant"
              >
                <X className="size-4" />
              </button>
            </div>

            <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4">
              {messages.length === 0 && !error ? (
                <div className="flex h-full flex-col items-center justify-center gap-4 px-2 text-center">
                  <div className="flex size-10 items-center justify-center rounded-full bg-accent-soft">
                    <Sparkles className="size-5 text-accent" />
                  </div>
                  <p className="text-[13px] leading-relaxed text-foreground-muted">
                    Ask me to check what&apos;s due, mark things done, add tasks or notes, or help you think through an
                    assignment.
                  </p>
                  <div className="flex flex-col gap-1.5 self-stretch">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => send(s)}
                        className="rounded-[var(--radius-md)] border border-border bg-surface-2 px-3 py-2 text-left text-[12.5px] text-foreground-muted transition-colors hover:border-border-strong hover:text-foreground"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {messages.map((m, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
                    >
                      <div
                        className={cn(
                          "max-w-[85%] rounded-[var(--radius-lg)] px-3.5 py-2.5 text-[13.5px] leading-relaxed",
                          m.role === "user" ? "bg-accent text-white" : "bg-surface-2 text-foreground"
                        )}
                      >
                        <ChatMessageText text={m.content} />
                        {m.actions && m.actions.length > 0 && (
                          <div className="mt-2 flex flex-col gap-1 border-t border-border/60 pt-2">
                            {m.actions.map((a, ai) => (
                              <div key={ai} className="flex items-center gap-1.5 text-[11.5px] text-success">
                                <CheckCircle2 className="size-3 shrink-0" /> {a}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}
                  {loading && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
                      <div className="flex items-center gap-1.5 rounded-[var(--radius-lg)] bg-surface-2 px-3.5 py-2.5 text-foreground-subtle">
                        <Loader2 className="size-3.5 animate-spin" />
                        <span className="text-[12.5px]">Thinking…</span>
                      </div>
                    </motion.div>
                  )}
                  {error && <p className="px-1 text-[12px] text-danger">{error}</p>}
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-border p-3">
              <div className="flex items-end gap-2 rounded-[var(--radius-lg)] border border-border-strong bg-surface-2 px-3 py-2">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  placeholder="Ask the assistant anything…"
                  className="max-h-24 flex-1 resize-none bg-transparent text-[13.5px] text-foreground placeholder:text-foreground-subtle focus:outline-none"
                />
                <button
                  onClick={() => send(input)}
                  disabled={!input.trim() || loading}
                  className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-white transition-opacity disabled:opacity-40"
                  aria-label="Send"
                >
                  <ArrowUp className="size-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        onClick={() => setOpen((v) => !v)}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        transition={{ type: "spring", stiffness: 320, damping: 24 }}
        className="fixed bottom-24 right-4 z-[90] flex size-14 items-center justify-center rounded-full bg-accent text-white shadow-[var(--shadow-lg)] md:bottom-6 md:right-6"
        aria-label={open ? "Close assistant" : "Open assistant"}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={open ? "close" : "sparkle"}
            initial={{ scale: 0.5, opacity: 0, rotate: -30 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.5, opacity: 0, rotate: 30 }}
            transition={{ duration: 0.25 }}
            className="flex items-center justify-center"
          >
            {open ? <X className="size-5" /> : <Sparkles className="size-5" />}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </>
  );
}
