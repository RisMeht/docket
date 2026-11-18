"use client";

import Link from "next/link";
import { preloadCoursePeople } from "@/lib/hooks";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";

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
    router.prefetch(href);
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
