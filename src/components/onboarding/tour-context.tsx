"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

export interface TourStep {
  target: string;
  title: string;
  description: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    target: "today-nav",
    title: "Today",
    description: "Everything due this week, sorted by day. Tabs here show everything ahead, what's done, and what's missing.",
  },
  {
    target: "calendar-nav",
    title: "Calendar",
    description: "Your whole month at a glance — click any day to see what's due.",
  },
  {
    target: "updates-nav",
    title: "Inbox",
    description: "Announcements and messages from your teachers, all in one place.",
  },
  {
    target: "notes-nav",
    title: "Notes",
    description: "Free-form notes for anything else on your mind.",
  },
  {
    target: "themes",
    title: "Make it yours",
    description: "Your menu: pick a living theme, switch light and dark, see your insights, and change settings. Docket syncs with Canvas on its own.",
  },
];

const STORAGE_KEY = "docket-tour-seen";
// People who finished the tour before the themes step existed get shown
// just that one step, once.
const THEMES_KEY = "docket-themes-tip-seen";

interface TourContextValue {
  active: boolean;
  /** The first-run tour has been finished or skipped (now or on an earlier visit). */
  completed: boolean;
  stepIndex: number;
  step: TourStep | null;
  start: () => void;
  next: () => void;
  back: () => void;
  skip: () => void;
}

const TourContext = createContext<TourContextValue | null>(null);

export function TourProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  // Only read in effects (never rendered), so reading storage up front
  // can't cause a hydration mismatch.
  const [completed, setCompleted] = useState(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem(STORAGE_KEY) === "1" && localStorage.getItem(THEMES_KEY) === "1";
    } catch {
      return false;
    }
  });
  const pathname = usePathname();
  // Hold the tour until onboarding is done — it points at the sidebar,
  // which means nothing while they're still connecting Canvas.
  const onboarding = pathname?.startsWith("/onboarding") ?? false;

  useEffect(() => {
    if (onboarding) return;
    let seen = true;
    let themesSeen = true;
    try {
      seen = localStorage.getItem(STORAGE_KEY) === "1";
      themesSeen = localStorage.getItem(THEMES_KEY) === "1";
    } catch {
      // localStorage unavailable — skip the auto-tour, replay still works
    }
    if (!seen || !themesSeen) {
      const t = setTimeout(() => {
        setStepIndex(seen ? TOUR_STEPS.length - 1 : 0);
        setActive(true);
      }, seen ? 1800 : 900);
      return () => clearTimeout(t);
    }
  }, [onboarding]);

  const finish = useCallback(() => {
    setActive(false);
    setCompleted(true);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
      localStorage.setItem(THEMES_KEY, "1");
    } catch {
      // best-effort persistence only
    }
  }, []);

  const start = useCallback(() => {
    setStepIndex(0);
    setActive(true);
  }, []);

  const next = useCallback(() => {
    setStepIndex((i) => {
      if (i + 1 >= TOUR_STEPS.length) {
        finish();
        return i;
      }
      return i + 1;
    });
  }, [finish]);

  const back = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  const value = useMemo<TourContextValue>(
    () => ({
      active,
      completed,
      stepIndex,
      step: active ? TOUR_STEPS[stepIndex] : null,
      start,
      next,
      back,
      skip: finish,
    }),
    [active, completed, stepIndex, start, next, back, finish]
  );

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error("useTour must be used within TourProvider");
  return ctx;
}
