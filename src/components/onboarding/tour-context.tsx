"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export interface TourStep {
  target: string;
  title: string;
  description: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    target: "sync",
    title: "Sync with Canvas",
    description: "Pulls in your latest courses and assignments any time — click it whenever you want the freshest data.",
  },
  {
    target: "today-nav",
    title: "Today",
    description: "Everything due in the next 7 days, sorted so what needs attention rises to the top.",
  },
  {
    target: "upcoming-nav",
    title: "Upcoming",
    description: "Everything ahead of you, further out than the next week.",
  },
  {
    target: "calendar-nav",
    title: "Calendar",
    description: "Your whole month at a glance — click any day to see what's due.",
  },
  {
    target: "starred-nav",
    title: "Starred",
    description: "Pin anything important — an assignment or a personal task — for quick access here.",
  },
  {
    target: "missing-nav",
    title: "Missing",
    description: "Canvas-flagged missing work lands here first, so nothing slips through.",
  },
  {
    target: "completed-nav",
    title: "Completed",
    description: "Everything you've already finished, most recent first.",
  },
  {
    target: "notes-nav",
    title: "Notes",
    description: "Free-form notes that aren't tied to any assignment — for anything else on your mind.",
  },
  {
    target: "themes",
    title: "Make it yours",
    description: "Tap here to pick a living theme — Ocean, Forest, Aurora, Dragon, Sakura — switch light and dark, or turn your own photo into a theme.",
  },
];

const STORAGE_KEY = "docket-tour-seen";
// People who finished the tour before the themes step existed get shown
// just that one step, once.
const THEMES_KEY = "docket-themes-tip-seen";

interface TourContextValue {
  active: boolean;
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

  useEffect(() => {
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
  }, []);

  const finish = useCallback(() => {
    setActive(false);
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
      stepIndex,
      step: active ? TOUR_STEPS[stepIndex] : null,
      start,
      next,
      back,
      skip: finish,
    }),
    [active, stepIndex, start, next, back, finish]
  );

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error("useTour must be used within TourProvider");
  return ctx;
}
