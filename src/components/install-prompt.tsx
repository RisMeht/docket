"use client";
import { MOTION, CALM_EASE } from "@/lib/motion";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Collapse } from "@/components/motion/presence";
import { Download, Share, SquarePlus, X } from "@/components/icons";
import { Button } from "@/components/ui/button";

const DISMISS_KEY = "docket-install-dismissed";

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isPhone = () => window.matchMedia("(max-width: 767px)").matches || isIos();

/**
 * "Get the app" card on phones: one tap to install on Android/Chrome
 * (the browser's own prompt), simple Share → Add to Home Screen steps on
 * iPhone. Hidden once installed or dismissed.
 */
export function InstallPrompt() {
  const [mode, setMode] = useState<"android" | "ios" | null>(null);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISS_KEY) === "1";
    } catch {}
    if (dismissed || isStandalone() || !isPhone()) return;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setMode("android");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const t = setTimeout(() => {
      if (isIos()) setMode("ios");
    }, 0);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      clearTimeout(t);
    };
  }, []);

  function dismiss() {
    setMode(null);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
  }

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    if (outcome === "accepted") dismiss();
  }

  return (
    <AnimatePresence initial={false}>
      {mode && (
        <Collapse>
        <motion.div
          initial={{ opacity: 0, y: -6 }}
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
