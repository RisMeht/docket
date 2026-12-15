"use client";
import { MOTION, CALM_EASE } from "@/lib/motion";

import { cn } from "@/lib/utils";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Collapse } from "@/components/motion/presence";
import { toast } from "sonner";
import { BellRing, Share, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { disablePush, enablePush, getPushState, refreshPushSubscription, type PushState } from "@/lib/push-client";
import { useBootRaw } from "@/components/boot-provider";
import { useBannerTurn } from "@/lib/today-banners";

// Last known state. Checking it is async, so without a remembered answer
// Today drew first and then dropped the notifications card in on top. It's
// kept in memory for the session and in storage across visits, and read
// before the first paint (layout effect) so the card is simply there.
const STATE_KEY = "docket-push-state";
let knownPushState: PushState | null = null;
function remember(s: PushState) {
  knownPushState = s;
  try {
    localStorage.setItem(STATE_KEY, s);
  } catch {}
}

const noSubscribe = () => () => {};
function readCached(): PushState | null {
  try {
    return localStorage.getItem(STATE_KEY) as PushState | null;
  } catch {
    return null;
  }
}

function usePushState() {
  // The remembered answer, on the server too (cookie, lib/boot.ts), then
  // the live check confirms it.
  const boot = useBootRaw(STATE_KEY) as PushState | null;
  const cached = useSyncExternalStore(noSubscribe, readCached, () => boot);
  const [live, setLive] = useState<PushState | null>(knownPushState);
  const setState = (s: PushState) => {
    remember(s);
    setLive(s);
  };
  useEffect(() => {
    getPushState()
      .then((s) => {
        remember(s);
        setLive(s);
      })
      .catch(() => setLive("unsupported"));
    refreshPushSubscription();
  }, []);
  // fromCache: the card can just be there, no entrance.
  return [live ?? cached, setState, cached !== null] as const;
}

async function turnOn(setState: (s: PushState) => void) {
  try {
    const s = await enablePush();
    setState(s);
    if (s === "on") {
      toast.success("Notifications on");
      fetch("/api/push/test", { method: "POST" }).catch(() => {});
    } else if (s === "denied") {
      toast.error("Notifications are blocked. Allow them for docketplanner.me in your browser settings.");
    }
  } catch (err) {
    toast.error(err instanceof Error ? err.message : "Couldn't turn on notifications");
  }
}

function InstallSteps() {
  return (
    <p className="text-[13px] leading-relaxed text-foreground-muted">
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
    <div className="flex flex-col gap-3 border-t border-[var(--hairline)] pt-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex min-w-0 flex-1 items-center gap-3.5">
          <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-[11px] transition-colors duration-300", state === "on" ? "bg-accent-soft text-accent" : "bg-overlay-hover text-foreground-subtle")}>
            <BellRing className="size-4" />
          </div>
          <span className="min-w-0">
            <span className="block text-[14px] font-medium text-foreground">{state === "on" ? "Notifications are on" : "Allow notifications"}</span>
            <span className="block text-[12px] leading-relaxed text-foreground-subtle">{state === "on" ? "You'll get a ping before things are due." : "Get a ping before things are due."}</span>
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
                  if (res.ok) toast.success("Sent. Check your notifications.");
                  else toast.error((await res.json().catch(() => ({}))).error ?? "Couldn't send");
                }}
              >
                Send a test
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
        <div className="rounded-[var(--radius-md)] bg-overlay-hover px-3 py-2.5 text-[13px] leading-relaxed text-foreground-muted">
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
      {state === "unsupported" && <p className="text-[13px] text-foreground-muted">This browser doesn&apos;t support notifications.</p>}
    </div>
  );
}

const DISMISS_KEY = "docket-push-prompt-dismissed";

/** A one-time card inviting the student to turn notifications on. */
export function PushPrompt() {
  const [state, setState] = usePushState();
  // Decided for the first paint, from what this browser last knew (boot
  // cookies, lib/boot.ts): the card is in the page from the start or not
  // at all this visit. It never drops in on top of Today after it drew.
  const bootDismissed = useBootRaw(DISMISS_KEY) === "1";
  const bootState = useBootRaw(STATE_KEY);
  const [shownAtBoot] = useState(() => !bootDismissed && bootState === "off");
  const [dismissed, setDismissed] = useState(bootDismissed);

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  }

  // On an iPhone that hasn't installed Docket yet, the install card covers this.
  const show = useBannerTurn("push", shownAtBoot && !dismissed && state === "off");
  return (
    <AnimatePresence initial={false}>
      {show && (
        <Collapse noEnter>
        <motion.div
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
          className="glass relative flex items-center gap-3 rounded-[var(--radius-lg)] py-2.5 pl-4 pr-2.5"
        >
          <BellRing className="size-4 shrink-0 text-accent" />
          <p className="min-w-0 flex-1 text-[14px] text-foreground">
            <span className="font-semibold">Get a heads-up before things are due.</span>{" "}
            <span className="text-foreground-muted max-sm:hidden">Due-soon work, announcements and teacher messages.</span>
          </p>
          <Button size="sm" className="shrink-0" onClick={() => turnOn(setState)}>
            Turn on
          </Button>
          <button onClick={dismiss} aria-label="Dismiss" className="hit-44 shrink-0 rounded-full p-1.5 text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground">
            <X className="size-4" />
          </button>
        </motion.div>
        </Collapse>
      )}
    </AnimatePresence>
  );
}
