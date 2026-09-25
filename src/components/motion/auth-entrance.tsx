import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Plain CSS animation, not framer-motion: this wraps the login/signup form,
// and a motion.div's initial={opacity:0} ships in the SSR'd HTML — until
// React hydrates and can run the animate transition, the form isn't just
// invisible, it has no event listeners yet either, so it doesn't respond
// to clicks. A CSS @keyframes animation runs from first paint, no JS needed.
export function AuthEntrance({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("animate-entrance-fade", className)}>{children}</div>;
}
