/*
 * After a deploy, a tab that's still open runs the old build. Its page code
 * and pop-ups load lazily, and Vercel only serves the current build's files
 * at docketplanner.me (Turbopack's chunk loader doesn't send the deployment
 * id), so the next lazy piece 404s and React showed "Docket can't reach its
 * data right now", retrying the same missing file forever. Here: spot those
 * errors, and reload into the new build instead (at most once a minute, so a
 * real outage can't loop).
 */

const LAST = "docket-build-reload";

/** A failed load of the app's own code: chunk 404s, a CSS chunk, or a
 * dynamic import Turbopack, webpack or the browser gave up on. */
export function isStaleBuildError(e: unknown): boolean {
  const name = (e as { name?: string } | null)?.name ?? "";
  const msg = String((e as { message?: string } | null)?.message ?? e ?? "");
  return (
    name === "ChunkLoadError" ||
    /Failed to load chunk|Loading chunk [\w-]+ failed|Loading CSS chunk|ChunkLoadError|error loading dynamically imported module|Failed to fetch dynamically imported module|Importing a module script failed|_next\/static\/[^ ]*\.(js|css)/i.test(msg)
  );
}

/** Reloads once (not twice within a minute). Returns whether it did. */
export function reloadForNewBuild(now = Date.now()): boolean {
  if (typeof window === "undefined") return false;
  try {
    const last = Number(sessionStorage.getItem(LAST) ?? 0);
    if (now - last < 60_000) return false;
    sessionStorage.setItem(LAST, String(now));
  } catch { /* storage blocked: still reload once */ }
  window.location.reload();
  return true;
}

/** The build this page came from. Next reads data-dpl-id off <html> at
 * start-up (and removes it), keeping it as self.NEXT_DEPLOYMENT_ID. */
export function pageBuild(): string | null {
  if (typeof window === "undefined") return null;
  const id = (window as unknown as { NEXT_DEPLOYMENT_ID?: unknown }).NEXT_DEPLOYMENT_ID;
  return typeof id === "string" && id ? id : (document.documentElement.dataset.dplId ?? null);
}

/** Tells the server what went wrong, so causes show up in the logs. No
 * personal data: the error's name, a short message, the path and digest. */
export function reportClientError(kind: string, e: unknown, digest?: string) {
  try {
    const err = e as { name?: string; message?: string } | null;
    const body = JSON.stringify({
      kind,
      name: String(err?.name ?? "Error").slice(0, 60),
      message: String(err?.message ?? e ?? "").replace(/[^\s@]+@[^\s@]+/g, "<email>").slice(0, 300),
      path: location.pathname.slice(0, 120),
      digest: digest?.slice(0, 40),
      build: pageBuild()?.slice(0, 40),
      online: navigator.onLine,
    });
    void fetch("/api/client-error", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch { /* never throw from the reporter */ }
}
