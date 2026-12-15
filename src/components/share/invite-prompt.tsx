"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Gift, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Collapse } from "@/components/motion/presence";
import { toast } from "sonner";
import { track } from "@/lib/marketing-analytics";
import { useMe } from "@/lib/hooks";
import { useRewards } from "@/lib/use-rewards";
import { useInviteGems } from "@/lib/use-invite-gems";
import { MOTION, CALM_EASE } from "@/lib/motion";
import { useBootRaw } from "@/components/boot-provider";
import { useBannerTurn } from "@/lib/today-banners";

/*
 * A quiet card on Today after your first full week: send a classmate your
 * invite link, you both get gems. It shares only the link (never your week,
 * classes or grades), leads Today's nudges above the hero (Today shows one
 * nudge at a time) and stays away for 45 days once closed.
 */
const KEY = "docket-invite-prompt-until";

export function InvitePrompt() {
  const inviteGems = useInviteGems().gems;
  const { data: me } = useMe();
  const rewards = useRewards();
  const [busy, setBusy] = useState(false);
  // Snoozed in this browser: the server knows too (boot cookie,
  // lib/boot.ts), so a closed card never flashes in on load.
  const snoozedUntil = Number(useBootRaw(KEY) ?? 0);
  const [now] = useState(() => Date.now());
  const [hidden, setHidden] = useState(() => snoozedUntil > now);
  const joined = me?.user?.createdAt;
  const settled = !!joined && now - new Date(joined).getTime() > 7 * 86400_000;
  const eligible = settled && rewards.enabled && !me?.user?.sharedViewer;
  // In the first paint or not this visit.
  const [atBoot] = useState(eligible);
  const show = useBannerTurn("invite", atBoot && !hidden && eligible);

  function snooze() {
    setHidden(true);
    try {
      localStorage.setItem(KEY, String(Date.now() + 45 * 86400_000));
    } catch {}
  }

  async function invite() {
    setBusy(true);
    try {
      const res = await fetch("/api/referrals");
      const data = (await res.json()) as { link?: string };
      if (!res.ok || !data.link) throw new Error();
      const text = `I use Docket to keep track of everything on Canvas. Join with my link and we both get ${inviteGems} gems:`;
      if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
        track("referral_share_clicked", { method: "share_sheet", placement: "today_prompt" });
        await navigator.share({ title: "Join me on Docket", text, url: data.link }).catch(() => {});
      } else {
        track("referral_share_clicked", { method: "copy_link", placement: "today_prompt" });
        await navigator.clipboard.writeText(`${text} ${data.link}`);
        toast.success("Invite copied. Paste it to a classmate.");
      }
    } catch {
      toast.error("Couldn't get your invite link. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AnimatePresence initial={false}>
        {show && (
          <Collapse noEnter>
            <motion.div
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
              className="promo-glass glass relative flex items-center gap-3 rounded-[var(--r-lg)] py-2.5 pl-2.5 pr-2.5"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                <Gift className="size-[18px]" weight="bold" />
              </span>
              <p className="min-w-0 flex-1 text-pretty text-[14px] leading-snug text-foreground">
                <span className="font-semibold">A week in. Know a classmate who&apos;d like this?</span>{" "}
                <span className="text-foreground-muted max-sm:hidden">Send them your link and you both get {inviteGems} gems.</span>
              </p>
              <Button size="sm" className="shrink-0" onClick={invite} disabled={busy}>
                Invite
              </Button>
              <button onClick={snooze} aria-label="Dismiss" className="hit-44 shrink-0 rounded-full p-1.5 text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground">
                <X className="size-4" />
              </button>
            </motion.div>
          </Collapse>
        )}
      </AnimatePresence>
    </>
  );
}
