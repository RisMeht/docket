"use client";

import { motion } from "framer-motion";
import { GoogleIcon } from "@/components/auth/google-icon";

export function GoogleButton() {
  function go() {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    window.location.href = `/api/auth/google?tz=${encodeURIComponent(tz)}`;
  }

  return (
    <motion.button
      type="button"
      onClick={go}
      whileTap={{ scale: 0.97 }}
      whileHover={{ scale: 1.01 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[var(--radius-md)] border border-border-strong bg-surface-2 text-[14px] font-medium text-foreground transition-colors hover:bg-overlay-hover"
    >
      <GoogleIcon className="size-[18px]" />
      Continue with Google
    </motion.button>
  );
}
