"use client";

import { AnimatePresence, motion } from "framer-motion";
import { BellRing, CheckCircle2, CloudOff, Download, Share, Smartphone, SquarePlus, Zap } from "@/components/icons";
import { Panel } from "@/components/settings/panel";
import { Button } from "@/components/ui/button";
import { promptInstall, useInstallState } from "@/lib/install";

const PERKS = [
  { icon: Zap, text: "Opens full screen from your home screen" },
  { icon: BellRing, text: "Notifications before things are due" },
  { icon: CloudOff, text: "Works offline with your last-synced work" },
];

/** "Get the app": one tap where the browser can install it, simple
 * Add to Home Screen steps on iPhone, and a ✓ once it's installed. */
export function InstallAppPanel({ index = 0 }: { index?: number }) {
  const state = useInstallState();
  return (
    <Panel icon={Smartphone} tint="var(--accent)" title="Get the Docket app" description="Add Docket to your home screen or dock. No app store needed." index={index}>
      <AnimatePresence mode="popLayout" initial={false}>
        {state === "installed" ? (
          <motion.div key="installed" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-3 rounded-[16px] border border-success/20 bg-success-soft/40 p-3.5">
            <CheckCircle2 className="size-5 shrink-0 text-success" />
            <p className="text-[14px] font-semibold text-foreground">You&apos;re using the app.</p>
          </motion.div>
        ) : (
          <motion.div key={state ?? "loading"} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-col gap-4">
            <ul className="grid gap-2 sm:grid-cols-3">
              {PERKS.map((p) => (
                <li key={p.text} className="flex items-center gap-2.5 rounded-[14px] bg-overlay-hover px-3 py-2.5 text-[13px] font-medium leading-snug text-foreground">
                  <p.icon className="size-4 shrink-0 text-accent" />
                  {p.text}
                </li>
              ))}
            </ul>
            {state === "prompt" && (
              <Button className="self-start" onClick={() => void promptInstall()}>
                <Download /> Install Docket
              </Button>
            )}
            {state === "ios" && (
              <ol className="flex flex-col gap-2.5">
                <Step n={1}>
                  Tap <Share className="mx-0.5 inline size-4 -translate-y-px text-accent" /> <b>Share</b> at the bottom of Safari
                </Step>
                <Step n={2}>
                  Choose <SquarePlus className="mx-0.5 inline size-4 -translate-y-px text-accent" /> <b>Add to Home Screen</b>
                </Step>
                <Step n={3}>
                  Tap <b>Add</b> and Docket shows up with your other apps
                </Step>
              </ol>
            )}
            {state === "other" && (
              <p className="text-[14px] leading-relaxed text-foreground-muted">
                On your phone, open <b className="text-foreground">docketplanner.me</b>. In Safari on iPhone, tap Share → <b className="text-foreground">Add to Home Screen</b>; in
                Chrome on Android, tap <b className="text-foreground">Install app</b>. On a computer, Chrome and Edge show an install button in the address bar.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Panel>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 text-[14px] text-foreground">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-[12px] font-semibold text-accent-foreground">{n}</span>
      <span>{children}</span>
    </li>
  );
}
