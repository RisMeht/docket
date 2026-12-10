import { cache } from "react";
import { headers } from "next/headers";
import { withSharedUser } from "@/lib/auth";
import { preloadReads } from "@/lib/batch-routes";

/*
 * First-paint data, read on the server. The app layout answers the reads
 * every page's shell makes as it boots (your account, classes for the
 * sidebar, assignments and tasks for the counts, rewards for the streak and
 * banners, the inbox for the unread badge) and hands them to SWR, so the
 * HTML is already the finished page: no skeleton, no class list filling
 * in, no banner flashing. Pages add their own extra reads the same way
 * (preloadPage). SWR still refreshes as usual afterwards.
 *
 * Only quick database reads belong here: anything that waits on Canvas or
 * another service would hold up the whole page.
 */
export const SHELL_URLS = [
  "/api/auth/me", "/api/assignments", "/api/courses", "/api/tasks", "/api/rewards", "/api/workspaces", "/api/plan",
  "/api/discussions", "/api/inbox", "/api/feed/read-state", "/api/friends?count=1", "/api/referrals/gems",
] as const;

async function base() {
  const h = await headers();
  return { h, base: `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost"}` };
}

/** The shell's reads, once per request (the layout and a page share it). */
export const preloadShell = cache(async (): Promise<Record<string, unknown>> => {
  const { h, base: b } = await base();
  return withSharedUser(() => preloadReads(SHELL_URLS, b, h));
});

/** A page's own extra reads (keys the shell doesn't already answer). */
export async function preloadPage(urls: readonly string[]): Promise<Record<string, unknown>> {
  const { h, base: b } = await base();
  const extra = urls.filter((u) => !(SHELL_URLS as readonly string[]).includes(u));
  return extra.length ? withSharedUser(() => preloadReads(extra, b, h)) : {};
}
