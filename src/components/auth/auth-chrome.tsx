"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

type Mode = "signup" | "login";
const modeOf = (pathname: string | null): Mode | null => (pathname?.startsWith("/signup") ? "signup" : pathname?.startsWith("/login") ? "login" : null);

/** "Sign up | Log in" above the form. It lives in the layout, so the white
 * pill glides between the two pages instead of re-mounting. Shows only on
 * those two pages (forgot and reset password have their own way back). */
export function AuthModeSwitch() {
  const pathname = usePathname();
  const routeMode = modeOf(pathname);
  // Moves the pill on press, before the next page has loaded.
  const [pressed, setPressed] = useState<{ from: Mode | null; to: Mode } | null>(null);
  if (!routeMode) return null;
  const mode = pressed && pressed.from === routeMode ? pressed.to : routeMode;
  const item = (m: Mode, label: string) => (
    <Link
      href={m === "signup" ? "/signup" : "/login"}
      replace
      scroll={false}
      aria-current={mode === m ? "page" : undefined}
      onPointerDown={() => m !== routeMode && setPressed({ from: routeMode, to: m })}
    >
      {label}
    </Link>
  );
  return (
    <nav className="auth-switch" data-mode={mode} aria-label="Sign up or log in">
      <span className="auth-switch-pill" aria-hidden />
      {item("signup", "Sign up")}
      {item("login", "Log in")}
    </nav>
  );
}

/** Re-keyed per page, so going between log in and sign up eases the new
 * form in. Plain CSS keyframes: it runs from first paint, before hydration. */
export function AuthSwap({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="auth-swap w-full">
      {children}
    </div>
  );
}

export function AuthOr() {
  return (
    <div className="auth-or" role="separator">
      <span>Or</span>
    </div>
  );
}

/** One small line under the main button: what continuing agrees to. */
export function AuthLegal() {
  return (
    <p className="auth-legal">
      By continuing, you agree to the <Link href="/terms" target="_blank">Terms</Link> and <Link href="/privacy" target="_blank">Privacy Policy</Link>. You must be 13 or older.
    </p>
  );
}
