"use client";

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Send } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useUiEvent } from "@/lib/ui-bus";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { RichText } from "@/lib/rich-text";

type Msg = { id: string; fromAdmin: boolean; body: string; createdAt: string };

/** A student's conversation with Docket's developer: opened from the bell
 * (a "Message from Docket" row), from a push, or ?messages=1. */
export function AdminMessageSheet() {
  const params = useSearchParams();
  const [open, setOpen] = useState(params.get("messages") === "1");
  useUiEvent("messages", () => setOpen(true));
  const { data, mutate } = useSWR<{ messages: Msg[]; unread: number }>(open ? "/api/messages" : null, fetcher, { refreshInterval: open ? 15_000 : 0 });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    void fetch("/api/messages", { method: "PATCH" });
    requestAnimationFrame(() => end.current?.scrollIntoView({ block: "end" }));
  }, [open, data?.messages.length]);

  async function send() {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    const res = await fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
    setSending(false);
    if (!res.ok) return toast.error((await res.json().catch(() => ({}))).error ?? "Couldn't send");
    setText("");
    void mutate();
  }

  const msgs = data?.messages ?? [];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flex max-h-[min(640px,calc(100dvh-2rem))] max-w-md flex-col gap-0 p-0">
        <DialogHeader className="border-b border-border px-5 pb-3 pt-5">
          <DialogTitle>Messages from Docket</DialogTitle>
          <DialogDescription>From the person who makes Docket. Reply here and it goes straight to them.</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-[220px] flex-1 flex-col gap-2 overflow-y-auto px-5 py-4">
          {msgs.length === 0 && <p className="m-auto text-[13px] text-foreground-muted">No messages yet.</p>}
          {msgs.map((m) => (
            <div key={m.id} className={cn("max-w-[82%] rounded-[18px] px-3.5 py-2 text-[14px]", m.fromAdmin ? "self-start rounded-bl-[6px] bg-overlay-hover text-foreground" : "self-end rounded-br-[6px] bg-accent text-accent-foreground")}>
              {m.fromAdmin ? <RichText text={m.body} className="gap-1.5 leading-snug" /> : <p className="whitespace-pre-wrap break-words">{m.body}</p>}
              <p className={cn("mt-0.5 text-[11px]", m.fromAdmin ? "text-foreground-subtle" : "text-accent-foreground/70")}>
                {new Date(m.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
              </p>
            </div>
          ))}
          <div ref={end} />
        </div>
        {msgs.length > 0 && (
          <div className="flex items-end gap-2 border-t border-border px-4 py-3">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              placeholder="Reply…"
              className="glass-field field-sizing-content max-h-32 min-h-10 flex-1 resize-none rounded-[16px] px-3.5 py-2 text-[14px] outline-none"
            />
            <button onClick={send} disabled={sending || !text.trim()} aria-label="Send" className="glass-tint flex size-10 items-center justify-center rounded-full text-accent-foreground disabled:opacity-50">
              <Send className="size-4" />
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
