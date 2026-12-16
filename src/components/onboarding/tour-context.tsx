"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { openUi, useUiEvent } from "@/lib/ui-bus";
import { useMe } from "@/lib/hooks";
import { currentPrompt, holdPrompt, releasePrompt, requestPrompt } from "@/lib/prompt-queue";
import { CHAPTER_IDS, QUICK_TOUR, finishedChapters, parseRun, parseSeenChapters, planFor, shouldAutoTour, type ChapterId, type SavedRun } from "@/lib/tour";

/** What the tour knows while it runs (e.g. the practice task you added). */
export interface TourVars {
  taskId?: string;
}

export interface StepContext {
  vars: TourVars;
  /** Where the student was, and which theme was on, when the step began. */
  start: { path: string; scene: string };
}

/** How a step moves on:
 *  - "next": a Next button
 *  - "click": the student taps the highlighted thing
 *  - a check: polled until true (a page opened, a window closed…) */
export type Advance = "next" | "click" | ((ctx: StepContext) => boolean);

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
  /** "Show me": does the step's action for the student, so they still see
   * what happens. For "click" steps without one, the highlighted thing is
   * clicked. */
  doIt?: (ctx: { push: (path: string) => void }) => void;
  /** A keyboard shortcut worth showing on the card. */
  keys?: string[];
  /** Tidy up when the student moves past this step without doing it
   * (closes the window it was about). */
  onLeave?: () => void;
}

const dialogOpen = () => document.documentElement.hasAttribute("data-dialog-open");
const exists = (sel: string) => !!document.querySelector(`${sel}:not([data-tour-ui] *)`);
// Windows and the assistant all close on Escape, so this closes whatever
// a step left open.
const pressEscape = () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
const closeWindow = () => {
  if (dialogOpen()) pressEscape();
};
const closeAssistant = () => {
  if (exists("[data-tour=assistant-panel]")) pressEscape();
};

