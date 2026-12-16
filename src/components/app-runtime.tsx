"use client";
import { CALM_TRANSITION } from "@/lib/motion";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CloudOff } from "@/components/icons";
import { useAssignments } from "@/lib/hooks";
import { openUi, type UiTarget } from "@/lib/ui-bus";
import { draftFromShare, setQuickAddDraft } from "@/lib/quick-add-draft";
import { installReporter } from "@/lib/client-report";
import { ScanRecovery } from "@/components/scan/scan-recovery";
import { OfflineIndicator } from "@/components/offline-indicator";
import { GlitchReport } from "@/components/glitch-report";
import { ShareSheet } from "@/components/share-sheet";
import { CanvasImportPill } from "@/components/canvas/canvas-import-pill";
// Imported early so the browser's one-time install offer is never missed.
import "@/lib/install";

const ACTIONS: Record<string, UiTarget> = { "new-task": "new-task", search: "search", plan: "plan-tomorrow", assistant: "assistant" };

/**
 * The bits that make Docket behave like an installed app:
 *  - the service worker (offline + notifications) is always on
 *  - an "Offline" pill when there's no signal
 *  - the home-screen icon shows a badge: due today + missing
 *  - icon shortcuts (long-press the app icon) open the right window
 */
export function AppRuntime() {
  const online = useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine,
    () => true
  );
  const [backOnline, setBackOnline] = useState(false);
  const { assignments } = useAssignments();
  const router = useRouter();

  // The Mac and iPhone apps' menus and shortcuts move between pages
  // without reloading the app.
  useEffect(() => {
    window.__docketNavigate = (path) => router.push(path);
    return () => { delete window.__docketNavigate; };
  }, [router]);

  // Crashes and errors go to the admin's crash log (lib/client-report.ts).
  useEffect(() => { installReporter(); }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);

  // A quick "Back online" after a dropout.
  useEffect(() => {
    if (online) return;
    return () => {
      setBackOnline(true);
      setTimeout(() => setBackOnline(false), 2200);
    };
  }, [online]);

  // Home-screen badge.
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (!nav.setAppBadge) return;
    const n = assignments.filter((a) => !a.hidden && (a.status === "missing" || a.status === "overdue" || a.status === "due_today")).length;
    (n > 0 ? nav.setAppBadge(n) : nav.clearAppBadge?.())?.catch(() => {});
  }, [assignments]);

  // ?action=new-task etc. (from the app icon's shortcuts menu).
  useEffect(() => {
    const url = new URL(window.location.href);
    // Shared to Docket (manifest share_target): a new task, filled in.
    const shared = ["share_title", "share_text", "share_url"].some((k) => url.searchParams.has(k));
    if (shared) {
      const d = draftFromShare({ title: url.searchParams.get("share_title"), text: url.searchParams.get("share_text"), url: url.searchParams.get("share_url") });
      for (const k of ["share_title", "share_text", "share_url"]) url.searchParams.delete(k);
      window.history.replaceState(null, "", url.pathname + url.search);
      if (d) { setQuickAddDraft(d); setTimeout(() => openUi("new-task"), 400); }
      return;
    }
    const target = ACTIONS[url.searchParams.get("action") ?? ""];
    if (!target) return;
    url.searchParams.delete("action");
    window.history.replaceState(null, "", url.pathname + url.search);
    setTimeout(() => openUi(target), 400);
  }, []);

  const show = !online || backOnline;
  return (
    <>
    <ScanRecovery />
    <OfflineIndicator />
    <GlitchReport />
    <ShareSheet />
    <CanvasImportPill />
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: -16, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -16, scale: 0.985 }}
          transition={{ ...CALM_TRANSITION }}
          className="pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+10px)] z-[150] -translate-x-1/2"
        >
          <span
            className={
              "flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold shadow-[0_10px_30px_-10px_rgba(0,0,0,0.4)] " +
              (online ? "bg-success text-white" : "bg-foreground text-background")
            }
          >
            {!online && <CloudOff className="size-4" />}
            {online ? "Back online" : "Offline. Showing what was saved."}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}
