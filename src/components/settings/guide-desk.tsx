"use client";

import { useState } from "react";
import Link from "next/link";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Check, Send, Star } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useMe } from "@/lib/hooks";

const PERKS = [
  "A gold star on your avatar and a Guide tag.",
  "A weekly gem stipend, kudos to give, and a shout on your league board.",
  "A vote on what Docket builds next, and free exclusive items on the Guide shelf.",
  "Your ideas and bug reports go to the top of the list, tagged Guide.",
];

/** Shown only to Docket Guides: what you get, and a direct line for ideas. */
export function GuideDesk() {
  const { data: me } = useMe();
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState(false);
  if (!me?.user?.isGuide) return null;
  const since = me.user.guideSince ? DateTime.fromISO(me.user.guideSince).toFormat("LLLL yyyy") : null;

  async function send() {
    if (!idea.trim() || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/bug-reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: idea.trim(), pageUrl: "/settings", kind: "idea" }) });
      if (!res.ok) throw new Error();
      toast.success("Sent straight to the top");
      setIdea("");
    } catch {
      toast.error("Couldn't send that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-b from-amber-300 to-amber-500 text-white shadow-[0_8px_18px_-8px_rgba(245,158,11,0.9)]">
          <Star className="size-5" weight="bold" />
        </span>
        <div>
          <p className="text-[15px] font-semibold text-foreground">Docket Guide</p>
          <p className="text-[12.5px] text-foreground-muted">{since ? `Since ${since}. ` : ""}Thanks for being one of the people who makes Docket better.</p>
        </div>
      </div>
      <ul className="flex flex-col gap-1.5">
        {PERKS.map((p) => (
          <li key={p} className="flex gap-2.5 text-[13.5px] text-foreground-muted">
            <Check className="mt-0.5 size-4 shrink-0 text-emerald-500" weight="bold" />
            {p}
          </li>
        ))}
      </ul>
      <Link href="/guide" className="glass-tint flex h-11 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-accent-foreground">
        <Star className="size-4" weight="bold" /> Open your Guide dashboard
      </Link>
      <div className="glass-field flex flex-col gap-2 rounded-[14px] p-2.5">
        <textarea value={idea} onChange={(e) => setIdea(e.target.value)} rows={3} maxLength={2000} placeholder="Got an idea, or something that annoys you? Tell me." className="min-h-16 w-full resize-none bg-transparent px-1.5 py-1 text-[14px] outline-none placeholder:text-foreground-subtle" />
        <div className="flex justify-end">
          <Button size="sm" onClick={() => void send()} disabled={!idea.trim() || busy}>
            <Send /> {busy ? "Sending…" : "Send idea"}
          </Button>
        </div>
      </div>
    </div>
  );
}