export const TOUR_STEPS: Record<string, TourStep> = {
  // The basics
  "up-next": {
    id: "up-next",
    target: "[data-tour=up-next]",
    title: "What's next, always here",
    body: "Docket picks the one thing worth doing now and says why. Open it to turn it in, tap Start focus for a timer, or Something else to see another pick.",
    advance: "next",
    route: "/today",
    optional: true,
  },
  "today-tabs": {
    id: "today-tabs",
    target: "[data-tour=today-tabs]",
    title: "Everything due, sorted for you",
    body: "To do is what's coming up. Missing is anything late, so nothing slips. Done is what you've finished, in case you need it again.",
    advance: "next",
    route: "/today",
    optional: true,
  },
  "new-task": {
    id: "new-task",
    target: "[data-tour=new-task]",
    title: "Add your own to-dos",
    body: "Not everything is on Canvas. Practice, errands, club stuff: add it here and it sits next to your assignments.",
    hint: "Tap New task",
    advance: "click",
    route: "/today",
    recap: "Added your own to-do",
    doIt: () => openUi("new-task"),
  },
  "type-task": {
    id: "type-task",
    target: "[role=dialog]",
    title: "Type it like a text",
    body: "Try “Study for quiz tomorrow 4pm”. Docket picks up the date and time for you.",
    hint: "Type something, then press Enter",
    keys: ["Enter"],
    advance: () => !dialogOpen(),
    needs: () => dialogOpen(),
    onLeave: closeWindow,
  },
  "check-task": {
    id: "check-task",
    target: (v) => (v.taskId ? `[data-task-id="${v.taskId}"] > button` : null),
    needs: (v) => !!v.taskId,
    title: "Now check it off",
    body: "Finished something? Tap the circle and it moves to Done.",
    hint: "Tap the circle",
    advance: "click",
    route: "/today",
    optional: true,
    recap: "Checked something off",
  },
  "open-assignment": {
    id: "open-assignment",
    target: "main [data-row]:not([data-task-id])",
    title: "Open an assignment",
    body: "Every assignment opens in one window, right here. No digging through Canvas.",
    hint: "Tap an assignment",
    advance: () => dialogOpen(),
    route: "/today",
    optional: true,
    recap: "Opened an assignment",
    doIt: () => document.querySelector<HTMLElement>("main [data-row]:not([data-task-id])")?.click(),
  },
  "inside-assignment": {
    id: "inside-assignment",
    target: "[role=dialog]",
    title: "Everything in one place",
    body: "Instructions, a short summary, a place to turn it in, and your teacher's comments, which you can reply to here.",
    hint: "Close it when you're ready",
    keys: ["Esc"],
    advance: () => !dialogOpen(),
    optional: true,
    needs: () => dialogOpen(),
    onLeave: closeWindow,
  },

  // Plan your week
  calendar: {
    id: "calendar",
    target: "[data-tour=calendar-nav], nav [role=link][aria-label=Calendar], nav a[href='/calendar']",
    title: "See your whole week",
    body: "Calendar puts assignments, tests and your own events together, by day, week or month.",
    hint: "Tap Calendar",
    advance: ({ start }) => location.pathname.startsWith("/calendar") && !start.path.startsWith("/calendar"),
    recap: "Explored the calendar",
    doIt: ({ push }) => push("/calendar"),
  },
  "plan-menu": {
    id: "plan-menu",
    target: "[data-tour=plan-menu]",
    title: "Let Docket plan with you",
    body: "This menu plans with you: your next two weeks, something to do in 20 free minutes, a study plan for a test, and what the calendar shows. You can also drag work onto a day.",
    advance: "next",
    route: "/calendar",
    optional: true,
  },
  star: {
    id: "star",
    target: "main [data-row]:not([data-task-id]) button[aria-label=Star]",
    title: "Star what matters",
    body: "Big test coming up? Star it and it gets its own spot on Today, so it never gets buried.",
    hint: "Tap a star",
    advance: "click",
    route: "/today",
    optional: true,
    recap: "Starred something big",
  },

  // Search and ask
  search: {
    id: "search",
    target: "[data-tour=search]",
    title: "Search or ask anything",
    body: "Find any assignment, class, setting or message, or jump straight to a tool. It works from every page.",
    keys: ["⌘", "K"],
    advance: "next",
    route: "/today",
    optional: true,
  },
  assistant: {
    id: "assistant",
    target: "[data-tour=assistant]",
    title: "Meet your assistant",
    body: "It knows your classes and can do almost anything in Docket for you. It always asks before it changes something.",
    hint: "Tap the orb",
    advance: () => exists("[data-tour=assistant-panel]"),
    recap: "Met the assistant",
    doIt: () => openUi("assistant"),
  },
  "assistant-tips": {
    id: "assistant-tips",
    target: "[data-tour=assistant-panel]",
    title: "Just ask",
    body: "“What's due Friday?” · “Open my missing work” · “Plan tomorrow” · “Make flashcards from my notes” · “Find the Zoom link from my teacher”.",
    advance: "next",
    needs: () => exists("[data-tour=assistant-panel]"),
    onLeave: closeAssistant,
  },

  // Make it yours
  customize: {
    id: "customize",
    target: "[data-tour=customize], [data-tour=themes]",
    title: "Make it yours",
    body: "Themes, glass, colors, what Today shows and your sidebar all live in one place.",
    hint: "Tap Customize",
    advance: () => exists("[data-tour=scenes]"),
    route: "/today",
    doIt: () => openUi("themes"),
  },
  scenes: {
    id: "scenes",
    target: "[data-tour=scenes]",
    title: "Try a theme",
    body: "Tap any free one. It changes live behind this window, and you can always switch back.",
    hint: "Tap a theme",
    advance: ({ start }) => (document.documentElement.dataset.scene ?? "classic") !== start.scene,
    needs: () => exists("[data-tour=scenes]"),
    optional: true,
    recap: "Picked a new look",
  },
  "look-close": {
    id: "look-close",
    target: "[role=dialog]",
    title: "There's a lot more in here",
    body: "Glass strength, light and dark, text size, spacing and your sidebar. Come back whenever you like.",
    hint: "Close it when you're ready",
    keys: ["Esc"],
    advance: () => !dialogOpen(),
    needs: () => dialogOpen(),
    onLeave: closeWindow,
    optional: true,
  },

  // Rewards
  rewards: {
    id: "rewards",
    target: "[data-tour=rewards]",
    title: "Earn XP as you go",
    body: "Finishing work earns XP and gems, keeps your streak alive and moves you up your league.",
    advance: "next",
    route: "/today",
    optional: true,
  },
  "rewards-nav": {
    id: "rewards-nav",
    target: "[data-tour=rewards-nav], nav a[href='/rewards']",
    title: "Spend it in Rewards",
    body: "Quests, your league, the shop and your profile. Themes, companions and icons are all here.",
    hint: "Tap Rewards",
    advance: ({ start }) => location.pathname.startsWith("/rewards") && !start.path.startsWith("/rewards"),
    optional: true,
    recap: "Opened Rewards",
    doIt: ({ push }) => push("/rewards"),
  },
};

