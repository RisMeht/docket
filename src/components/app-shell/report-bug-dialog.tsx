"use client";

import { useState } from "react";
import useSWR from "swr";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { Bug, Check, Lightbulb, MessageSquare, Send } from "@/components/icons";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AREAS, AREA_LABELS, SEVERITIES, SEVERITY_LABELS, STATUS_LABELS, areaFor, type Area, type FeedbackKind, type FeedbackStatus, type Severity } from "@/lib/feedback";

/*
 * One window for everything a student wants to tell me: something broke,
 * an idea, or anything else, plus "Yours", where they see every report
 * they've sent, where it stands, and my reply. The page they're on, the
 * part of Docket and their device go along so I can reproduce it.
 */

type Tab = FeedbackKind | "mine";
type Mine = { id: string; message: string; kind: FeedbackKind; area: Area; status: FeedbackStatus; reply: string | null; repliedAt: string | null; createdAt: string };

const STATUS_TONE: Record<FeedbackStatus, string> = {
  new: "bg-overlay-hover text-foreground-muted",
  looking: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  planned: "bg-accent-soft text-accent",
  fixed: "bg-success/15 text-success",
  wont: "bg-overlay-hover text-foreground-subtle",
};

const COPY: Record<FeedbackKind, { title: string; what: string; placeholder: string; second: string; secondPlaceholder: string; send: string; thanks: string }> = {
  bug: {
    title: "Something's broken",
    what: "What happened?",
    placeholder: "I tapped Sync and my assignments disappeared…",
    second: "What did you expect? (optional)",
    secondPlaceholder: "They should have stayed there",
    send: "Send bug report",
    thanks: "Got it. I'll look into it and you'll see updates under Yours.",
  },
  idea: {
    title: "I have an idea",
    what: "What would you love Docket to do?",
    placeholder: "Let me set a grade goal for each class…",
    second: "How would it help you? (optional)",
    secondPlaceholder: "I'd know what I need on the final",
    send: "Send idea",
    thanks: "Love it. Ideas that lots of people ask for get built first.",
  },
  other: {
    title: "Something else",
    what: "What's on your mind?",
    placeholder: "Anything at all…",
    second: "",
    secondPlaceholder: "",
    send: "Send",
    thanks: "Thanks, it went straight to me.",
  },
};

