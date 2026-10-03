"use client";

import { Toaster } from "sonner";
import { useTheme } from "@/components/theme-provider";

/* Icons that animate in: the check draws itself, the error mark pops. */
const SuccessIcon = (
  <span className="toast-badge toast-badge-success">
    <svg viewBox="0 0 16 16" fill="none" className="size-3.5">
      <path className="toast-check" d="M3.8 8.4 L6.7 11.1 L12.2 5.3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
);
const ErrorIcon = (
  <span className="toast-badge toast-badge-error">
    <svg viewBox="0 0 16 16" fill="none" className="size-3.5">
      <path d="M8 4 V9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="8" cy="12" r="1.2" fill="currentColor" />
    </svg>
  </span>
);
const InfoIcon = (
  <span className="toast-badge toast-badge-info">
    <svg viewBox="0 0 16 16" fill="none" className="size-3.5">
      <circle cx="8" cy="4.6" r="1.2" fill="currentColor" />
      <path d="M8 7.5 V12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  </span>
);
const LoadingIcon = (
  <span className="toast-badge toast-badge-loading">
    <svg viewBox="0 0 16 16" fill="none" className="size-3.5 animate-spin">
      <path d="M8 2.5 A5.5 5.5 0 1 1 2.5 8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  </span>
);

/**
 * Toasts as a Dynamic-Island-style liquid-glass capsule at the top: it grows
 * out of a small pill, its icon animates, then the words fade in.
 * Styles: "Toasts" in globals.css.
 */
export function AppToaster() {
  const { theme } = useTheme();
  return (
    <Toaster
      theme={theme}
      position="top-center"
      offset={{ top: "calc(14px + env(safe-area-inset-top))" }}
      mobileOffset={{ top: "calc(10px + env(safe-area-inset-top))" }}
      gap={10}
      icons={{ success: SuccessIcon, error: ErrorIcon, info: InfoIcon, warning: ErrorIcon, loading: LoadingIcon }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: "docket-toast",
          content: "docket-toast-content",
          title: "docket-toast-title",
          description: "docket-toast-desc",
          icon: "docket-toast-icon",
          actionButton: "docket-toast-action",
          cancelButton: "docket-toast-cancel",
        },
      }}
    />
  );
}
