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

/** `fit` makes the page fill the window on laptops and desktops, like
 * Calendar: nothing below it scrolls the page, so give its panes
 * `fit:min-h-0 fit:flex-1` and their own overflow. */
export function Page({ width = "standard", fit, className, children }: { width?: keyof typeof WIDTHS; fit?: boolean; className?: string; children: ReactNode }) {
  return (
    <div data-fit={fit ? "page" : undefined} className={cn("mx-auto flex w-full flex-col gap-5 px-4 pb-16 pt-5 md:px-8 md:pt-7", fit && "fit:min-h-0 fit:flex-1 fit:pb-6", WIDTHS[width], className)}>
      {children}
    </div>
  );
}