export const ACTION_STEPS = new Set(Object.values(TOUR_STEPS).filter((s) => s.advance !== "next").map((s) => s.id));
const KNOWN = new Set(Object.keys(TOUR_STEPS));

const SEEN_KEY = "docket-tour-seen";
const CHAPTERS_KEY = "docket-tour-chapters";
const RUN_KEY = "docket-tour-run";

export type TourPhase = "welcome" | "steps" | "finish";

interface TourContextValue {
  active: boolean;
  phase: TourPhase;
  /** The first-run tour has been finished or skipped (now or on an earlier visit). */
  completed: boolean;
  /** Step ids for this run. */
  plan: string[];
  stepIndex: number;
  step: TourStep | null;
  vars: TourVars;
  setVars: (patch: Partial<TourVars>) => void;
  /** Steps the student actually did (for the recap). */
  done: string[];
  markDone: (id: string) => void;
  /** Chapters finished on this or an earlier run. */
  seenChapters: ChapterId[];
  /** Open the welcome card, or go straight into some chapters. */
  start: (opts?: { chapters?: ChapterId[]; quick?: boolean }) => void;
  /** From the welcome card. */
  begin: (chapters: ChapterId[], opts?: { only?: boolean }) => void;
  next: () => void;
  back: () => void;
  /** Whether Back has somewhere sensible to go. */
  canBack: boolean;
  skip: () => void;
  /** Close the finish card. */
  close: () => void;
}

const TourContext = createContext<TourContextValue | null>(null);

