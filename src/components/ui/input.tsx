import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          "h-10 w-full rounded-[var(--radius-md)] border border-border-strong bg-surface-2 px-3.5 text-sm text-foreground placeholder:text-foreground-subtle outline-none transition-all duration-150",
          "focus:border-accent focus:ring-2 focus:ring-[var(--accent-ring)]",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={cn(
          "w-full rounded-[var(--radius-md)] border border-border-strong bg-surface-2 px-3.5 py-2.5 text-sm text-foreground placeholder:text-foreground-subtle outline-none transition-all duration-150 resize-none",
          "focus:border-accent focus:ring-2 focus:ring-[var(--accent-ring)]",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          className
        )}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label className={cn("text-[13px] font-medium text-foreground-muted", className)} {...props} />
  );
}
