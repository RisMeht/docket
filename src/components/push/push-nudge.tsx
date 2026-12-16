"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { onSignal } from "@/lib/ui-bus";
import { isStandalone } from "@/lib/install";
import { enablePush, getPushState } from "@/lib/push-client";
import { FIRST_OPEN_KEY, NUDGE_KEY, shouldNudgePush } from "@/lib/push-nudge";

/** Offers notifications once, just after the student adds a task (see
 * lib/push-nudge for the rules). */
export function PushNudge() {
  useEffect(() => {
    try { if (!localStorage.getItem(FIRST_OPEN_KEY)) localStorage.setItem(FIRST_OPEN_KEY, String(Date.now())); } catch { return; }
    return onSignal(async (s) => {
      if (s.name !== "task-created") return;
      let asked = true, firstOpen: number | null = null;
      try { asked = !!localStorage.getItem(NUDGE_KEY); firstOpen = Number(localStorage.getItem(FIRST_OPEN_KEY)) || null; } catch { return; }
      const state = await getPushState().catch(() => "unsupported");
      if (!shouldNudgePush({ standalone: isStandalone(), state, asked, firstOpen, now: Date.now() })) return;
      try { localStorage.setItem(NUDGE_KEY, String(Date.now())); } catch { /* still ask once this session */ }
      // After the "Task added" message has had its moment.
      setTimeout(() => {
        toast("Want a ping before things are due?", {
          description: "Docket can remind you on this phone. Change it any time in Settings.",
          duration: 12000,
          action: {
            label: "Turn on",
            onClick: () => {
              void enablePush().then((st) => {
                if (st === "on") toast.success("Reminders are on");
                else if (st === "denied") toast("Notifications are off for Docket. Turn them on in your phone's Settings.");
              }).catch(() => toast.error("Couldn't turn on reminders. Try again from Settings."));
            },
          },
        });
      }, 1800);
    });
  }, []);
  return null;
}
