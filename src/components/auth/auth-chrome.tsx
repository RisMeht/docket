"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Top right of the form side: the other way in. */
export function AuthTopLink() {
  const pathname = usePathname();
  const onSignup = pathname?.startsWith("/signup");
  return (
    <p className="auth-top-link">
      <span className="max-[420px]:hidden">{onSignup ? "Have an account?" : "Don't have an account?"}</span>
      <Link href={onSignup ? "/login" : "/signup"} className="auth-chip">
        {onSignup ? "Log in" : "Sign up"}
      </Link>
    </p>
  );
}

/** Re-keyed per page, so going between log in and sign up eases the new
 * form in. Plain CSS keyframes: it runs from first paint, before hydration. */
export function AuthSwap({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="auth-swap w-full max-w-[380px]">
      {children}
    </div>
  );
}

/** The little rounded tile above each form's title. */
export function AuthBadge({ children }: { children: ReactNode }) {
  return (
    <span className="auth-badge" aria-hidden>
      {children}
    </span>
  );
}

export function UserGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="12" cy="8.5" r="3.6" />
      <path d="M5 19.5c1.2-3.3 3.9-5 7-5s5.8 1.7 7 5" />
    </svg>
  );
}

export function UserPlusGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="10" cy="8.5" r="3.6" />
      <path d="M3.5 19.5c1.1-3.3 3.6-5 6.5-5 1.6 0 3 .5 4.2 1.4M18.5 13v6M15.5 16h6" />
    </svg>
  );
}

export function AuthOr() {
  return (
    <div className="auth-or" role="separator">
      <span>Or</span>
    </div>
  );
}
