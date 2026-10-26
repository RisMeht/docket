"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";
import { CALM_EASE } from "@/lib/motion";
import { useLandingMotion } from "@/components/landing/landing-motion";

/** One quiet entrance when content reaches the reading area. */
export function Reveal({ children, className, delay = 0, style }: { children: ReactNode; className?: string; delay?: number; style?: CSSProperties }) {
  const reduce = useReducedMotion();
  const { enabled } = useLandingMotion();
  return <motion.div style={style} initial={reduce || !enabled ? false : { opacity: .82, transform: "translateY(10px)" }} whileInView={{ opacity: 1, transform: "translateY(0)" }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: .7, delay, ease: CALM_EASE }} className={className}>{children}</motion.div>;
}