function device() {
  try {
    const app = window.matchMedia?.("(display-mode: standalone)").matches || /DocketApp/i.test(navigator.userAgent);
    return { ua: navigator.userAgent.slice(0, 400), w: window.innerWidth, h: window.innerHeight, app, tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
  } catch {
    return undefined;
  }
}

export function ReportBugDialog({ open, onOpenChange, initialTab = "bug" }: { open: boolean; onOpenChange: (v: boolean) => void; initialTab?: Tab }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[440px] p-5">
        {/* Remounts on every open so it starts fresh on the asked-for tab. */}
        {open && <FeedbackBody initialTab={initialTab} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function FeedbackBody({ initialTab, onDone }: { initialTab: Tab; onDone: () => void }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [message, setMessage] = useState("");
  const [second, setSecond] = useState("");
  const [severity, setSeverity] = useState<Severity | null>(null);
  const [area, setArea] = useState<Area>(() => areaFor(pathname));
  const [withDevice, setWithDevice] = useState(true);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<FeedbackKind | null>(null);
  const { data, mutate } = useSWR<{ reports: Mine[] }>("/api/bug-reports", fetcher, { revalidateOnFocus: false });
  const mine = data?.reports ?? [];
  const replies = mine.filter((r) => r.reply).length;

  const kind: FeedbackKind = tab === "mine" ? "bug" : tab;
  const copy = COPY[kind];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/bug-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: message.trim(),
          pageUrl: pathname,
          kind,
          area,
          severity: kind === "bug" ? (severity ?? undefined) : undefined,
          expected: second.trim() || undefined,
          device: withDevice ? device() : undefined,
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't send that");
      setSent(kind);
      setMessage("");
      setSecond("");
      setSeverity(null);
      void mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send that");
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div className="flex flex-col items-center gap-3 py-3 text-center">
        <motion.span
          initial={reduce ? false : { scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 420, damping: 22 }}
          className="flex size-16 items-center justify-center rounded-full bg-success text-white shadow-[0_10px_30px_-12px_rgba(22,163,74,0.7)]"
        >
          <Check className="size-7" weight="bold" />
        </motion.span>
        <DialogTitle className="text-[20px]">Thank you!</DialogTitle>
        <DialogDescription>{COPY[sent].thanks}</DialogDescription>
        <div className="mt-2 flex w-full flex-col gap-2">
          <button onClick={() => { setSent(null); setTab("mine"); }} className="glass-control h-11 rounded-full text-[14px] font-semibold text-foreground">
            See what you&apos;ve sent
          </button>
          <button onClick={onDone} className="glass-tint h-11 rounded-full text-[14px] font-semibold text-accent-foreground">
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="pr-10">
        <DialogTitle>Tell me anything</DialogTitle>
        <DialogDescription className="mt-1">Bugs, ideas, anything. It goes straight to the person who makes Docket, and you&apos;ll see the answer here.</DialogDescription>
      </div>

      <SlidingSegment<Tab>
        fill
        size="sm"
        label="What kind of feedback"
        value={tab}
        onChange={setTab}
        options={[
          { value: "bug", label: <span className="flex items-center gap-1.5"><Bug className="size-3.5" /> Bug</span> },
          { value: "idea", label: <span className="flex items-center gap-1.5"><Lightbulb className="size-3.5" /> Idea</span> },
          { value: "other", label: <span className="flex items-center gap-1.5"><MessageSquare className="size-3.5" /> Other</span> },
          { value: "mine", label: <span className="flex items-center gap-1.5">Yours{mine.length > 0 && <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", replies ? "bg-accent text-accent-foreground" : "bg-overlay-hover")}>{mine.length}</span>}</span> },
        ]}
      />

      <AnimatePresence mode="wait" initial={false}>
        {tab === "mine" ? (
          <motion.div key="mine" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
            <MineList list={mine} loading={!data} onNew={() => setTab("bug")} />
          </motion.div>
        ) : (
          <motion.form key="form" onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} className="flex flex-col gap-3.5">
            <div>
              <label htmlFor="fb-what" className="mb-1.5 block px-1 text-[13px] font-semibold text-foreground">{copy.what}</label>
              <textarea
                id="fb-what"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={copy.placeholder}
                rows={4}
                maxLength={2000}
                autoFocus
                className="glass-field w-full resize-none rounded-[14px] px-3.5 py-2.5 text-[14px] leading-relaxed outline-none"
              />
            </div>

            {kind === "bug" && (
              <div>
                <p className="mb-1.5 px-1 text-[13px] font-semibold text-foreground">How bad is it?</p>
                <div className="flex flex-wrap gap-1.5">
                  {SEVERITIES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSeverity(severity === s ? null : s)}
                      aria-pressed={severity === s}
                      className={cn(
                        "rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors",
                        severity === s ? (s === "blocking" ? "bg-danger text-white" : "bg-accent text-accent-foreground") : "bg-overlay-hover text-foreground-muted hover:text-foreground"
                      )}
                    >
                      {SEVERITY_LABELS[s]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {copy.second && (
              <div>
                <label htmlFor="fb-second" className="mb-1.5 block px-1 text-[13px] font-semibold text-foreground">{copy.second}</label>
                <input id="fb-second" value={second} onChange={(e) => setSecond(e.target.value)} maxLength={1000} placeholder={copy.secondPlaceholder} className="glass-field h-11 w-full rounded-[14px] px-3.5 text-[14px] outline-none" />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-1">
              <label className="flex items-center gap-2 text-[13px] text-foreground-muted">
                Part of Docket
                <select value={area} onChange={(e) => setArea(e.target.value as Area)} className="glass-field h-8 rounded-full px-2.5 text-[13px] font-semibold text-foreground outline-none">
                  {AREAS.map((a) => (
                    <option key={a} value={a}>{AREA_LABELS[a]}</option>
                  ))}
                </select>
              </label>
              {kind === "bug" && (
                <label className="flex items-center gap-2 text-[13px] text-foreground-muted">
                  <input type="checkbox" checked={withDevice} onChange={(e) => setWithDevice(e.target.checked)} /> Include my browser and screen size
                </label>
              )}
            </div>

            <button type="submit" disabled={sending || !message.trim()} className="glass-tint flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-accent-foreground transition-opacity disabled:opacity-40">
              <Send className="size-4" /> {sending ? "Sending…" : copy.send}
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}

function MineList({ list, loading, onNew }: { list: Mine[]; loading: boolean; onNew: () => void }) {
  if (loading) return <div className="h-40 animate-pulse rounded-[18px] bg-overlay-hover" />;
  if (!list.length)
    return (
      <div className="flex flex-col items-center gap-3 rounded-[18px] bg-overlay-hover px-4 py-8 text-center">
        <p className="text-[14px] text-foreground-muted">Nothing sent yet. When you report a bug or share an idea, you&apos;ll see where it stands right here.</p>
        <button onClick={onNew} className="glass-control h-9 rounded-full px-4 text-[13px] font-semibold text-foreground">Send something</button>
      </div>
    );
  return (
    <ul className="flex max-h-[52dvh] flex-col gap-2 overflow-y-auto overscroll-contain">
      {list.map((r) => (
        <li key={r.id} className="rounded-[16px] bg-overlay-hover p-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 shrink-0 text-foreground-subtle">{r.kind === "idea" ? <Lightbulb className="size-4" /> : r.kind === "bug" ? <Bug className="size-4" /> : <MessageSquare className="size-4" />}</span>
            <p className="line-clamp-3 min-w-0 flex-1 whitespace-pre-wrap break-words text-[14px] leading-snug text-foreground">{r.message}</p>
            <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_TONE[r.status])}>{STATUS_LABELS[r.status]}</span>
          </div>
          {r.reply && (
            <div className="mt-2.5 rounded-[12px] bg-surface/80 px-3 py-2">
              <p className="text-[11px] font-semibold text-accent">Reply from Docket</p>
              <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-foreground-muted">{r.reply}</p>
            </div>
          )}
          <p className="mt-2 text-[11px] text-foreground-subtle">
            {AREA_LABELS[r.area]} · {new Date(r.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
          </p>
        </li>
      ))}
    </ul>
  );
}
