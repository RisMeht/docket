"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useUiEvent } from "@/lib/ui-bus";
import { useMe } from "@/lib/hooks";

/** What the tour knows while it runs (e.g. the practice task you added). */
export interface TourVars {
  taskId?: string;
  scene?: string;
}

/** How a step moves on:
 *  - "next": a Next button
 *  - "click": the student taps the highlighted thing
 *  - a check: polled until true (a page opened, a window closed…) */
export type Advance = "next" | "click" | ((ctx: { vars: TourVars; start: { path: string; scene: string } }) => boolean);

export interface TourStep {
  id: string;
  /** CSS selector (first visible match). None = a centered card. */
  target?: string | ((vars: TourVars) => string | null);
  title: string;
  body: string;
  /** Short "do this" line for action steps. */
  hint?: string;
  advance: Advance;
  /** The page this step happens on; the tour takes you there. */
  route?: string;
  /** Skip quietly if there's nothing to point at (e.g. no assignments yet). */
  optional?: boolean;
  /** Counts toward the "you did it" recap at the end. */
  recap?: string;
  /** Only makes sense if this is true when the step starts (e.g. a window
   * is open); otherwise it's skipped straight away. */
  needs?: (vars: TourVars) => boolean;
}

const dialogOpen = () => document.documentElement.hasAttribute("data-dialog-open");
const exists = (sel: string) => !!document.querySelector(sel);
const scene = () => document.documentElement.dataset.scene ?? "classic";

export const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "Welcome to Docket",
    body: "You'll learn it by using it: tap the real buttons as we go. It takes about two minutes and you can skip any step.",
    advance: "next",
    route: "/today",
  },
  {
    id: "sync",
    target: "[data-tour=sync]",
    title: "Docket keeps up with Canvas",
    body: "Docket syncs on its own. Tap this when you want the latest right now.",
    hint: "Tap Sync",
    advance: "click",
    route: "/today",
    optional: true,
    recap: "Synced with Canvas",
  },
  {
    id: "new-task",
    target: "[data-tour=new-task]",
    title: "Add your own to-dos",
    body: "Not everything is on Canvas. Practice, errands, club stuff: add it here and it sits next to your assignments.",
    hint: "Tap New task",
    advance: "click",
    route: "/today",
    recap: "Added a task",
  },
  {
    id: "type-task",
    target: "[role=dialog]",
    title: "Just type it like a text",
    body: "Try “Study for quiz tomorrow 4pm”. Docket picks up the date and time. Press Enter to add it.",
    hint: "Type a task, then press Enter",
    advance: () => !dialogOpen(),
    needs: () => dialogOpen(),
  },
  {
    id: "check-task",
    target: (v) => (v.taskId ? `[data-task-id="${v.taskId}"] > button` : null),
    needs: (v) => !!v.taskId,
    title: "Now check it off",
    body: "Done with something? Tap the circle to check it off.",
    hint: "Tap the circle",
    advance: "click",
    route: "/today",
    optional: true,
    recap: "Checked something off",
  },
  {
    id: "star",
    target: "main [data-row]:not([data-task-id]) button[aria-label=Star]",
    title: "Star what matters",
    body: "Big test coming up? Star it and it gets its own spot on Today.",
    hint: "Tap a star",
    advance: "click",
    route: "/today",
    optional: true,
    recap: "Starred an assignment",
  },
  {
    id: "open-assignment",
    target: "main [data-row]:not([data-task-id])",
    title: "Open an assignment",
    body: "Click an assignment to see everything about it in one window.",
    hint: "Tap an assignment",
    advance: () => dialogOpen(),
    route: "/today",
    optional: true,
    recap: "Opened an assignment",
  },
  {
    id: "inside-assignment",
    target: "[role=dialog]",
    title: "Everything in one place",
    body: "Instructions, a short summary, a place to turn it in, and your teacher's comments, which you can reply to here.",
    hint: "Close it when you're ready",
    advance: () => !dialogOpen(),
    optional: true,
    needs: () => dialogOpen(),
  },
  {
    id: "calendar",
    target: "[data-tour=calendar-nav], nav [role=link][aria-label=Calendar]",
    title: "See your whole week",
    body: "Calendar puts assignments, tests and your own events together.",
    hint: "Tap Calendar",
    advance: ({ start }) => location.pathname.startsWith("/calendar") && !start.path.startsWith("/calendar"),
    recap: "Explored the calendar",
  },
  {
    id: "month",
    target: "[data-seg=month]",
    title: "Zoom out",
    body: "Switch between Day, Week and Month. Month is handy for spotting busy weeks.",
    hint: "Tap Month",
    advance: "click",
    route: "/calendar",
    optional: true,
  },
  {
    id: "menu",
    target: "[data-tour=themes]",
    title: "Make it yours",
    body: "Your menu holds themes, dark mode, insights and settings.",
    hint: "Tap your initials",
    advance: () => exists("[data-tour=themes-item]"),
  },
  {
    id: "themes-item",
    target: "[data-tour=themes-item]",
    title: "Open Themes",
    body: "Living backgrounds, light or dark, and your own accent color.",
    hint: "Tap Themes",
    advance: () => exists("[data-tour=scenes]"),
    needs: () => exists("[data-tour=themes-item]"),
  },
  {
    id: "scene",
    target: "[data-tour=scenes]",
    title: "Pick a scene",
    body: "The scenes move: waves roll, dragons fly, stars drift. Try Dragon or Galaxy.",
    hint: "Tap any scene",
    advance: ({ start }) => scene() !== start.scene,
    recap: "Picked a theme",
    needs: () => exists("[data-tour=scenes]"),
  },
  {
    id: "close-themes",
    target: "[role=dialog]",
    title: "Looking good",
    body: "Change it whenever you want, or ask the assistant for “the dragon theme”.",
    hint: "Close the window",
    advance: () => !dialogOpen(),
    needs: () => dialogOpen(),
  },
  {
    id: "assistant",
    target: "[data-tour=assistant]",
    title: "Meet your assistant",
    body: "It knows your classes and can do almost anything in Docket for you.",
    hint: "Tap the orb",
    advance: () => exists("[data-tour=assistant-panel]"),
    recap: "Met the assistant",
  },
  {
    id: "assistant-tips",
    target: "[data-tour=assistant-panel]",
    title: "Just ask",
    body: "“What's due Friday?” · “Open my missing work” · “Plan tomorrow” · “Switch to the galaxy theme” · “Find the Zoom link from my teacher”.",
    advance: "next",
    needs: () => exists("[data-tour=assistant-panel]"),
  },
  {
    id: "rewards",
    target: "[data-tour=rewards]",
    title: "Earn XP as you go",
    body: "Finishing things earns XP, keeps your streak alive and unlocks icons and themes. Tap it any time to open Rewards.",
    advance: "next",
    route: "/today",
    optional: true,
  },
  {
    id: "done",
    title: "That's the tour",
    body: "You can replay it any time from Settings → App & help.",
    advance: "next",
  },
];

