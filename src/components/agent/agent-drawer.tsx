"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { mutate as globalMutate } from "swr";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, X, ArrowUp, CheckCircle2, Target, CheckCheck, ListPlus } from "lucide-react";
import { useMe } from "@/lib/hooks";
import { useTheme } from "@/components/theme-provider";
import { ChatMessageText } from "@/components/agent/chat-text";
import { cn } from "@/lib/utils";

interface AgentChatMessage {
  role: "user" | "assistant";
  content: string;
  actions?: string[];
}

type ClientAction = { type: "set_theme"; theme: "light" | "dark" } | { type: "navigate"; path: string };

const SUGGESTIONS = [
  { text: "What should I focus on today?", icon: Target },
  { text: "Mark my oldest missing assignment done", icon: CheckCheck },
  { text: "Add a task: buy new backpack", icon: ListPlus },
];

/** Siri-style orb: soft pastel blobs drifting inside a glass circle,
 * blurred together. Only the blobs' transforms animate. */
function SiriOrb({ className }: { className?: string }) {
  return (
    <span className={cn("siri-orb relative", className)} aria-hidden="true">
      <span className="siri-blobs">
        <span className="siri-blob siri-b1" />
        <span className="siri-blob siri-b2" />
        <span className="siri-blob siri-b3" />
        <span className="siri-blob siri-b4" />
      </span>
    </span>
  );
}

