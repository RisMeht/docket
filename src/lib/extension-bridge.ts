/** Talks to the Docket browser extension through its content script on
 * this page (see extension/docket-bridge.js). Returns null if the
 * extension isn't installed in this browser. */
function request<T>(type: string, timeoutMs: number): Promise<T | null> {
  return new Promise((resolve) => {
    const id = Math.random().toString(36).slice(2);
    const onMessage = (e: MessageEvent) => {
      if (e.source !== window || e.data?.source !== "docket-extension" || e.data.id !== id) return;
      window.removeEventListener("message", onMessage);
      clearTimeout(timer);
      resolve(e.data as T);
    };
    const timer = setTimeout(() => {
      window.removeEventListener("message", onMessage);
      resolve(null);
    }, timeoutMs);
    window.addEventListener("message", onMessage);
    window.postMessage({ source: "docket-app", type, id }, "*");
  });
}

export async function extensionInstalled(): Promise<boolean> {
  return Boolean(await request("PING", 800));
}

export interface ExtensionSyncResult {
  ok: boolean;
  error?: string;
  needsLogin?: boolean;
  data?: { coursesFound: number; assignmentsFound: number };
}

export async function syncViaExtension(): Promise<ExtensionSyncResult | null> {
  if (!(await extensionInstalled())) return null;
  const reply = await request<{ result?: ExtensionSyncResult }>("SYNC_NOW", 120_000);
  return reply?.result ?? { ok: false, error: "The extension didn't answer in time" };
}
