"use client";

import Link from "next/link";
import { preloadCoursePeople } from "@/lib/hooks";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";

type Router = ReturnType<typeof useRouter>;

/** Load a whole page ahead of the click. Every Docket page is dynamic (the
 * app layout reads the session), and a plain `router.prefetch` of a dynamic
 * page only fetches down to the nearest loading boundary. There is none, so
 * the hover cost two server requests and the click still waited on a third.
 * A full prefetch is one request, cached by `staleTimes`, and the click then
 * shows the page with no round trip. (`kind` is read by Next's router but
 * isn't in its public types yet.) */
export function warmRoute(router: Router, href: string) {
  (router.prefetch as (href: string, options?: { kind: "full" }) => void)(href, { kind: "full" });
}

/**
 * A link that loads its page when you show you're about to open it
 * (pointer over it, keyboard focus, or a finger touching down), not the
 * moment it appears. Every Docket page is rendered fresh on the server, so
 * preloading every sidebar link on every visit was most of the server's
 * work, for pages nobody opened. Opening a page still feels instant: the
 * hover or touch comes a beat before the click.
 */
export function IntentLink({ href, onMouseEnter, onFocus, onTouchStart, ...props }: Omit<ComponentProps<typeof Link>, "prefetch" | "href"> & { href: string }) {
  const router = useRouter();
  const warm = () => {
    warmRoute(router, href);
    const course = /^\/courses\/([^/?#]+)/.exec(href)?.[1];
    if (course) preloadCoursePeople(course);
  };
  return (
    <Link
      {...props}
      href={href}
      prefetch={false}
      onMouseEnter={(e) => {
        warm();
        onMouseEnter?.(e);
      }}
      onFocus={(e) => {
        warm();
        onFocus?.(e);
      }}
      onTouchStart={(e) => {
        warm();
        onTouchStart?.(e);
      }}
    />
  );
}
