"use client";
import { MOTION, CALM_EASE } from "@/lib/motion";

import { useState } from "react";
import { useBootEnv, useBootRaw } from "@/components/boot-provider";
import { promptInstall } from "@/lib/install";
import { AnimatePresence, motion } from "framer-motion";
import { Collapse } from "@/components/motion/presence";
import { Download, Share, SquarePlus, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useBannerTurn } from "@/lib/today-banners";

const DISMISS_KEY = "docket-install-dismissed";

/**
 * "Get the app" card on phones: one tap to install on Android/Chrome
 * (the browser's own prompt), simple Share → Add to Home Screen steps on
 * iPhone. Hidden once installed or dismissed.
 *
 * Decided for the first paint from what the server knows (the device, and
 * this browser's boot cookies: dismissed, opened from the home screen, the
 * browser offered installing before; lib/boot.ts). It's in the page from
 * the start or not at all, never dropped in after Today drew.
 */
export function InstallPrompt() {
  const env = useBootEnv();
  const dismissedAtBoot = useBootRaw(DISMISS_KEY) === "1";
  const [mode, setMode] = useState<"android" | "ios" | null>(() =>
    dismissedAtBoot || !env.phone || env.standalone ? null : env.ios ? "ios" : env.installable ? "android" : null
  );

  function dismiss() {
    setMode(null);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
  }

  async function install() {
    if (await promptInstall()) dismiss();
  }

  const turn = useBannerTurn("install", !!mode);
  return (
    <AnimatePresence initial={false}>
      {mode && turn && (
        <Collapse noEnter>
        <motion.div
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
          className="glass relative flex items-start gap-3 overflow-hidden rounded-[var(--radius-lg)] p-4"
        >
          <div className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-accent text-accent-foreground">
            <Download className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-foreground">Get the Docket app</p>
            {mode === "android" ? (
              <>
                <p className="text-[13px] text-foreground-muted">Full screen, on your home screen, with notifications.</p>
                <Button size="sm" className="mt-2.5" onClick={install}>
                  Install
                </Button>
              </>
            ) : (
              <p className="mt-0.5 text-[13px] leading-relaxed text-foreground-muted">
                Tap <Share className="inline size-3.5 -translate-y-px text-accent" /> <b className="text-foreground">Share</b>, then{" "}
                <SquarePlus className="inline size-3.5 -translate-y-px text-accent" /> <b className="text-foreground">Add to Home Screen</b>. Opens full
                screen, like an app, and can send notifications.
              </p>
            )}
          </div>
          <button onClick={dismiss} aria-label="Dismiss" className="rounded-full p-1 text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground">
            <X className="size-4" />
          </button>
        </motion.div>
        </Collapse>
      )}
    </AnimatePresence>
  );
}
