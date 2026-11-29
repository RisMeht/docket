import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A reading surface. `material` picks the glass tier (docs/DESIGN-SYSTEM.md):
 * - "content" (default): frosted glass for anything you read.
 * - "chrome": the clearest glass, only for navigation that floats.
 * - "platter": a quiet inset region inside another card (never glass on glass).
 */
export function Card({
  className,
  material = "content",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { material?: "content" | "chrome" | "platter" }) {
  return (
    <div
      className={cn(
        material === "platter" ? "relative rounded-[var(--r-md)] bg-[var(--lg-fill-platter)]" : "glass relative rounded-[var(--r-lg)]",
        material === "chrome" && "material-chrome",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1 p-5", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("t-headline text-foreground", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("t-callout text-foreground-muted", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5 pt-0", className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex items-center p-5 pt-0", className)} {...props} />;
}
