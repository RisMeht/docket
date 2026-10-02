"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Collapse } from "@/components/motion/presence";
import { toast } from "sonner";
import { BellRing, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { disablePush, enablePush, getPushState, refreshPushSubscription, type PushState } from "@/lib/push-client";

// Last known state, kept for the session: checking it is async, so
// without this every visit to Today drew the page first and then dropped
// the notifications card in on top, shoving everything down.
let knownPushState: PushState | null = null;

function usePushState() {
  const [state, setStateRaw] = useState<PushState | null>(knownPushState);
  const setState = (s: PushState) => {
    knownPushState = s;
    setStateRaw(s);
  };
  useEffect(() => {
    getPushState()
      .then((s) => {
        knownPushState = s;
        setStateRaw(s);
      })
      .catch(() => setStateRaw("unsupported"));
    refreshPushSubscription();
  }, []);
  return [state, setState] as const;
}

async function turnOn(setState: (s: PushState) => void) {
  try {
    const s = await enablePush();
    setState(s);
    if (s === "on") {
      toast.success("Notifications on");
      fetch("/api/push/test", { method: "POST" }).catch(() => {});
    } else if (s === "denied") {
      toast.error("Notifications are blocked — allow them for docketplanner.me in your browser settings");
    }
  } catch (err) {
    toast.error(err instanceof Error ? err.message : "Couldn't turn on notifications");
  }
}

function InstallSteps() {
  return (
    <p className="text-[12.5px] leading-relaxed text-foreground-muted">
      On iPhone, notifications work once Docket is on your Home Screen: tap <Share className="inline size-3.5 -translate-y-px" /> <b className="text-foreground">Share</b> →{" "}
      <b className="text-foreground">Add to Home Screen</b>, open Docket from there, and turn this on.
    </p>
  );
}

/** Settings row: the on/off switch plus a test button. Opens smoothly once
 * the (async) push state is known instead of popping in. */
export function PushSettings() {
  const [state, setState] = usePushState();
  return (
    <AnimatePresence initial={false}>
      {state !== null && (
        <Collapse key="push-settings">
          <PushSettingsInner state={state} setState={setState} />
        </Collapse>
      )}
    </AnimatePresence>
  );
}

function PushSettingsInner({ state, setState }: { state: PushState; setState: (s: PushState) => void }) {
  const [busy, setBusy] = useState(false);

  return (
    <div className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-accent-soft text-accent">
            <BellRing className="size-4" />
          </div>
          <span className="min-w-0">
            <span className="block text-[13px] font-medium text-foreground">Phone &amp; browser notifications</span>
            <span className="block text-[12px] text-foreground-subtle">Due-soon nudges, new announcements and teacher messages. Never blocked by school email.</span>
          </span>
        </span>
        {(state === "on" || state === "off") && (
          <div className="flex items-center gap-2">
            {state === "on" && (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const res = await fetch("/api/push/test", { method: "POST" });
                  setBusy(false);
                  if (res.ok) toast.success("Sent — check your notifications");
                  else toast.error((await res.json().catch(() => ({}))).error ?? "Couldn't send");
                }}
              >
                Test
              </Button>
            )}
            <Switch
              checked={state === "on"}
              disabled={busy}
              onCheckedChange={async (v) => {
                setBusy(true);
                if (v) await turnOn(setState);
                else setState(await disablePush());
                setBusy(false);
              }}
            />
          </div>
        )}
      </div>
      {state === "needs-install" && <InstallSteps />}
      {state === "denied" && (
        <div className="rounded-[var(--radius-md)] bg-overlay-hover px-3 py-2.5 text-[12.5px] leading-relaxed text-foreground-muted">
          <p className="font-semibold text-foreground">Notifications are turned off for Docket in this browser</p>
          <ol className="mt-1 list-decimal pl-4">
            <li>Click the icon at the left of the address bar (next to the site name).</li>
            <li>
              Set <b className="text-foreground">Notifications</b> to <b className="text-foreground">Allow</b>, then reload this page.
            </li>
          </ol>
          <p className="mt-1.5">
            Greyed out? Your school manages this browser. Turn them on from Docket on your phone (add it to your Home Screen) or a personal browser
            profile instead.
          </p>
        </div>
      )}
      {state === "unsupported" && <p className="text-[12.5px] text-foreground-muted">This browser doesn&apos;t support notifications.</p>}
    </div>
  );
}

const DISMISS_KEY = "docket-push-prompt-dismissed";

/** A one-time card inviting the student to turn notifications on. */
export function PushPrompt() {
  const [state, setState] = usePushState();
  // Nothing renders until the push state loads client-side, so reading
  // storage here can't cause a hydration mismatch.
  const [dismissed, setDismissed] = useState(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  }

  // On an iPhone that hasn't installed Docket yet, the install card covers this.
  const show = !dismissed && state === "off";
  return (
    <AnimatePresence initial={false}>
      {show && (
        <Collapse>
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="glass relative flex items-start gap-3 rounded-[var(--radius-lg)] p-4"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <BellRing className="size-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-foreground">Get a heads-up before things are due</p>
            <p className="text-[13px] text-foreground-muted">Notifications for due-soon work, new announcements and teacher messages.</p>
            <Button size="sm" className="mt-2.5" onClick={() => turnOn(setState)}>
              Turn on notifications
            </Button>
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
