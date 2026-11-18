"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

/** Deletes the account for good, after the student types their email. */
export function DeleteAccount({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Canvas sign-in accounts have a made-up address, so they type a phrase.
  const phrase = email.endsWith("@docket.local") ? "delete my account" : email;
  const match = typed.trim().toLowerCase() === phrase.toLowerCase();

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/user", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: typed }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't delete your account");
      window.location.href = "/?deleted=1";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete your account");
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] leading-relaxed text-foreground-muted">Removes your account, classes, tasks, notes, calendars, rewards and any extra workspaces from Docket. Your Canvas account isn&apos;t touched.</p>
        {/* Quiet on purpose: a big red button was the loudest thing on the
            first Settings page anyone opens. The confirm step stays strict. */}
        <button type="button" onClick={() => setOpen(true)} className="h-9 shrink-0 rounded-full border border-danger/35 px-4 text-[13px] font-semibold text-danger transition-colors hover:bg-danger/10">
          Delete account
        </button>
      </div>
      <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
        <DialogContent className="max-w-[420px]">
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription className="mt-1.5">This can&apos;t be undone. Type <span className="font-semibold text-foreground">{phrase}</span> to confirm.</DialogDescription>
          <Input className="mt-5" autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={phrase} autoComplete="off" />
          {error && <p className="mt-2 text-[13px] text-danger">{error}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" onClick={remove} disabled={!match || busy}>
              {busy ? "Deleting…" : "Delete forever"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
