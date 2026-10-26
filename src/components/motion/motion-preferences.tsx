"use client";

import { CALM_TRANSITION } from "@/lib/motion";
import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

/** Apply the system preference to JS motion as well as CSS motion. */
export function MotionPreferences({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user" transition={CALM_TRANSITION}>{children}</MotionConfig>;
}
