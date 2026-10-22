"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Heart, Loader2, Reply, Send, Trash2 } from "@/components/icons";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { canvasWrite, useCanvas } from "@/lib/use-canvas";
import { cn } from "@/lib/utils";

export type DiscussionContext = { kind: "courses" | "groups"; canvasId: string };

type Entry = {
  id: number;
  user_id?: number;
  message?: string | null;
  created_at: string;
  deleted?: boolean;
  rating_count?: number | null;
  replies?: Entry[];
};
type View = {
  participants: { id: number; display_name: string; avatar_image_url?: string | null }[];
  view: Entry[];
  unread_entries?: number[];
  entry_ratings?: Record<string, number>;
};

const toHtml = (text: string) =>
  text
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`)
    .join("");

function count(list: Entry[]): number {
  return list.reduce((n, e) => n + (e.deleted ? 0 : 1) + count(e.replies ?? []), 0);
}

function Composer({ placeholder, onSend, autoFocus, compact }: { placeholder: string; onSend: (text: string) => Promise<boolean>; autoFocus?: boolean; compact?: boolean }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    if (!text.trim() || busy) return;
    setBusy(true);
    if (await onSend(text.trim())) setText("");
    setBusy(false);
  }
  return (
    <div className="glass-field flex items-end gap-2 rounded-[var(--radius-lg)] p-2">
      <textarea
        autoFocus={autoFocus}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send();
        }}
        rows={compact ? 1 : 2}
        placeholder={placeholder}
        className="field-sizing-content max-h-48 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-[14px] outline-none placeholder:text-foreground-subtle"
      />
      <button onClick={() => void send()} disabled={!text.trim() || busy} className="glass-tint flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-accent-foreground disabled:opacity-50">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Post
      </button>
    </div>
  );
}

/**
 * A whole discussion, live from Canvas: nested replies, likes, replying to
 * any entry, deleting your own, and unread highlights. Used for class and
 * group discussions and for announcement comments.
 */
export function LiveThread({ context, topicId, tz, isAnnouncement, className }: { context: DiscussionContext; topicId: string; tz: string; isAnnouncement?: boolean; className?: string }) {
  const base = `/${context.kind}/${context.canvasId}/discussion_topics/${topicId}`;
  const { data, status, error, loading, mutate } = useCanvas<View>(`${base}/view`);
  const { data: me } = useCanvas<{ id: number }>("/users/self/profile");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const marked = useRef(false);

  const people = useMemo(() => new Map((data?.participants ?? []).map((p) => [p.id, p])), [data]);
  const unread = useMemo(() => new Set(data?.unread_entries ?? []), [data]);
  const total = data ? count(data.view) : 0;

  // Opening the thread reads it; the highlights stay until you leave.
  useEffect(() => {
    if (!data || marked.current || !data.unread_entries?.length) return;
    marked.current = true;
    const t = setTimeout(() => void canvasWrite("PUT", `${base}/read_all`).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [data, base]);

  async function post(text: string, parent?: number) {
    try {
      await canvasWrite("POST", parent ? `${base}/entries/${parent}/replies` : `${base}/entries`, { message: toHtml(text) });
      toast.success("Posted");
      setReplyTo(null);
      await mutate();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't post that");
      return false;
    }
  }

  async function like(e: Entry) {
    const key = String(e.id);
    const now = !(key in liked ? liked[key] : !!data?.entry_ratings?.[key]);
    setLiked((l) => ({ ...l, [key]: now }));
    try {
      await canvasWrite("PUT", `${base}/entries/${e.id}/rating`, { rating: now ? 1 : 0 });
    } catch (err) {
      setLiked((l) => ({ ...l, [key]: !now }));
      toast.error(err instanceof Error ? err.message : "Couldn't like that");
    }
  }

  async function remove(e: Entry) {
    if (!window.confirm("Delete your post? Replies to it stay.")) return;
    setRemoved((r) => new Set(r).add(e.id));
    try {
      await canvasWrite("DELETE", `${base}/entries/${e.id}`);
    } catch (err) {
      setRemoved((r) => {
        const n = new Set(r);
        n.delete(e.id);
        return n;
      });
      toast.error(err instanceof Error ? err.message : "Couldn't delete that");
    }
  }

  const mustPostFirst = status === 403;

  function renderNode(e: Entry, depth: number): ReactNode {
    if (e.deleted || removed.has(e.id)) {
      const kids = (e.replies ?? []).filter((r) => !r.deleted);
      if (!kids.length) return null;
      return (
        <div key={e.id} className={cn(depth > 0 && "border-l-2 border-border pl-3")}>
          <p className="px-1 pb-1 text-[12px] italic text-foreground-subtle">Deleted post</p>
          <div className="flex flex-col gap-2 pl-2">{kids.map((r) => renderNode(r, depth + 1))}</div>
        </div>
      );
    }
    const who = e.user_id ? people.get(e.user_id) : undefined;
    const mine = me?.id != null && e.user_id === me.id;
    const key = String(e.id);
    const isLiked = key in liked ? liked[key] : !!data?.entry_ratings?.[key];
    const likes = (e.rating_count ?? 0) + (key in liked ? (liked[key] ? 1 : 0) - (data?.entry_ratings?.[key] ? 1 : 0) : 0);
    return (
      <div key={e.id} className={cn(depth > 0 && "border-l-2 border-border pl-3")}>
        <div className={cn("glass-lite rounded-[var(--radius-lg)] p-3.5", unread.has(e.id) && "ring-1 ring-accent/40")}>
          <div className="mb-1.5 flex items-center gap-2">
            {who?.avatar_image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={who.avatar_image_url} alt="" className="size-6 rounded-full object-cover" />
            ) : (
              <span className="flex size-6 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent">{(who?.display_name ?? "?").slice(0, 1)}</span>
            )}
            <span className="text-[13px] font-semibold text-foreground">{mine ? "You" : (who?.display_name ?? "Someone")}</span>
            {unread.has(e.id) && <span className="rounded-full bg-accent-soft px-1.5 py-px text-[11px] font-semibold text-accent">New</span>}
            <span className="ml-auto text-[12px] text-foreground-subtle">{DateTime.fromISO(e.created_at).setZone(tz).toFormat("MMM d, h:mm a")}</span>
          </div>
          <div className="canvas-content break-words text-[14px] leading-relaxed text-foreground" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(e.message ?? "") }} />
          <div className="mt-2 flex items-center gap-1 text-[13px] font-semibold">
            <button onClick={() => void like(e)} aria-pressed={isLiked} className={cn("flex items-center gap-1 rounded-full px-2 py-1 transition-colors hover:bg-overlay-hover", isLiked ? "text-danger" : "text-foreground-muted")}>
              <Heart className="size-3.5" weight={isLiked ? "bold" : undefined} />
              {likes > 0 ? likes : "Like"}
            </button>
            {depth < 4 && (
              <button onClick={() => setReplyTo(replyTo === e.id ? null : e.id)} className="flex items-center gap-1 rounded-full px-2 py-1 text-foreground-muted transition-colors hover:bg-overlay-hover">
                <Reply className="size-3.5" /> {replyTo === e.id ? "Cancel" : "Reply"}
              </button>
            )}
            {mine && (
              <button onClick={() => void remove(e)} className="ml-auto flex items-center gap-1 rounded-full px-2 py-1 text-foreground-subtle transition-colors hover:bg-danger-soft hover:text-danger">
                <Trash2 className="size-3.5" /> Delete
              </button>
            )}
          </div>
        </div>
        {replyTo === e.id && (
          <div className="mt-2">
            <Composer autoFocus compact placeholder={`Reply to ${mine ? "yourself" : (who?.display_name ?? "this post")}…`} onSend={(t) => post(t, e.id)} />
          </div>
        )}
        {!!e.replies?.length && (
          <div className="mt-2 flex flex-col gap-2 pl-2">{e.replies.map((r) => renderNode(r, depth + 1))}</div>
        )}
      </div>
    );
  }

  return (
    <section className={cn("border-t border-border pt-5", className)}>
      <h3 className="mb-3 text-[14px] font-semibold text-foreground">
        {isAnnouncement ? "Comments" : "Replies"}
        {total > 0 && <span className="ml-1.5 font-normal text-foreground-subtle">{total}</span>}
      </h3>
      {loading ? (
        <div className="flex flex-col gap-2">
          <span className="ai-shimmer h-3 w-[70%] rounded-full" />
          <span className="ai-shimmer h-3 w-[50%] rounded-full" />
        </div>
      ) : error && !mustPostFirst ? (
        <p className="text-[13px] text-foreground-subtle">Couldn&apos;t load the replies. {error.message.includes("token") ? "Connect Canvas with a token in Settings." : "Try again in a moment."}</p>
      ) : (
        <>
          {mustPostFirst && <p className="mb-3 rounded-[var(--radius-md)] bg-accent-soft px-3 py-2.5 text-[13px] text-accent">Your teacher asks you to post first. Everyone else&apos;s replies show up after you do.</p>}
          {!mustPostFirst && total === 0 && <p className="mb-3 text-[13px] text-foreground-subtle">No replies yet. Start it off.</p>}
          <div className="flex flex-col gap-3">{(data?.view ?? []).map((e) => renderNode(e, 0))}</div>
          <div className="mt-4">
            <Composer placeholder={isAnnouncement ? "Write a comment…" : "Write a reply…"} onSend={(t) => post(t)} />
          </div>
        </>
      )}
    </section>
  );
}
