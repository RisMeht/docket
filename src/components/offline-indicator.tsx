"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { flushOutbox, setOutboxUser, takeFailed, useOutbox } from "@/lib/outbox";
import { useMe } from "@/lib/hooks";
import { startScanBackup } from "@/lib/scan/backup";

/** Sends what the outbox kept (lib/outbox.ts) on launch, when the signal
 * comes back, when the app comes to the front, and every 20 s while
 * anything waits; and shows one small pill while offline or syncing. A
 * fixed layer, so it never moves the page. */
export function OfflineIndicator() {
  const { offline, waiting, syncing } = useOutbox();
  const { data: me } = useMe();
  const uid = me?.user?.id ?? null;

  // Scans back up to this account (lib/scan/backup.ts).
  useEffect(() => { startScanBackup(uid); }, [uid]);

  useEffect(() => {
    setOutboxUser(uid);
    if (!uid) return;
    const go = () => void flushOutbox().then(() => {
      const n = takeFailed();
      if (n) toast.error(n === 1 ? "One change made offline couldn't be saved" : `${n} changes made offline couldn't be saved`);
    });
    go();
    const onVisible = () => { if (document.visibilityState === "visible") go(); };
    window.addEventListener("online", go);
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(go, 20_000);
    return () => {
      window.removeEventListener("online", go);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [uid]);

  const label = offline ? (waiting ? `Offline · ${waiting === 1 ? "1 change" : `${waiting} changes`} will sync` : "Offline · changes will sync") : syncing || waiting ? "Syncing…" : null;
  return (
    <AnimatePresence initial={false}>
      {label && (
        <motion.div
          key="outbox"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6, transition: { duration: 0.18 } }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="offline-pill glass pointer-events-none fixed z-[45] flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium text-foreground"
        >
          <span className={offline ? "size-2 rounded-full bg-warning" : "size-2 animate-pulse rounded-full bg-accent"} />
          {label}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
