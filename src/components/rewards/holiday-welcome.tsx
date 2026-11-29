"use client";

import { usePromptTurn } from "@/lib/prompt-queue";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { HolidayGlyph } from "@/components/rewards/holiday-art";
import { useRewards } from "@/lib/use-rewards";

const KEY = "docket-holiday-26-welcome";

/** Once per device when the season starts: what's new and where it is. */
export function HolidayWelcome() {
  const r = useRewards();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const on = r.enabled && !!r.holiday && !r.holiday.over;
  const turn = usePromptTurn("holiday-welcome", on && open, "nice");
  useEffect(() => {
    if (!on) return;
    let seen = true;
    try {
      seen = localStorage.getItem(KEY) === "1";
    } catch {}
    if (seen) return;
    const t = setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(t);
  }, [on]);
  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
  };
  if (!on) return null;
  return (
    <Dialog open={turn} onOpenChange={(v) => !v && close()}>
      <DialogContent className="max-w-md text-center">
        <div className="mx-auto flex -space-x-3 pt-2">
          {(["candycane", "gift", "snowman"] as const).map((a, i) => (
            <span key={a} className="grid size-16 place-items-center rounded-full bg-gradient-to-br from-rose-100 to-rose-300 shadow-sm ring-4 ring-[var(--surface)]" style={{ transform: `rotate(${(i - 1) * 8}deg)` }}>
              <HolidayGlyph art={a} className="size-11" />
            </span>
          ))}
        </div>
        <DialogTitle className="mt-3 text-[26px]">Happy holidays</DialogTitle>
        <DialogDescription className="text-[15px] leading-relaxed">
          Until Jan 4, finishing work earns candy canes, and each one counts as gems in Style. Holiday pieces are in Style too. Open an advent door each day until the 24th, and try the Christmas Eve background.
        </DialogDescription>
        <ul className="mt-2 flex flex-col gap-1.5 text-left text-[14px] text-foreground">
          <li className="rounded-[14px] bg-overlay-hover px-3.5 py-2.5"><b>Invite a friend:</b> double gems, plus a Gift box icon and 50 canes for you both.</li>
          <li className="rounded-[14px] bg-overlay-hover px-3.5 py-2.5"><b>Let it snow:</b> turn on gentle snow on the Holidays page.</li>
        </ul>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={close} className="h-11 flex-1 rounded-full bg-overlay-hover text-[15px] font-semibold text-foreground hover:bg-overlay-hover-strong">Later</button>
          <button type="button" onClick={() => { close(); router.push("/rewards?tab=advent"); }} className="glass-tint h-11 flex-1 rounded-full text-[15px] font-semibold text-accent-foreground">Open Holidays</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
