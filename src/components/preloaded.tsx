import type { ReactNode } from "react";
import { preloadPage } from "@/lib/app-preload";
import { SwrFallback } from "@/components/swr-fallback";

/** Server wrapper: reads a page's own first-paint data (on top of the
 * shell's) so the page renders finished, with nothing filling in. */
export async function Preloaded({ urls, children }: { urls: readonly string[]; children: ReactNode }) {
  const fallback = await preloadPage(urls);
  return <SwrFallback fallback={fallback}>{children}</SwrFallback>;
}
