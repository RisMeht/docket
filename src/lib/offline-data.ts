/** Wipe the data the app saved for offline use (on sign-out or switching
 * workspaces, so the next person or space never sees it). */
export function clearOfflineData() {
  try {
    navigator.serviceWorker?.controller?.postMessage("clear-data");
  } catch {}
}
