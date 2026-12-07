"use client";

import { createContext, useContext, useDeferredValue, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AvatarArt } from "@/components/rewards/avatar-art";
import { SAMPLE_WORK, dueLabel, firstName, greetingFor, seededAvatar, todayLabel } from "@/lib/auth-preview";

/* The name typed on sign up, shared with the preview beside the form. */
const NameContext = createContext<{ name: string; setName: (v: string) => void }>({ name: "", setName: () => {} });

export function AuthPreviewProvider({ children }: { children: ReactNode }) {
  const [name, setName] = useState("");
  const value = useMemo(() => ({ name, setName }), [name]);
  return <NameContext.Provider value={value}>{children}</NameContext.Provider>;
}

/** Sign up reports its Name field here; it's cleared when the page goes. */
export function useShareName(name: string) {
  const { setName } = useContext(NameContext);
  useEffect(() => setName(name), [name, setName]);
  useEffect(() => () => setName(""), [setName]);
}

/* The visitor's own clock, read only in the browser (the server's time zone
 * would greet them wrong). Re-read each minute so "Good evening" turns over. */
function subscribeMinute(cb: () => void) {
  const t = window.setInterval(cb, 60_000);
  return () => window.clearInterval(t);
}
const clockKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`;
};
function useLocalNow(): Date | null {
  const key = useSyncExternalStore(subscribeMinute, clockKey, () => "");
  return useMemo(() => (key ? new Date() : null), [key]);
}

/** Waits until typing pauses, so the greeting and avatar don't flicker per key. */
function useSettled(value: string, ms = 280) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setSettled(value), value ? ms : 0);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/**
 * The right half of log in and sign up: a preview of their week. Today's
 * real date, a greeting that picks up their first name as they type it
 * (with an avatar seeded by it), and three sample assignments due from today.
 */
export function AuthPreview() {
  const pathname = usePathname();
  const onLogin = pathname?.startsWith("/login");
  const { name } = useContext(NameContext);
  const first = useDeferredValue(useSettled(onLogin ? "" : firstName(name)));
  const now = useLocalNow();
  const avatar = useMemo(() => (first ? seededAvatar(first) : null), [first]);

  const greeting = !now ? "" : onLogin ? "Welcome back" : first ? `${greetingFor(now.getHours())}, ${first}` : greetingFor(now.getHours());

  return (
    <aside className="auth-panel" aria-hidden>
      {now && (
        <div className="auth-week">
          <div className="auth-hello">
            {avatar && (
              <span key={first} className="auth-avatar auth-fade">
                <AvatarArt config={avatar} round className="size-full" />
              </span>
            )}
            <div className="min-w-0">
              <p className="auth-date">{todayLabel(now)}</p>
              <p key={greeting} className="auth-greet auth-fade">{greeting}</p>
            </div>
          </div>
          <ul className="auth-cards">
            {SAMPLE_WORK.map((w) => (
              <li key={w.title} className="auth-card">
                <span className="auth-card-check" />
                <span className="min-w-0 flex-1">
                  <span className="auth-card-title">{w.title}</span>
                  <span className="auth-card-meta">
                    <span className="auth-card-dot" style={{ background: w.color }} />
                    <span className="truncate">{w.course}</span>
                    <span className="auth-card-sep">·</span>
                    <span className="shrink-0">{dueLabel(w.days, now)}</span>
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!onLogin && <p className="auth-credit">Avatar art: Open Peeps by Pablo Stanley (CC0), via DiceBear</p>}
    </aside>
  );
}
