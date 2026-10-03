import { clearOfflineData } from "@/lib/offline-data";
import { parseAppearance } from "@/lib/workspace-appearance";

export const WS_SCENE_KEY = "docket-scene-workspace";

/**
 * Moves the session to another workspace and reloads. A hard navigation on
 * purpose: SWR caches are keyed by URL, not account, so a client-side
 * transition would briefly show the old workspace's data.
 */
export async function switchWorkspace(userId: string) {
  clearOfflineData();
  const res = await fetch("/api/workspaces/switch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  });
  if (!res.ok) throw new Error("Couldn't switch workspaces");
  try {
    localStorage.removeItem(WS_SCENE_KEY);
  } catch {}
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload on purpose (see above)
  window.location.href = "/today";
}

export { parseAppearance };