const STORAGE_KEY = "docket-tour-seen";

interface TourContextValue {
  active: boolean;
  /** The first-run tour has been finished or skipped (now or on an earlier visit). */
  completed: boolean;
  stepIndex: number;
  step: TourStep | null;
  vars: TourVars;
  setVars: (patch: Partial<TourVars>) => void;
  /** Recap lines for steps the student actually did. */
  done: string[];
  markDone: (id: string) => void;
  start: () => void;
  next: () => void;
  back: () => void;
  skip: () => void;
}

const TourContext = createContext<TourContextValue | null>(null);

export function TourProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [vars, setVarsState] = useState<TourVars>({});
  const [done, setDone] = useState<string[]>([]);
  // Only read in effects (never rendered), so reading storage up front
  // can't cause a hydration mismatch.
  const [completed, setCompleted] = useState(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const pathname = usePathname();
  // Hold the tour until onboarding is done — it points at the sidebar,
  // which means nothing while they're still connecting Canvas.
  const onboarding = pathname?.startsWith("/onboarding") ?? false;
  // The tour is for new accounts (first 3 days). Some browsers (managed school profiles
  // especially) wipe saved site data, which used to replay "Welcome to
  // Docket" for students who've used it for months.
  const { data: me } = useMe();
  const joined = me?.user?.createdAt ?? null;

  const start = useCallback(() => {
    setStepIndex(0);
    setVarsState({});
    setDone([]);
    setActive(true);
  }, []);
  useUiEvent("tour", start);

  useEffect(() => {
    if (onboarding || !joined || Date.now() - new Date(joined).getTime() > 3 * 86400_000) return;
    let seen = true;
    try {
      seen = localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      // localStorage unavailable — skip the auto-tour, replay still works
    }
    // A link to one assignment or message (from a notification or email)
    // shows that first; the tour's first step would navigate away from it.
    const deepLink = /[?&](assignment|comment|message|event|task)=/.test(location.search);
    if (!seen && !deepLink) {
      const t = setTimeout(start, 900);
      return () => clearTimeout(t);
    }
  }, [onboarding, joined, start]);

  const finish = useCallback(() => {
    setActive(false);
    setCompleted(true);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // best-effort persistence only
    }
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

  const back = useCallback(() => setStepIndex((i) => Math.max(0, i - 1)), []);
  const setVars = useCallback((patch: Partial<TourVars>) => setVarsState((v) => ({ ...v, ...patch })), []);
  const markDone = useCallback((id: string) => setDone((d) => (d.includes(id) ? d : [...d, id])), []);

  const value = useMemo<TourContextValue>(
    () => ({
      active,
      completed,
      stepIndex,
      step: active ? TOUR_STEPS[stepIndex] : null,
      vars,
      setVars,
      done,
      markDone,
      start,
      next,
      back,
      skip: finish,
    }),
    [active, completed, stepIndex, vars, setVars, done, markDone, start, next, back, finish]
  );

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error("useTour must be used within TourProvider");
  return ctx;
}
