"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type DueItem = { id: string; name: string; course: string | null; dueAt: string };

/**
 * "Ask for more time": pick one of the things due soon, Docket drafts a
 * short polite email, the student edits it and sends it themselves
 * (copy, or open their mail app). Nothing is sent from here.
 */
export function ExtensionEmail({ open, onOpenChange, items }: { open: boolean; onOpenChange: (v: boolean) => void; items: DueItem[] }) {
  const [pick, setPick] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<{ subject: string; body: string; teacher: string | null } | null>(null);
  const chosen = pick ?? items[0]?.id ?? null;

  async function write() {
    if (!chosen) return;
    setBusy(true);
    try {
      const res = await fetch("/api/ai/extension-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ assignmentId: chosen, reason: reason.trim() || undefined }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Couldn't write it");
      setDraft({ subject: data.subject, body: data.body, teacher: data.teacher });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't write it");
    } finally {
      setBusy(false);
    }
  }
  const copy = async () => {
    if (!draft) return;
    try { await navigator.clipboard.writeText(`${draft.subject}\n\n${draft.body}`); toast.success("Copied. Paste it into an email or a Canvas message."); } catch { toast.error("Couldn't copy"); }
  };
  const close = (v: boolean) => {
    onOpenChange(v);
    if (!v) setTimeout(() => { setDraft(null); setReason(""); setPick(null); }, 250);
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-[520px] rounded-[28px] p-5 sm:p-6">
        <DialogTitle className="text-[20px]">Ask for a little more time</DialogTitle>
        <DialogDescription>Teachers get these all the time. Docket writes a short, polite draft; you edit it and send it yourself.</DialogDescription>
        {!draft ? (
          <div className="mt-4 flex flex-col gap-3">
            <ul className="flex max-h-[240px] flex-col gap-1.5 overflow-y-auto" role="radiogroup" aria-label="Which assignment">
              {items.map((i) => (
                <li key={i.id}>
                  <button type="button" role="radio" aria-checked={chosen === i.id} onClick={() => setPick(i.id)} className={cn("flex min-h-11 w-full items-center justify-between gap-3 rounded-[14px] px-3 py-2 text-left text-[14px] transition-colors", chosen === i.id ? "bg-accent/12 text-foreground ring-1 ring-accent/40" : "hover:bg-overlay-hover")}>
                    <span className="min-w-0 truncate font-medium">{i.name}</span>
                    <span className="shrink-0 text-[12px] text-foreground-muted">{i.course}</span>
                  </button>
                </li>
              ))}
            </ul>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why, in a few words (optional)" className="text-[16px]" maxLength={300} />
            <button type="button" disabled={!chosen || busy} onClick={() => void write()} className="h-11 rounded-full bg-accent text-[15px] font-semibold text-accent-foreground disabled:opacity-60">{busy ? "Writing…" : "Write the draft"}</button>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            {draft.teacher && <p className="text-[13px] text-foreground-muted">To {draft.teacher}</p>}
            <Input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} aria-label="Subject" className="text-[16px] font-medium" />
            <textarea value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} aria-label="Email" rows={9} className="glass-field w-full resize-y rounded-[var(--radius-md)] p-3 text-[16px] leading-relaxed text-foreground" />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void copy()} className="h-11 flex-1 rounded-full bg-accent px-4 text-[15px] font-semibold text-accent-foreground">Copy</button>
              <a href={`mailto:?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`} className="grid h-11 flex-1 place-items-center rounded-full bg-overlay-hover px-4 text-[15px] font-semibold text-foreground">Open in mail</a>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
