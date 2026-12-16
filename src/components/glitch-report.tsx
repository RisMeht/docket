"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { recentErrors, sendReport } from "@/lib/client-report";
import { pageShot } from "@/lib/page-shot";
import { haptic } from "@/lib/haptics";
import { openUi, useUiEvent } from "@/lib/ui-bus";

/**
 * "Report a glitch" (3.22.0): shake the phone, or tap Report a glitch in
 * More or Settings. It takes a picture of the screen first (before the
 * window opens), then sends it with the device, the page, the last errors
 * and a note to the admin Crash log (ClientReport kind "glitch").
 * Shake is on by default; Settings turns it off.
 */
export const SHAKE_KEY = "docket-shake-report";
export const shakeOn = () => {
  try { return localStorage.getItem(SHAKE_KEY) !== "0"; } catch { return true; }
};

type MotionPermission = { requestPermission?: () => Promise<"granted" | "denied"> };

/** iPhones ask before an app may read motion, and only after a tap. */
export async function askMotion(): Promise<boolean> {
  const DM = (typeof window !== "undefined" ? (window.DeviceMotionEvent as unknown as MotionPermission | undefined) : undefined);
  if (!DM?.requestPermission) return true;
  try { return (await DM.requestPermission()) === "granted"; } catch { return false; }
}

/** Three hard jolts within a second count as a shake (pure, for tests). */
export function isShake(times: number[], now: number): boolean {
  return times.filter((t) => now - t < 1000).length >= 3;
}

let shotPromise: Promise<string | null> | null = null;
/** Start the picture now (the window would otherwise be in it), then open. */
export function reportGlitch() {
  shotPromise = pageShot();
  openUi("glitch-report");
}

export function GlitchReport() {
  const [open, setOpen] = useState(false);
  const [shot, setShot] = useState<string | null>(null);
  const [withShot, setWithShot] = useState(true);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const jolts = useRef<number[]>([]);

  useUiEvent("glitch-report", () => {
    // pageShot copies the page synchronously, so it's taken before this opens.
    const shot = shotPromise ?? pageShot();
    shotPromise = null;
    // iPhones ask for motion access on a tap: this is one (shake to report).
    if (shakeOn()) void askMotion();
    setNote("");
    setWithShot(true);
    setShot(null);
    setOpen(true);
    void shot.then(setShot);
  });

  // Shake to report (phones). Ignored while the window is already open.
  useEffect(() => {
    if (!("DeviceMotionEvent" in window)) return;
    const onMotion = (e: DeviceMotionEvent) => {
      if (open || !shakeOn()) return;
      const a = e.acceleration ?? e.accelerationIncludingGravity;
      if (!a) return;
      const g = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0) - (e.acceleration ? 0 : 9.8);
      if (g < 14) return;
      const now = Date.now();
      jolts.current = [...jolts.current.filter((t) => now - t < 1000), now];
      if (isShake(jolts.current, now)) {
        jolts.current = [];
        haptic("tap");
        reportGlitch();
      }
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [open]);

  async function send() {
    setSending(true);
    const errors = recentErrors().map((e) => `${new Date(e.at).toISOString().slice(11, 19)} ${e.kind}: ${e.message}`).join("\n");
    const ok = await sendReport({
      kind: "glitch",
      name: "Glitch",
      message: note.trim().slice(0, 300) || "(no note)",
      note: note.trim() || undefined,
      detail: errors || undefined,
      screenshot: withShot ? shot : null,
    });
    setSending(false);
    if (ok) {
      haptic("success");
      toast.success("Thanks! Sent to the Docket team.");
      setOpen(false);
    } else {
      toast.error(`Couldn't send it${navigator.onLine ? "" : " (offline)"}. Try again in a moment.`);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogTitle>Report a glitch</DialogTitle>
        <DialogDescription>Something flash, jump or freeze? Say what happened. The picture, your device and the last errors go with it; nothing else.</DialogDescription>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="What happened? (optional)"
          className="mt-4 w-full resize-none rounded-[var(--radius-lg)] border border-border bg-surface/60 px-3.5 py-2.5 text-[15px] text-foreground outline-none placeholder:text-foreground-subtle focus:border-accent"
        />
        <div className="mt-3 flex items-center gap-3">
          <div className="grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-[var(--radius-md)] border border-border bg-overlay-hover">
            {shot ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shot} alt="Screenshot" className="size-full object-cover object-top" />
            ) : (
              <span className="px-1 text-center text-[11px] text-foreground-subtle">No picture</span>
            )}
          </div>
          <label className="flex min-w-0 flex-1 items-center justify-between gap-2 text-[14px] text-foreground">
            Include the picture
            <Switch checked={withShot && !!shot} disabled={!shot} onCheckedChange={setWithShot} />
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={send} disabled={sending}>{sending ? "Sending…" : "Send"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
