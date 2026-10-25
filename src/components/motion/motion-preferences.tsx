"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

/** Apply the system preference to JS motion as well as CSS motion. */
export function MotionPreferences({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
