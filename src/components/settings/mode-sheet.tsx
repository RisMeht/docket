"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ModePicker } from "@/components/settings/mode-picker";
import { usePromptTurn } from "@/lib/prompt-queue";
import { useFun } from "@/lib/use-fun";
import { useMe } from "@/lib/hooks";
import { isNewAccount } from "@/lib/fun-mode";

/*
 * Asked once, for accounts that haven't chosen Simple or Fun (students from
 * before Simple, or a new account that skipped onboarding). Closing it keeps
 * what they have now and counts as their answer, so it never comes back.
 * Settings > Features changes it any time.
 */
export function ModeSheet() {
  const { ask, fun, choose } = useFun();
  const [closed, setClosed] = useState(false);
  // A new account that skipped onboarding never had the old Docket: no
  // "got simpler", no talk of streaks they never had.
  const { data: me } = useMe();
  const fresh = isNewAccount(me?.user?.createdAt);
  const turn = usePromptTurn("mode-sheet", ask && !closed, "nice");

  const keep = () => {
    setClosed(true);
    if (ask) void choose(fun).catch(() => {});
  };

  return (
    <Dialog open={turn} onOpenChange={(v) => !v && keep()}>
      <DialogContent className="max-w-[460px] p-5 sm:p-6">
        <DialogTitle className="text-[19px] font-semibold tracking-tight">{fresh ? "How do you want Docket?" : "Docket got simpler"}</DialogTitle>
        <DialogDescription className="mt-1 text-[14px] leading-snug text-foreground-muted">
          {fresh ? "Just your planner, or with streaks and rewards. You can switch any time in Settings." : "Pick how you want it. Streaks, gems and everything you earned stay saved either way, and you can switch in Settings."}
        </DialogDescription>
        <div className="mt-4">
          <ModePicker onChosen={() => setClosed(true)} />
        </div>
        <button type="button" onClick={keep} className="glass-control mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full px-4 text-[15px] font-semibold text-foreground">
          {fresh ? "Keep it simple" : "Keep it as it is"}
        </button>
      </DialogContent>
    </Dialog>
  );
}
