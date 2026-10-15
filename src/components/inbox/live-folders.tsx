"use client";

import { useState } from "react";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Archive, ArrowLeft, Loader2, Paperclip, Send, Star, Trash2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { AttachBar, useAttachments } from "@/components/inbox/attachments";
import { canvasWrite, useCanvas } from "@/lib/use-canvas";
import { cn } from "@/lib/utils";

export type Folder = "starred" | "sent" | "archived";

type Conv = {
  id: number;
  subject: string | null;
  last_message: string | null;
  last_authored_message_at?: string | null;
  last_message_at: string | null;
  message_count: number;
  starred?: boolean;
  workflow_state?: string;
  participants?: { id: number; name: string }[];
  context_name?: string | null;
};
type Msg = { id: number; created_at: string; body: string; author_id: number; attachments?: { display_name: string; url: string }[] };
type Detail = Conv & { messages?: Msg[] };

/** A Canvas Inbox folder the sync doesn't keep (Starred, Sent, Archived),
 * read live from Canvas when you open it. */
export function FolderList({ folder, tz, activeId, onOpen }: { folder: Folder; tz: string; activeId: number | null; onOpen: (c: Conv) => void }) {
  const { data, loading, error } = useCanvas<Conv[]>("/conversations", { scope: folder, per_page: "50" });
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-[13px] text-foreground-muted">
        <Loader2 className="size-4 animate-spin" /> Loading
      </div>
    );
  }
  if (error) return <p className="px-4 py-8 text-center text-[13px] text-foreground-muted">Folders need a Canvas token connection.</p>;
  if (!data?.length) return <p className="px-4 py-8 text-center text-[13px] text-foreground-muted">Nothing in {folder} yet.</p>;
  return (
    <ul className="flex flex-col gap-px">
      {data.map((c) => (
        <li key={c.id}>
          <button onClick={() => onOpen(c)} className={cn("flex w-full flex-col rounded-[var(--radius-md)] px-3 py-2.5 text-left transition-colors hover:bg-overlay-hover", activeId === c.id && "bg-accent-soft")}>
            <span className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-foreground">{c.subject || "(No subject)"}</span>
              {c.last_message_at && <span className="shrink-0 text-[11.5px] text-foreground-subtle">{DateTime.fromISO(c.last_message_at).setZone(tz).toFormat("MMM d")}</span>}
            </span>
            <span className="truncate text-[12px] text-foreground-muted">{(c.participants ?? []).map((p) => p.name).join(", ")}</span>
            {c.last_message && <span className="truncate text-[12.5px] text-foreground-subtle">{c.last_message}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function LiveConversationView({ conv, tz, onBack, onChanged }: { conv: Conv; tz: string; onBack: () => void; onChanged: () => void }) {
  const { data, loading, mutate } = useCanvas<Detail>(`/conversations/${conv.id}`, { auto_mark_as_read: "false" });
  const att = useAttachments();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [starOverride, setStarOverride] = useState<boolean | null>(null);
  const starred = starOverride ?? !!(data?.starred ?? conv.starred);
  const archived = (data?.workflow_state ?? conv.workflow_state) === "archived";
  const names = new Map([...(conv.participants ?? []), ...(data?.participants ?? [])].map((p) => [p.id, p.name]));

  async function send() {
    if (!draft.trim() && !att.ids.length) return;
    setSending(true);
    try {
      await canvasWrite("POST", `/conversations/${conv.id}/add_message`, { body: draft.trim() || "(attachment)", ...(att.ids.length ? { attachment_ids: att.ids } : {}) });
      setDraft("");
      att.clear();
      toast.success("Reply sent");
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send");
    } finally {
      setSending(false);
    }
  }
  async function patch(body: { workflow_state?: string; starred?: boolean }, done: string, leave = false) {
    try {
      await canvasWrite("PUT", `/conversations/${conv.id}`, { conversation: body });
      toast.success(done);
      if (body.starred !== undefined) setStarOverride(body.starred);
      if (leave) {
        onBack();
        onChanged();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't do that");
    }
  }
  async function remove() {
    if (!window.confirm("Delete this conversation? It's removed from Canvas too.")) return;
    try {
      await canvasWrite("DELETE", `/conversations/${conv.id}`);
      toast.success("Deleted");
      onBack();
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't delete");
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start gap-2 border-b border-border px-4 py-3">
        <Button size="icon" variant="ghost" className="-ml-2 shrink-0 lg:hidden" onClick={onBack} aria-label="Back">
          <ArrowLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold leading-snug text-foreground">{conv.subject || "(No subject)"}</h2>
          <p className="mt-0.5 truncate text-[12.5px] text-foreground-muted">{(conv.participants ?? []).map((p) => p.name).join(", ")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button onClick={() => void patch({ starred: !starred }, starred ? "Star removed" : "Starred")} aria-pressed={starred} aria-label="Star" className={cn("flex size-9 items-center justify-center rounded-full transition-colors hover:bg-overlay-hover", starred ? "text-warning" : "text-foreground-subtle")}>
            <Star className="size-4" weight={starred ? "bold" : undefined} />
          </button>
          <button onClick={() => void patch({ workflow_state: archived ? "read" : "archived" }, archived ? "Moved to inbox" : "Archived", true)} aria-label={archived ? "Move to inbox" : "Archive"} title={archived ? "Move to inbox" : "Archive"} className="flex size-9 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground">
            <Archive className="size-4" />
          </button>
          <button onClick={() => void remove()} aria-label="Delete" className="flex size-9 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-danger-soft hover:text-danger">
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {loading && <Loader2 className="mx-auto size-4 animate-spin text-foreground-subtle" />}
        {(data?.messages ?? []).map((m) => (
          <div key={m.id} className="glass-lite rounded-[var(--radius-lg)] p-4">
            <div className="mb-2 flex items-baseline gap-2">
              <span className="text-[13px] font-semibold text-foreground">{names.get(m.author_id) ?? "Someone"}</span>
              <span className="ml-auto text-[11.5px] text-foreground-subtle">{DateTime.fromISO(m.created_at).setZone(tz).toFormat("MMM d, h:mm a")}</span>
            </div>
            <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed text-foreground">{m.body}</p>
            {!!m.attachments?.length && (
              <div className="mt-3 flex flex-wrap gap-2">
                {m.attachments.map((a) => (
                  <a key={a.url} href={a.url} target="_blank" rel="noopener noreferrer" className="glass-control inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium text-foreground">
                    <Paperclip className="size-3.5" /> {a.display_name}
                  </a>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="border-t border-border p-3">
        <AttachBar att={att} className="mb-2 px-1" />
        <div className="glass-field flex items-end gap-2 rounded-[var(--radius-lg)] p-2">
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} placeholder="Write a reply…" className="max-h-40 min-h-[44px] flex-1 resize-y bg-transparent px-2 py-1.5 text-[14px] text-foreground outline-none placeholder:text-foreground-subtle" />
          <Button size="sm" onClick={() => void send()} disabled={sending || att.busy || (!draft.trim() && !att.ids.length)}>
            <Send /> {sending ? "Sending…" : "Send"}
          </Button>
        </div>
      </div>
    </div>
  );
}