export function AgentLauncher() {
  const router = useRouter();
  const { setTheme } = useTheme();
  const { data: me } = useMe();
  const firstName = me?.user?.name?.split(" ")[0];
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
        // "?assignment=…" opens that item over whatever page is showing.
        if (action.type === "navigate") router.push(action.path.startsWith("?") ? `${window.location.pathname}${action.path}` : action.path);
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
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
            style={{ transformOrigin: "bottom right" }}
            className="fixed bottom-48 right-4 z-[90] h-[min(620px,calc(100dvh-200px))] w-[400px] max-w-[calc(100vw-32px)] md:bottom-24 md:right-6 md:h-[min(620px,calc(100dvh-140px))]"
          >
            {/* Always mounted; fades in and out with loading instead of popping. */}
            <div className={cn("siri-halo pointer-events-none absolute -inset-3 -z-10 rounded-[calc(var(--radius-xl)+12px)]", loading && "is-on")} aria-hidden="true">
              <span className="siri-blob siri-b1" />
              <span className="siri-blob siri-b2" />
              <span className="siri-blob siri-b3" />
              <span className="siri-blob siri-b4" />
            </div>
            <div className="glass relative flex h-full flex-col overflow-hidden rounded-[var(--radius-xl)]">
              
              <div className="flex shrink-0 items-center justify-between px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <SiriOrb className="size-8" />
                  <div>
                    <p className="text-[14px] font-semibold leading-tight text-foreground">Docket Assistant</p>
                    <p className="relative h-4 w-48 overflow-hidden whitespace-nowrap text-[11.5px] text-foreground-subtle">
                      <span className={cn("absolute inset-0 transition-[opacity,transform] duration-300", loading ? "-translate-y-2 opacity-0" : "opacity-100")}>Knows your assignments</span>
                      <span className={cn("absolute inset-0 transition-[opacity,transform] duration-300", loading ? "opacity-100" : "translate-y-2 opacity-0")}>Working on it…</span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setOpen(false)}
                  className="glass-control flex size-8 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:text-foreground"
                  aria-label="Close assistant"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div ref={listRef} className="flex-1 overflow-y-auto px-4 pb-4">
                <AnimatePresence mode="wait" initial={false}>
                {messages.length === 0 && !error ? (
                  <motion.div
                    key="welcome"
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    className="flex h-full flex-col items-center justify-center gap-5 px-2 text-center"
                  >
                    <SiriOrb className="siri-orb-lg size-20" />
                    <div>
                      <p className="text-[20px] font-bold tracking-tight text-foreground">
                        Hi{firstName ? ` ${firstName}` : ""}, how can I help?
                      </p>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-foreground-muted">
                        Check what&apos;s due, mark things done, add tasks or notes, or think through an assignment.
                      </p>
                    </div>
                    <div className="flex flex-col gap-2 self-stretch">
                      {SUGGESTIONS.map((sg, i) => (
                        <button
                          key={sg.text}
                          onClick={() => send(sg.text)}
                          style={{ animationDelay: `${120 + i * 70}ms` }}
                          className="ai-suggest glass-control flex items-center gap-2.5 rounded-full px-4 py-2.5 text-left text-[13px] font-medium text-foreground transition-[filter] hover:brightness-[1.04]"
                        >
                          <sg.icon className="size-4 shrink-0 text-accent" />
                          {sg.text}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="chat" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} className="flex flex-col gap-3 pt-1">
                    {messages.map((m, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, y: 10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
                        style={{ transformOrigin: m.role === "user" ? "bottom right" : "bottom left" }}
                        className={cn("flex items-end gap-2", m.role === "user" ? "justify-end" : "justify-start")}
                      >
                        {m.role === "assistant" && <SiriOrb className="mb-1 size-6 shrink-0" />}
                        <div
                          className={cn(
                            "min-w-0 text-[14px] leading-relaxed",
                            m.role === "user"
                              ? "glass-tint max-w-[80%] rounded-[20px] rounded-br-md px-4 py-2.5 text-accent-foreground"
                              : "glass-control max-w-[88%] rounded-[20px] rounded-bl-md px-4 py-3 text-foreground"
                          )}
                        >
                          <ChatMessageText text={m.content} />
                          {m.actions && m.actions.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {m.actions.map((a, ai) => (
                                <span key={ai} className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-1 text-[11.5px] font-semibold text-success">
                                  <CheckCircle2 className="size-3 shrink-0" /> {a}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    ))}
                    <AnimatePresence initial={false}>
                    {loading && (
                      <motion.div
                        key="thinking"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, height: 0, marginTop: -12 }}
                        transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
                        className="flex justify-start overflow-hidden"
                      >
                        <div className="glass-control flex items-center gap-2 rounded-[20px] rounded-bl-md px-4 py-2.5">
                          <span className="flex gap-1" aria-hidden="true">
                            {[0, 1, 2].map((d) => (
                              <span key={d} className="ai-dot size-1.5 rounded-full bg-accent" style={{ animationDelay: `${d * 140}ms` }} />
                            ))}
                          </span>
                          <span className="ai-shimmer text-[12.5px] font-medium">Thinking</span>
                        </div>
                      </motion.div>
                    )}
                    </AnimatePresence>
                    {error && <p className="px-1 text-[12px] text-danger">{error}</p>}
                  </motion.div>
                )}
                </AnimatePresence>
              </div>

              <div className="shrink-0 p-3 pt-0">
                <div className="glass-field flex items-end gap-2 rounded-[22px] py-1.5 pl-4 pr-1.5">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    rows={1}
                    placeholder="Ask anything…"
                    className="max-h-24 flex-1 resize-none bg-transparent py-1.5 text-[14px] text-foreground placeholder:text-foreground-subtle focus:outline-none"
                  />
                  <button
                    onClick={() => send(input)}
                    disabled={!input.trim() || loading}
                    className="glass-tint flex size-8 shrink-0 items-center justify-center rounded-full text-accent-foreground transition-[opacity,transform] active:scale-90 disabled:opacity-40"
                    aria-label="Send"
                  >
                    <ArrowUp className="size-4" strokeWidth={2.5} />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        onClick={() => setOpen((v) => !v)}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.92 }}
        transition={{ type: "spring", stiffness: 320, damping: 22 }}
        style={{ viewTransitionName: "agent-launcher" }}
        className="agent-launcher fixed bottom-28 right-4 z-[90] flex size-14 items-center justify-center rounded-full md:bottom-6 md:right-6"
        aria-label={open ? "Close assistant" : "Open assistant"}
      >
        <SiriOrb className="siri-orb-launcher absolute inset-0" />
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={open ? "close" : "sparkle"}
            initial={{ scale: 0.5, opacity: 0, rotate: -45 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.5, opacity: 0, rotate: 45 }}
            transition={{ type: "spring", stiffness: 420, damping: 24 }}
            className="relative flex items-center justify-center text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
          >
            {open ? <X className="size-5" /> : <Sparkles className="size-5" />}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </>
  );
}
