import { headers } from "next/headers";
import { withSharedUser } from "@/lib/auth";
import { EARLY_URLS } from "@/lib/batch-fetch";
import { preloadReads } from "@/lib/batch-routes";
import { SwrFallback } from "@/components/swr-fallback";
import TodayPage from "./today-client";

/* Today renders its first data on the server: the same quick reads the app
 * would fetch after booting (your account, assignments, classes, tasks,
 * rewards) are answered here and handed to SWR, so the HTML is already the
 * page and the phone paints it before any script runs. */
export default async function Today() {
  const h = await headers();
  const base = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost"}`;
  const fallback = await withSharedUser(() => preloadReads(EARLY_URLS, base, h));
  return (
    <SwrFallback fallback={fallback}>
      <TodayPage />
    </SwrFallback>
  );
}
