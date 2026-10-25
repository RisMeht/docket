"use client";

import { GoogleIcon } from "@/components/auth/google-icon";

export function GoogleButton() {
  function go() {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    // OAuth starts with a server redirect, so this needs a full navigation.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/api/auth/google?tz=${encodeURIComponent(tz)}`;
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
