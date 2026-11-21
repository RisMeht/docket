"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Gift, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Collapse } from "@/components/motion/presence";
import { ShareWeekDialog } from "@/components/share/share-week";
import { useMe } from "@/lib/hooks";
import { useRewards } from "@/lib/use-rewards";
import { useInviteGems } from "@/lib/use-invite-gems";
import { MOTION, CALM_EASE } from "@/lib/motion";

/*
 * A quiet card on Today, once you've used Docket for a few days: invite a
 * friend, you both get gems. Opens Share my week (a picture with your link)
 * and comes back three weeks after you close it.
 */
const KEY = "docket-invite-prompt-until";

export function InvitePrompt() {
  const inviteGems = useInviteGems().gems;
  const { data: me } = useMe();
  const rewards = useRewards();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(() => {
    try {
      return typeof window !== "undefined" && Number(localStorage.getItem(KEY) ?? 0) > Date.now();
    } catch {
      return true;
    }
  });
  const joined = me?.user?.createdAt;
  const [now] = useState(() => Date.now());
  const settled = !!joined && now - new Date(joined).getTime() > 3 * 86400_000;
  const show = !hidden && settled && rewards.enabled && !me?.user?.sharedViewer;

  function snooze() {
    setHidden(true);
    try {
      localStorage.setItem(KEY, String(Date.now() + 21 * 86400_000));
    } catch {}
  }

  return (
    <>
      <AnimatePresence initial={false}>
        {show && (
          <Collapse>
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
              className="glass relative flex items-center gap-3 rounded-[var(--radius-lg)] py-2.5 pl-4 pr-2.5"
            >
              <Gift className="size-4 shrink-0 text-accent" />
              <p className="min-w-0 flex-1 text-[14px] text-foreground">
                <span className="font-semibold">Know someone on Canvas?</span>{" "}
                <span className="text-foreground-muted max-sm:hidden">Invite a friend and you both get {inviteGems} gems.</span>
              </p>
              <Button size="sm" className="shrink-0" onClick={() => setOpen(true)}>
                Invite
              </Button>
              <button onClick={snooze} aria-label="Dismiss" className="shrink-0 rounded-full p-1.5 text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground">
                <X className="size-4" />
              </button>
            </motion.div>
          </Collapse>
        )}
      </AnimatePresence>
      <ShareWeekDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
