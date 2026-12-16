/** Wipe the data the app saved for offline use (on sign-out or switching
 * workspaces, so the next person or space never sees it). */
export function clearOfflineData() {
  try {
    navigator.serviceWorker?.controller?.postMessage("clear-data");
  } catch {}
}

/** Signing out only: the scans kept on this device go too (lib/scan/library),
 * and any scan in progress (lib/scan/session). */
export function clearScansOnDevice() {
  try {
    // Changes made offline (lib/outbox.ts) belong to the person signing out.
    localStorage.removeItem("docket-outbox");
    indexedDB.deleteDatabase("docket-scans");
    indexedDB.deleteDatabase("docket-scan-session");
    indexedDB.deleteDatabase("docket-share");
  } catch {}
}
