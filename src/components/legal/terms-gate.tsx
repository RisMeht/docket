"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AskMark } from "@/components/ui/ask-mark";
import { GraduationCap, Lock, MessagesSquare, ShieldCheck } from "@/components/icons";
import { AgreeRow } from "@/components/legal/agree-row";
import { TERMS_VERSION } from "@/lib/legal";
import { usePromptTurn } from "@/lib/prompt-queue";

const POINTS = [
  { icon: GraduationCap, title: "Canvas is still the official record", body: "Docket isn't made by Instructure or your school. Check Canvas for what's due and what counts." },
  { icon: null, title: "AI can be wrong", body: "Check what it says, and follow your teachers' rules on using AI." },
  { icon: MessagesSquare, title: "Be kind to friends", body: "No bullying, threats or anything you wouldn't say in class. Reports get reviewed." },
  { icon: Lock, title: "Your data stays yours", body: "No ads, never sold. Delete your account any time in Settings." },
] as const;

/**
 * The one-time Terms window. Shows before the planner for any account that
 * hasn't accepted the current version (older accounts once, and everyone
 * again when the Terms change). It can't be closed without agreeing; the
 * only other way out is signing out. While it's up, every other pop-up
 * waits its turn behind it.
 */
export function TermsGate({ returning }: { returning: boolean }) {
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const [attention, setAttention] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  // Holds the one-at-a-time turn (lib/prompt-queue.ts) so no other window
  // opens over it; they wait until it's agreed to. It shows either way.
  usePromptTurn("terms", !done, "first");

  async function accept() {
    if (!agreed) return setAttention((n) => n + 1);
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/legal/accept", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: TERMS_VERSION, agree: true }) });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Couldn't save that. Try again.");
      setDone(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that. Try again.");
      setSaving(false);
    }
  }

  return (
    <Dialog open={!done}>
      <DialogContent
        showClose={false}
        phone="full"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        className="flex max-w-[460px] flex-col overflow-hidden p-0"
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-7 pb-2 pt-8 max-md:pt-10">
          <span className="mx-auto flex size-14 items-center justify-center rounded-[18px] bg-[var(--accent-soft)] text-accent">
            <ShieldCheck className="size-7" weight="duotone" />
          </span>
          <DialogTitle className="mt-5 text-center text-[24px] font-semibold leading-tight tracking-[-0.02em]">
            {returning ? "Docket's terms got an update" : "One thing before you start"}
          </DialogTitle>
          <DialogDescription className="mx-auto mt-2 max-w-[340px] text-center text-[14px] leading-relaxed">
            {returning ? "Docket has new Terms of Service and a new Privacy Policy. Here's the short version." : "Docket's Terms of Service and Privacy Policy, in short."}
          </DialogDescription>

          <ul className="mt-6 flex flex-col gap-4">
            {POINTS.map((p) => (
              <li key={p.title} className="flex gap-3.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-overlay-hover text-foreground-muted">
                  {p.icon ? <p.icon className="size-[18px]" /> : <AskMark className="size-[18px]" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[14px] font-semibold leading-snug text-foreground">{p.title}</span>
                  <span className="mt-0.5 block text-[13px] leading-[1.45] text-foreground-muted">{p.body}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-[12px] leading-relaxed text-foreground-subtle">
            The full documents also cover limits on liability, how disputes work, and what happens to your data. They&apos;re worth a read.
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-3 border-t border-[var(--hairline,transparent)] px-7 pb-7 pt-4 max-md:pb-[max(1.75rem,env(safe-area-inset-bottom))]">
          <AgreeRow id="terms-gate-agree" checked={agreed} onChange={(v) => { setAgreed(v); if (v) setAttention(0); }} attention={attention || undefined} />
          {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
          <Button size="lg" className="h-12 text-[15px]" onClick={accept} disabled={saving} aria-disabled={!agreed}>
            {saving ? "Saving…" : "Agree and continue"}
          </Button>
          <a href="/api/auth/logout" className="self-center rounded-full px-3 py-1 text-[13px] font-medium text-foreground-subtle transition-colors hover:text-foreground">
            Not now, sign out
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}
