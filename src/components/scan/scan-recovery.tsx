"use client";
/*
 * After a scan was cut off (the phone reloaded or killed the tab while the
 * scanner was open), the pages are still on the device (lib/scan/session).
 * On the next load this reports the cut-off once to the crash log and
 * offers "Resume your scan?", which goes back to where the scan was made
 * and reopens the scanner with every page.
 */
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { endSession, readSession, RESUME_EVENT, RESUME_KEY, resumable, writeMeta } from "@/lib/scan/session";
import { ScanIcon } from "@/components/scan/scan-icon";
import { sendReport } from "@/lib/client-report";

export function ScanRecovery() {
  const router = useRouter();
  useEffect(() => {
    let dead = false;
    const t = window.setTimeout(async () => {
      if (dead || document.querySelector("[data-scan-ui]")) return;
      const s = await readSession();
      if (dead || !s || !s.meta.open) return;
      if (!resumable(s)) { void endSession(); return; }
      const mins = Math.round((Date.now() - s.meta.updatedAt) / 60000);
      if (!s.meta.reported) {
        void sendReport({ kind: "scan-interrupted", name: "Reload", message: `Scan cut off at "${s.meta.stage ?? "?"}" with ${s.pages.length} page(s), ${mins} min ago`, detail: `pages ready: ${s.pages.filter((p) => p.quad).length}/${s.pages.length}` });
      }
      void writeMeta({ open: false, reported: true });
      const n = s.pages.length;
      toast(n === 1 ? "Your scan was interrupted. Its page is safe." : `Your scan was interrupted. All ${n} pages are safe.`, {
        duration: 15000,
        icon: <ScanIcon className="size-4 text-accent" />,
        action: {
          label: "Resume",
          onClick: () => {
            try { sessionStorage.setItem(RESUME_KEY, "1"); } catch { /* storage off */ }
            const here = s.meta.path && (s.meta.path.startsWith("/scans") || s.meta.assignmentId) ? s.meta.path : "/scans";
            // Already there: the page opens the scanner itself; else go back there.
            if (location.pathname === here) window.dispatchEvent(new Event(RESUME_EVENT));
            else router.push(`${here}?scan=1`);
          },
        },
      });
    }, 1200);
    return () => { dead = true; window.clearTimeout(t); };
  }, [router]);
  return null;
}
