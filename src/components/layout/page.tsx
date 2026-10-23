import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Page widths, used everywhere so pages line up as you move between them:
 * reading pages are narrow, lists are standard, boards are wide. */
const WIDTHS = {
  narrow: "max-w-[760px]",
  standard: "max-w-[1080px]",
  wide: "max-w-[1240px]",
  full: "max-w-[1440px]",
} as const;

export function Page({ width = "standard", className, children }: { width?: keyof typeof WIDTHS; className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto flex w-full flex-col gap-5 px-4 pb-16 pt-5 md:px-8 md:pt-7", WIDTHS[width], className)}>{children}</div>;
}
