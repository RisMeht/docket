"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { Bug } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea, Label } from "@/components/ui/input";

export function ReportBugDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const pathname = usePathname();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/bug-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, pageUrl: pathname }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Couldn't send that");
      toast.success("Thanks — sent to the team.");
      setMessage("");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send that");
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <div className="flex size-9 items-center justify-center rounded-full bg-accent-soft">
            <Bug className="size-4 text-accent" />
          </div>
          <DialogTitle className="pt-2">Report a bug or request</DialogTitle>
          <DialogDescription>Tell us what's wrong or what you'd like to see — it goes straight to the team.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div>
            <Label className="mb-1.5 block">What's going on?</Label>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Something's broken, or here's an idea…"
              rows={5}
              required
              maxLength={2000}
              autoFocus
            />
          </div>
          <Button type="submit" disabled={sending || !message.trim()} size="lg">
            {sending ? "Sending…" : "Send"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
