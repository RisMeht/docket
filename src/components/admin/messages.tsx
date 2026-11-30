"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { MessagesSquare, Send, SquarePen } from "@/components/icons";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Card, Initials, timeAgo } from "@/components/admin/ui";
import { useAnalytics } from "@/components/admin/data";

type Thread = { user: { id: string; name: string; email: string; lastActiveAt: string | null }; last: { body: string; fromAdmin: boolean; createdAt: string }; unread: number; count: number };
type Msg = { id: string; fromAdmin: boolean; body: string; createdAt: string; readAt: string | null };

/** `preset`: students picked elsewhere (Users bulk action); the parent
 * re-keys this section when it changes, so it opens straight to compose. */
export function MessagesSection({ preset }: { preset: string[] | null }) {
  const { data, mutate } = useSWR<{ threads: Thread[] }>("/api/admin/messages", fetcher, { refreshInterval: 120_000 });
  const threads = data?.threads ?? [];
  const [open, setOpen] = useState<string | null>(null);
  const [composeFor, setComposeFor] = useState<string[] | null>(preset);
  const current = open ?? threads[0]?.user.id ?? null;

  return (
    <div className="grid min-h-[560px] gap-4 lg:grid-cols-[320px_1fr]">
      <Card className="p-2 sm:p-2">
        <button onClick={() => setComposeFor([])} className="admin-primary mb-2 flex w-full items-center justify-center gap-2 rounded-[14px] py-2.5 text-[13px] font-semibold text-accent-foreground">
          <SquarePen className="size-4" /> New message
        </button>
        {threads.length === 0 ? (
          <p className="px-3 py-6 text-center text-[13px] text-foreground-muted">No conversations yet.</p>
        ) : (
          <ul className="flex flex-col">
            {threads.map((t) => (
              <li key={t.user.id}>
                <button
                  onClick={() => {
                    setOpen(t.user.id);
                    setComposeFor(null);
                  }}
                  className={cn("flex w-full items-center gap-3 rounded-[14px] px-2.5 py-2 text-left transition-colors", current === t.user.id && !composeFor ? "bg-accent-soft" : "hover:bg-overlay-hover")}
                >
                  <Initials name={t.user.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-semibold text-foreground">{t.user.name}</span>
                      <span className="ml-auto shrink-0 text-[11px] text-foreground-subtle">{timeAgo(t.last.createdAt)}</span>
                    </span>
                    <span className={cn("block truncate text-[12px]", t.unread ? "font-semibold text-foreground" : "text-foreground-muted")}>
                      {t.last.fromAdmin ? "You: " : ""}
                      {t.last.body}
                    </span>
                  </span>
                  {t.unread > 0 && <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground">{t.unread}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {composeFor ? (
        <Compose
          initial={composeFor}
          onSent={(ids) => {
            void mutate();
            setComposeFor(null);
            if (ids.length === 1) setOpen(ids[0]);
          }}
        />
      ) : current ? (
        <Conversation userId={current} name={threads.find((t) => t.user.id === current)?.user.name ?? ""} onChange={() => mutate()} />
      ) : (
        <div className="admin-card grid place-items-center rounded-[22px] p-8 text-center">
          <div>
            <MessagesSquare className="mx-auto size-8 text-foreground-subtle" />
            <p className="t-headline mt-3 text-foreground">No conversation open</p>
            <p className="t-callout mt-1 text-foreground-muted">Pick one on the left, or start a new message. Students reply from their bell in Docket.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Conversation({ userId, name, onChange }: { userId: string; name: string; onChange: () => void }) {
  const { data, mutate } = useSWR<{ messages: Msg[] }>(`/api/admin/messages/${userId}`, fetcher, { refreshInterval: 120_000 });
  const [text, setText] = useState("");
  const [push, setPush] = useState(false);
  useEffect(() => {
    onChange();
    // Opening a conversation marks it read; refresh the list's badges once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
  async function send() {
    const body = text.trim();
    if (!body) return;
    setText("");
    const res = await fetch("/api/admin/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userIds: [userId], body, push }) });
    if (!res.ok) {
      toast.error("Couldn't send");
      setText(body);
      return;
    }
    void mutate();
    onChange();
  }
  return (
    <Card className="flex flex-col" title={name}>
      <div className="flex max-h-[460px] min-h-[300px] flex-1 flex-col gap-2 overflow-y-auto py-2">
        {(data?.messages ?? []).map((m) => (
          <div key={m.id} className={cn("max-w-[75%] rounded-[18px] px-3.5 py-2 text-[14px]", m.fromAdmin ? "self-end rounded-br-[6px] bg-accent text-accent-foreground" : "self-start rounded-bl-[6px] bg-overlay-hover text-foreground")}>
            <p className="whitespace-pre-wrap break-words">{m.body}</p>
            <p className={cn("mt-0.5 text-[11px]", m.fromAdmin ? "text-accent-foreground/70" : "text-foreground-subtle")}>
              {new Date(m.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
              {m.fromAdmin && (m.readAt ? " · read" : " · delivered")}
            </p>
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-end gap-2 border-t border-[var(--admin-line)] pt-3">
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
          className="admin-input field-sizing-content max-h-32 min-h-10 flex-1 resize-none rounded-[14px] px-3 py-2 text-[14px] outline-none"
        />
        <button onClick={send} className="admin-primary flex size-10 items-center justify-center rounded-full text-accent-foreground" aria-label="Send">
          <Send className="size-4" />
        </button>
      </div>
      <label className="mt-2 flex items-center gap-2 text-[12px] text-foreground-muted">
        <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} /> Also push to their phone
      </label>
    </Card>
  );
}

function Compose({ initial, onSent }: { initial: string[]; onSent: (ids: string[]) => void }) {
  const { data } = useAnalytics();
  const users = data?.users ?? [];
  const [to, setTo] = useState<string[]>(initial);
  const [q, setQ] = useState("");
  const [body, setBody] = useState("");
  const [push, setPush] = useState(true);
  const [sending, setSending] = useState(false);
  const matches = q.trim() ? users.filter((u) => !to.includes(u.id) && (u.name + u.email).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : [];
  async function send() {
    setSending(true);
    const res = await fetch("/api/admin/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userIds: to, body, push }) });
    setSending(false);
    if (!res.ok) return toast.error("Couldn't send");
    toast.success(to.length === 1 ? "Message sent" : `Sent to ${to.length} students`);
    onSent(to);
  }
  return (
    <Card title="New message">
      <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded-[14px] border border-[var(--admin-line)] px-2 py-1.5">
        <span className="px-1 text-[13px] text-foreground-subtle">To</span>
        {to.map((id) => {
          const u = users.find((x) => x.id === id);
          return (
            <button key={id} onClick={() => setTo(to.filter((x) => x !== id))} className="rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-semibold text-accent">
              {u?.name ?? "…"} ×
            </button>
          );
        })}
        <div className="relative flex-1">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={to.length ? "" : "Search students"} className="w-full min-w-[140px] bg-transparent px-1 text-[13px] outline-none" />
          {matches.length > 0 && (
            <ul className="absolute left-0 top-8 z-10 w-72 rounded-[14px] border border-[var(--admin-line)] bg-[var(--ag-control)] p-1 shadow-xl">
              {matches.map((u) => (
                <li key={u.id}>
                  <button
                    onClick={() => {
                      setTo([...to, u.id]);
                      setQ("");
                    }}
                    className="flex w-full items-center gap-2 rounded-[10px] px-2 py-1.5 text-left text-[13px] hover:bg-overlay-hover"
                  >
                    <Initials name={u.name} className="size-6 text-[11px]" /> {u.name} <span className="truncate text-foreground-subtle">{u.email}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button onClick={() => setTo(users.map((u) => u.id))} className="rounded-full px-2 py-1 text-[12px] font-semibold text-foreground-subtle hover:text-foreground">
          Everyone
        </button>
      </div>
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} placeholder="Write it like a person. They can reply right from Docket." className="admin-input w-full resize-none rounded-[14px] px-3 py-2.5 text-[14px] outline-none" />
      <div className="mt-3 flex items-center gap-3">
        <label className="flex items-center gap-2 text-[13px] text-foreground-muted">
          <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} /> Also push to their phones
        </label>
        <button onClick={send} disabled={sending || !to.length || !body.trim()} className="admin-primary ml-auto flex items-center gap-2 rounded-full px-5 py-2 text-[13px] font-semibold text-accent-foreground disabled:opacity-50">
          <Send className="size-4" /> Send{to.length > 1 ? ` to ${to.length}` : ""}
        </button>
      </div>
    </Card>
  );
}