function read(key: string, store: "local" | "session" = "local"): string | null {
  try {
    return (store === "local" ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null, store: "local" | "session" = "local") {
  try {
    const s = store === "local" ? localStorage : sessionStorage;
    if (value === null) s.removeItem(key);
    else s.setItem(key, value);
  } catch {
    // best-effort persistence only
  }
}

export function TourProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  const [phase, setPhase] = useState<TourPhase>("welcome");
  const [plan, setPlan] = useState<string[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [vars, setVarsState] = useState<TourVars>({});
  const [done, setDone] = useState<string[]>([]);
  const [seenChapters, setSeenChapters] = useState<ChapterId[]>([]);
  // Only read in effects (never rendered), so reading storage up front
  // can't cause a hydration mismatch.
  const [completed, setCompleted] = useState(() => typeof window !== "undefined" && read(SEEN_KEY) === "1");

  // While the tour runs, no other window opens on its own.
  useEffect(() => {
    if (active) holdPrompt("tour");
    else releasePrompt("tour");
  }, [active]);

  const pathname = usePathname();
  // Hold the tour until onboarding is done: it points at the app, which
  // means nothing while they're still connecting Canvas.
  const onboarding = pathname?.startsWith("/onboarding") ?? false;
  // The tour is for new accounts (first 3 days). Some browsers (managed school profiles
  // especially) wipe saved site data, which used to replay "Welcome to
  // Docket" for students who've used it for months.
  const { data: me } = useMe();
  const joined = me?.user?.createdAt ?? null;

  const start = useCallback((opts?: { chapters?: ChapterId[]; quick?: boolean }) => {
    setSeenChapters(parseSeenChapters(read(CHAPTERS_KEY)));
    setVarsState({});
    setDone([]);
    setStepIndex(0);
    if (opts?.quick) {
      // Nothing to open yet (Canvas not connected): leave out the two
      // assignment steps rather than counting steps nobody will see.
      const rows = typeof document !== "undefined" && !!document.querySelector("main [data-row]:not([data-task-id])");
      setPlan(rows ? QUICK_TOUR : QUICK_TOUR.filter((id) => id !== "open-assignment" && id !== "inside-assignment"));
      setPhase("steps");
    } else if (opts?.chapters?.length) {
      setPlan(planFor(opts.chapters, { only: true }));
      setPhase("steps");
    } else {
      setPlan([]);
      setPhase("welcome");
    }
    setActive(true);
  }, []);
  useUiEvent("tour", () => start());

  // Pick up a tour that was running before a reload.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || onboarding) return;
    const run: SavedRun | null = parseRun(read(RUN_KEY, "session"), Date.now(), KNOWN);
    if (!run) return;
    // After the first paint, so the server's markup (no tour) hydrates first.
    const t = setTimeout(() => {
      restored.current = true;
      setSeenChapters(parseSeenChapters(read(CHAPTERS_KEY)));
      setPlan(run.plan);
      setStepIndex(run.index);
      setDone(run.done);
      setPhase(run.phase);
      setActive(true);
    }, 0);
    return () => clearTimeout(t);
  }, [onboarding]);

  // First visit: open the welcome card on its own.
  useEffect(() => {
    // A link to one assignment or message (from a notification or email)
    // shows that first; the tour would navigate away from it.
    const deepLink = /[?&](assignment|comment|message|event|task)=/.test(location.search);
    if (!shouldAutoTour({ joined, now: Date.now(), seen: read(SEEN_KEY) === "1", running: !!read(RUN_KEY, "session"), deepLink, onboarding })) return;
    // It waits its turn like any other window (lib/prompt-queue.ts), so it
    // never opens on top of the Terms or a sheet that's already up.
    let started = false;
    let iv: ReturnType<typeof setInterval> | undefined;
    const t = setTimeout(() => {
      requestPrompt("tour", "urgent");
      const tryStart = () => {
        if (currentPrompt() !== "tour") return;
        started = true;
        clearInterval(iv);
        start({ quick: true });
      };
      iv = setInterval(tryStart, 250);
      tryStart();
    }, 900);
    return () => {
      clearTimeout(t);
      clearInterval(iv);
      if (!started) releasePrompt("tour");
    };
  }, [onboarding, joined, start]);

  // Remember the run so a reload carries on where it was.
  // (Not before the tour has run here: a saved run is still waiting to be
  // picked up on the first render.)
  const ran = useRef(false);
  useEffect(() => {
    if (!active) {
      if (ran.current) write(RUN_KEY, null, "session");
      return;
    }
    ran.current = true;
    write(RUN_KEY, JSON.stringify({ phase, plan, index: stepIndex, done, at: Date.now() } satisfies SavedRun), "session");
  }, [active, phase, plan, stepIndex, done]);

  const markSeen = useCallback(() => {
    setCompleted(true);
    write(SEEN_KEY, "1");
  }, []);

  const saveChapters = useCallback((reached: number) => {
    setSeenChapters((prev) => {
      const all = CHAPTER_IDS.filter((id) => prev.includes(id) || finishedChapters(plan, reached).includes(id));
      write(CHAPTERS_KEY, JSON.stringify(all));
      return all;
    });
  }, [plan]);

  const end = useCallback(() => {
    setActive(false);
    markSeen();
  }, [markSeen]);

  const begin = useCallback((chapters: ChapterId[], opts?: { only?: boolean }) => {
    const p = planFor(chapters, opts);
    if (!p.length) return;
    setPlan(p);
    setStepIndex(0);
    setDone([]);
    setPhase("steps");
  }, []);

  const next = useCallback(() => {
    if (phase !== "steps") return;
    if (stepIndex + 1 >= plan.length) {
      saveChapters(plan.length);
      markSeen();
      setPhase("finish");
      return;
    }
    setStepIndex(stepIndex + 1);
  }, [phase, stepIndex, plan.length, saveChapters, markSeen]);

  // Back goes to the last step you read (not into a window that's
  // already been closed, or a click that's already happened).
  const backTarget = useMemo(() => {
    for (let i = stepIndex - 1; i >= 0; i--) {
      const s = TOUR_STEPS[plan[i]];
      if (s && s.advance === "next" && !s.needs) return i;
    }
    return -1;
  }, [plan, stepIndex]);
  const back = useCallback(() => {
    if (backTarget >= 0) setStepIndex(backTarget);
  }, [backTarget]);

  const skip = useCallback(() => {
    if (phase === "steps") saveChapters(stepIndex);
    end();
  }, [phase, stepIndex, saveChapters, end]);

  const setVars = useCallback((patch: Partial<TourVars>) => setVarsState((v) => ({ ...v, ...patch })), []);
  const markDone = useCallback((id: string) => setDone((d) => (d.includes(id) ? d : [...d, id])), []);

  const value = useMemo<TourContextValue>(
    () => ({
      active,
      phase,
      completed,
      plan,
      stepIndex,
      step: active && phase === "steps" ? TOUR_STEPS[plan[stepIndex]] ?? null : null,
      vars,
      setVars,
      done,
      markDone,
      seenChapters,
      start,
      begin,
      next,
      back,
      canBack: backTarget >= 0,
      skip,
      close: end,
    }),
    [active, phase, completed, plan, stepIndex, vars, setVars, done, markDone, seenChapters, start, begin, next, back, backTarget, skip, end]
  );

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error("useTour must be used within TourProvider");
  return ctx;
}
