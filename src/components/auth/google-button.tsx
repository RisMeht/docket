"use client";

import { GoogleIcon } from "@/components/auth/google-icon";

/** `guard` runs first and can stop the sign-in (the sign-up page uses it to
 * ask for the agreement box); `terms` passes the accepted Terms version on. */
export function GoogleButton({ guard, terms }: { guard?: () => boolean; terms?: string } = {}) {
  function go() {
    if (guard && !guard()) return;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    // OAuth starts with a server redirect, so this needs a full navigation.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/api/auth/google?tz=${encodeURIComponent(tz)}${terms ? `&terms=${encodeURIComponent(terms)}` : ""}`;
  }

  return (
    <button
      type="button"
      onClick={go}
      className="canvas-signin-button flex h-11 w-full items-center justify-center gap-2.5 rounded-[var(--radius-md)] border border-border-strong bg-surface-2 text-[14px] font-medium text-foreground transition-colors hover:bg-overlay-hover"
    >
      <GoogleIcon className="size-[18px]" />
      Continue with Google
    </button>
  );
}
