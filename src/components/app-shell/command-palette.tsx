"use client";
import { useDisplayPreferences } from "@/lib/display-prefs";
import { isPageHidden } from "@/lib/extra-pages";

import { openAssignment as openAssignmentWindow, openTask } from "@/lib/open-item";
import { useTheme } from "@/components/theme-provider";

import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import useSWR, { mutate as globalMutate } from "swr";
import { Command } from "cmdk";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Sun, Check, Star, CalendarRange, Mail, GraduationCap, StickyNote, Settings, Plus, RefreshCw, FileText, ListChecks, UserRound, UsersRound, Search, CornerDownLeft, Clock, BookOpen, X, EyeOff, Palette, Moon, Keyboard, Bug, Lightbulb, BarChart3, Flame, MapPin, Megaphone, Target, TrendingUp } from "@/components/icons";
import { AskMark } from "@/components/ui/ask-mark";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { IconTile } from "@/components/ui/grouped-list";
import { LivingOrb } from "@/components/agent/living-orb";
import { useLastDefined } from "@/lib/use-last-defined";
import { fetcher } from "@/lib/types";
import { askDocket, openUi, type UiTarget } from "@/lib/ui-bus";
import { useAssignments, useCourses, useTasks } from "@/lib/hooks";
import { useInboxFeed, feedItemHref, type FeedItem } from "@/lib/inbox-feed";
import { parseTask, describeDue } from "@/lib/parse-task";
import { cn } from "@/lib/utils";
import { searchScore } from "@/lib/search-score";
import { openDocketTarget } from "@/components/docket-viewer";
import type { AssignmentDTO, CourseDTO, NoteDTO, TaskDTO } from "@/lib/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onQuickAdd: () => void;
}

type Scope = "all" | "assignments" | "classes" | "materials" | "events" | "inbox" | "notes" | "tasks" | "people";
type CourseRef = { id: string; name: string; courseCode: string | null; color: string };
type Person = { id: string; name: string; role: string | null; courseId: string; course: CourseRef; score: number };
type FileHit = { id: string; canvasId: string; displayName: string; contentType: string | null; course: CourseRef; score: number };
type PageHit = { id: string; title: string; courseId: string; course: CourseRef; score: number };
type EventHit = { id: string; title: string; startAt: string | null; allDay: boolean; location: string | null; course: CourseRef | null; source: "canvas" | "docket"; score: number };
type ServerHits = { people: Person[]; files?: FileHit[]; pages?: PageHit[]; events?: EventHit[] };

type Result =
  | { kind: "assignment"; key: string; score: number; a: AssignmentDTO }
  | { kind: "task"; key: string; score: number; t: TaskDTO }
  | { kind: "note"; key: string; score: number; n: NoteDTO }
  | { kind: "class"; key: string; score: number; c: CourseDTO }
  | { kind: "inbox"; key: string; score: number; i: FeedItem }
  | { kind: "person"; key: string; score: number; p: Person }
  | { kind: "file"; key: string; score: number; f: FileHit }
  | { kind: "page"; key: string; score: number; pg: PageHit }
  | { kind: "event"; key: string; score: number; e: EventHit };

// Pages, settings and things you can do, with the words students actually
// use for them. `ui:` opens a piece of UI instead of a route, and `do:` runs
// an action (see runCommand below).
type PageEntry = { href: string; label: string; icon: typeof Sun; keywords?: string; group?: "page" | "setting" | "action" };
const PAGES: PageEntry[] = [
  { href: "/today", label: "Today", icon: Sun, keywords: "home dashboard due today planner this week to do upcoming next week later" },
  { href: "/calendar", label: "Calendar", icon: CalendarRange, keywords: "schedule week month events dates deadlines" },
  { href: "/inbox", label: "Inbox", icon: Mail, keywords: "messages announcements teachers comments mail feedback" },
  { href: "/grades", label: "Grades", icon: GraduationCap, keywords: "scores marks gpa what if report card percent" },
  { href: "/today?tab=missing", label: "Missing", icon: ListChecks, keywords: "late work overdue behind missed past due missing assignments" },
  { href: "/notes", label: "Notes", icon: StickyNote, keywords: "notebook write ideas" },
  { href: "/flashcards", label: "Flashcards", icon: StickyNote, keywords: "flashcards study cards quiz memorize review deck vocab terms quizlet test prep" },
  { href: "/settings", label: "Settings", icon: Settings, keywords: "account profile preferences options" },
  { href: "/courses", label: "Classes", icon: BookOpen, keywords: "courses subjects modules syllabus" },
  { href: "/today?tab=completed", label: "Done", icon: Check, keywords: "finished submitted completed turned in" },
  { href: "/starred", label: "Starred", icon: Star, keywords: "favorites saved important pinned" },
  { href: "/hidden", label: "Hidden", icon: EyeOff, keywords: "hidden unhide removed" },
  { href: "/files", label: "My files", icon: FileText, keywords: "uploads documents pdf attachments canvas files" },
  { href: "/scans", label: "Scans", icon: FileText, keywords: "scan scanner homework worksheet pdf camera" },
  { href: "/activity", label: "Recent activity", icon: RefreshCw, keywords: "feedback updates recent grades posted" },
  { href: "/analytics", label: "Insights", icon: ListChecks, keywords: "stats statistics analytics workload charts" },
  { href: "/groups", label: "Groups", icon: UsersRound, keywords: "group project team members leader classmates" },
  { href: "/office-hours", label: "Office hours", icon: UserRound, keywords: "appointments book teacher meeting" },
  { href: "/rewards", label: "Rewards progress", icon: Target, keywords: "xp level streak quests daily freeze gifts progress rewards" },
  { href: "/rewards?tab=league", label: "League", icon: TrendingUp, keywords: "leagues leaderboard ranking compete weekly standings" },
  { href: "/rewards?tab=invite", label: "Friends", icon: UsersRound, keywords: "friends buddy streak requests add friend" },
  { href: "/rewards?tab=refer", label: "Invite friends", icon: UserRound, keywords: "referral share link invite gems" },
  { href: "/rewards?tab=style", label: "Style", icon: Palette, keywords: "shop store buy avatar outfit profile banner frame companion pet collection equip gems cosmetics" },
  { href: "/rewards?tab=badges", label: "Awards", icon: Star, keywords: "badges achievements medals showcase" },
  { href: "/rewards?tab=guide", label: "Docket Guides", icon: Star, keywords: "ambassador guides guide dashboard" },
  { href: "/updates", label: "What’s new", icon: Megaphone, keywords: "updates changelog release version new features" },
  { href: "/more", label: "More", icon: Search, keywords: "everything tools menu all pages explore" },
  // Settings, each opening the right tab.
  { group: "setting", href: "/settings?tab=canvas", label: "Connect Canvas", icon: Settings, keywords: "canvas token reconnect sync connection disconnect expired" },
  { group: "setting", href: "/settings?tab=calendars", label: "Calendar links", icon: CalendarRange, keywords: "google calendar ical ics subscribe import school calendar outlook apple" },
  { group: "setting", href: "/settings?tab=family", label: "Family view", icon: UsersRound, keywords: "parent guardian mom dad share family" },
  { group: "setting", href: "/settings?tab=notifications", label: "Notifications", icon: Settings, keywords: "push alerts reminders email notify quiet hours ping" },
  { group: "setting", href: "/settings?tab=profile", label: "Name and time zone", icon: UserRound, keywords: "timezone name profile email account" },
  { group: "setting", href: "/settings?tab=delete", label: "Delete account", icon: UserRound, keywords: "delete remove account leave export data" },
  { group: "setting", href: "/settings?tab=workspaces", label: "Workspaces", icon: Settings, keywords: "workspace switch another school account space" },
  { group: "setting", href: "/settings?tab=rewards", label: "Turn Rewards on or off", icon: Flame, keywords: "rewards off disable xp streak hide gamification" },
  { group: "setting", href: "/settings?tab=app", label: "Get the app", icon: Settings, keywords: "install app iphone android phone home screen desktop download" },
  { group: "setting", href: "ui:themes", label: "Theme and background", icon: Palette, keywords: "theme background scene wallpaper accent color appearance look customize glass" },
  { group: "setting", href: "ui:effects", label: "Glow and check-off effects", icon: Palette, keywords: "glow effect confetti sound celebrate check off finish animation rewards gems" },
  { group: "setting", href: "ui:sidebar", label: "Edit the sidebar", icon: Palette, keywords: "sidebar shortcuts reorder classes order navigation customize" },
  { group: "setting", href: "ui:customize-today", label: "Customize Today", icon: Palette, keywords: "widgets cards today layout dashboard" },
  // Things you can do right from here.
  { group: "action", href: "do:task", label: "New task", icon: Plus, keywords: "add create todo reminder" },
  { group: "action", href: "/notes?new=1", label: "New note", icon: StickyNote, keywords: "add create write" },
  { group: "action", href: "do:sync", label: "Sync with Canvas", icon: RefreshCw, keywords: "refresh update reload pull latest" },
  { group: "action", href: "do:theme", label: "Switch light or dark mode", icon: Moon, keywords: "dark mode light mode night theme" },
  { group: "action", href: "do:plan", label: "Plan tonight", icon: Clock, keywords: "plan my night schedule tonight homework time estimate what should i do tonight" },
  { group: "action", href: "ui:week-recap", label: "Your week recap", icon: BarChart3, keywords: "recap wrapped week summary review stats how did i do" },
  { group: "action", href: "ui:focus", label: "Focus mode", icon: Clock, keywords: "focus timer pomodoro concentrate study session deep work quiet" },
  { group: "action", href: "ui:planner-time", label: "Got 20 minutes?", icon: Clock, keywords: "free time quick short fill gap what can i do now 10 20 30 minutes" },
  { group: "action", href: "ui:planner-study", label: "Study for a test", icon: BookOpen, keywords: "study plan test exam quiz review sessions prepare" },
  { group: "action", href: "ui:planner-workload", label: "Next two weeks", icon: CalendarRange, keywords: "workload busy heavy crunch spread forecast week ahead balance" },
  { group: "action", href: "ui:planner-break", label: "Break mode", icon: Sun, keywords: "vacation holiday break winter spring pause streak off school" },
  { group: "action", href: "ui:shortcuts", label: "Keyboard shortcuts", icon: Keyboard, keywords: "keys hotkeys shortcuts keyboard" },
  { group: "action", href: "ui:tour", label: "Take the tour", icon: MapPin, keywords: "tour help tutorial walkthrough how to start" },
  { group: "action", href: "ui:bug-report", label: "Report a bug", icon: Bug, keywords: "bug problem broken feedback help issue" },
  { group: "action", href: "ui:feature-request", label: "Suggest a feature", icon: Lightbulb, keywords: "idea feature request wish suggest feedback add" },
];
const JUMP = ["/today", "/calendar", "/inbox", "/grades", "/today?tab=missing", "/notes"];
// Apple system colours, one per place, so the row reads like a dock.
const JUMP_TINT: Record<string, string> = {
  "/today": "#ff9f0a",
  "/calendar": "#ff453a",
  "/inbox": "#0a84ff",
  "/grades": "#30d158",
  "/today?tab=missing": "#ff375f",
  "/notes": "#ffcc00",
};

const SCOPES: { key: Scope; label: string }[] = [
  { key: "all", label: "All" },
  { key: "assignments", label: "Assignments" },
  { key: "classes", label: "Classes" },
  { key: "materials", label: "Files & pages" },
  { key: "events", label: "Calendar" },
  { key: "inbox", label: "Inbox" },
  { key: "notes", label: "Notes" },
  { key: "tasks", label: "Tasks" },
  { key: "people", label: "People" },
];

const SUGGESTIONS = ["What's due this week?", "What should I work on first?", "Am I missing anything?"];
const RECENT_KEY = "docket-recent-searches";
const QUESTION = /\?\s*$|^(what|whats|what's|when|where|which|who|how|why|should|do|does|did|can|could|is|are|am|summari[sz]e|explain|help|plan|tell|give)\b/i;

// Phrase and title matches first, then word coverage; numbers, short forms
// ("hw 3") and small typos are understood. See lib/search-score.
const score = searchScore;

function Highlight({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q) : -1;
  if (i === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-[4px] bg-accent-soft px-0.5 text-accent">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}
function saveRecent(q: string) {
  try {
    const next = [q, ...readRecent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {}
}

/**
 * Search, rebuilt: one glass sheet that finds anything in Docket the
 * instant you type (it searches what's already loaded — no waiting on the
 * server, and never case-sensitive), previews the highlighted result, and
 * answers questions with the assistant right in place.
 */
export function CommandPalette({ open, onOpenChange, onQuickAdd }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>("all");
  const [selected, setSelected] = useState("");
  const [recent, setRecent] = useState<string[]>([]);

  const { assignments, timezone } = useAssignments();
  const { tasks } = useTasks();
  const { courses } = useCourses();
  const { items: feed } = useInboxFeed();
  // Notes and people load only while search is open.
  const { data: notesData } = useSWR<{ notes: NoteDTO[] }>(open ? "/api/notes" : null, fetcher);
  const retainedNotes = useLastDefined(notesData);
  const stableNotes = open ? notesData : retainedNotes;
  const q = query.trim().toLowerCase();
  const { data: peopleData } = useSWR<ServerHits>(open && q.length >= 2 && ["all", "people", "materials", "events"].includes(scope) ? `/api/search?q=${encodeURIComponent(q)}` : null, fetcher, { keepPreviousData: true });
  const retainedPeople = useLastDefined(peopleData);
  const stablePeople = open ? peopleData : retainedPeople;
  const tz = timezone ?? "America/New_York";

  // Fresh sheet every time it opens (reset on open, not close, so nothing
  // swaps out from under the closing animation).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery("");
      setScope("all");
      setRecent(readRecent());
    }
  }

  const results = useMemo<Result[]>(() => {
    if (!q) return [];
    const out: Result[] = [];
    const want = (s: Scope) => scope === "all" || scope === s;
    if (want("assignments"))
      for (const a of assignments) {
        const s = Math.max(score(a.name, q), score(a.course.courseCode, q) * 0.5, score(a.course.name, q) * 0.4);
        // Things still to do rank above things already done.
        if (s) out.push({ kind: "assignment", key: `a:${a.id}`, score: s + (a.status === "completed" ? 0 : 8), a });
      }
    if (want("classes"))
      for (const c of courses.filter((c) => c.isActive && !c.archived)) {
        const s = Math.max(score(c.name, q), score(c.courseCode, q));
        if (s) out.push({ kind: "class", key: `c:${c.id}`, score: s + 10, c });
      }
    if (want("inbox"))
      for (const i of feed) {
        const s = Math.max(score(i.title, q), score(i.from, q) * 0.7, score(i.preview, q) * 0.5);
        if (s) out.push({ kind: "inbox", key: `i:${i.id}`, score: s, i });
      }
    if (want("tasks"))
      for (const t of tasks) {
        const s = score(t.title, q);
        if (s) out.push({ kind: "task", key: `t:${t.id}`, score: s + (t.completed ? 0 : 6), t });
      }
    if (want("notes"))
      for (const n of stableNotes?.notes ?? []) {
        const s = Math.max(score(n.title, q), score(n.body, q) * 0.5);
        if (s) out.push({ kind: "note", key: `n:${n.id}`, score: s, n });
      }
    if (want("people")) for (const p of stablePeople?.people ?? []) out.push({ kind: "person", key: `p:${p.id}`, score: p.score * 0.8, p });
    if (want("materials")) {
      for (const f of stablePeople?.files ?? []) out.push({ kind: "file", key: `f:${f.id}`, score: f.score * 0.9, f });
      for (const pg of stablePeople?.pages ?? []) out.push({ kind: "page", key: `pg:${pg.id}`, score: pg.score * 0.9, pg });
    }
    if (want("events")) for (const e of stablePeople?.events ?? []) out.push({ kind: "event", key: `e:${e.id}`, score: e.score * 0.85, e });
    return out.sort((x, y) => y.score - x.score).slice(0, scope === "all" ? 24 : 50);
  }, [q, scope, assignments, courses, feed, tasks, stableNotes, stablePeople]);

  const [display] = useDisplayPreferences();
  const hiddenPages = display.hiddenPages;
  const matchingEntries = useMemo(() => q && scope === "all" ? PAGES.filter(page => !isPageHidden(page.href, hiddenPages)).map(page => ({ page, s: Math.max(score(page.label, q) * 1.1, score(page.keywords, q) * 0.9) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.page) : [], [q, scope, hiddenPages]);
  const matchingPages = matchingEntries.filter(p => p.group !== "action").slice(0, 6);
  const matchingActions = matchingEntries.filter(p => p.group === "action").slice(0, 3);

  const looksLikeQuestion = QUESTION.test(query.trim());
  const parsed = useMemo(() => parseTask(query), [query]);

  const nextUp = useMemo(
    () =>
      assignments
        .filter((a) => a.dueAt && (a.status === "upcoming" || a.status === "due_today"))
        .sort((x, y) => (x.dueAt ?? "").localeCompare(y.dueAt ?? ""))
        .slice(0, 3),
    [assignments]
  );
  // What to offer to ask, from what's actually on their plate.
  const missingCount = useMemo(() => assignments.filter((a) => a.status === "missing" && !a.hidden).length, [assignments]);
  const smart = useMemo(() => {
    const out: string[] = [];
    if (missingCount > 0) out.push(missingCount === 1 ? "How do I catch up on my missing work?" : `Which of my ${missingCount} missing assignments first?`);
    if (nextUp[0]) out.push(`Help me start ${nextUp[0].name}`);
    out.push("What should I work on tonight?");
    for (const fallback of SUGGESTIONS) if (out.length < 3 && !out.includes(fallback)) out.push(fallback);
    return out.slice(0, 3);
  }, [missingCount, nextUp]);
  const preview = results.find((r) => r.key === selected) ?? null;
  const { toggle: toggleTheme } = useTheme();

  /** Open a page, a setting, or run an action from the list above. */
  function runCommand(entry: PageEntry) {
    const { href } = entry;
    if (href.startsWith("ui:")) {
      if (q) saveRecent(query.trim());
      close();
      return openUi(href.slice(3) as UiTarget);
    }
    if (href.startsWith("do:")) {
      close();
      if (href === "do:task") return onQuickAdd();
      if (href === "do:sync") return openUi("sync");
      if (href === "do:theme") return toggleTheme();
      if (href === "do:plan") {
        if (pathname !== "/today") router.push("/today");
        return openUi("plan-tonight");
      }
      return;
    }
    go(href);
  }

  function close() {
    onOpenChange(false);
  }
  function go(href: string) {
    if (q) saveRecent(query.trim());
    close();
    const qi = href.indexOf("?");
    // Opening an item on this page is just a URL change: skip the server.
    if (qi >= 0 && href.slice(0, qi) === pathname) {
      const p = new URLSearchParams(href.slice(qi + 1));
      const id = p.get("assignment");
      if (id) return openAssignmentWindow(id, p.get("comment"));
    }
    router.push(href);
  }
  function open_(r: Result) {
    if (r.kind === "assignment") return go(`${pathname}?assignment=${r.a.id}`);
    if (r.kind === "class") return go(`/courses/${r.c.id}`);
    if (r.kind === "inbox") return go(r.i.kind === "comment" ? feedItemHref(r.i, pathname) : `/inbox?item=${r.i.id}`);
    if (r.kind === "task") {
      if (q) saveRecent(query.trim());
      close();
      return openTask(r.t.id);
    }
    if (r.kind === "note") return go(`/notes?note=${r.n.id}`);
    if (r.kind === "file") {
      if (q) saveRecent(query.trim());
      close();
      return openDocketTarget({ kind: "file", fileId: r.f.canvasId, name: r.f.displayName });
    }
    if (r.kind === "page") {
      if (q) saveRecent(query.trim());
      close();
      return openDocketTarget({ kind: "page", courseId: r.pg.courseId, pageId: r.pg.id, title: r.pg.title });
    }
    if (r.kind === "event") return go(r.e.startAt ? `/calendar?date=${DateTime.fromISO(r.e.startAt).setZone(tz).toISODate()}` : "/calendar");
    return go(`/courses/${r.p.courseId}?tab=people`);
  }

  // Questions go to the one assistant (the same window the orb opens).
  const handingOff = useRef(false);
  function ask(text: string) {
    const question = text.trim();
    if (!question) return;
    saveRecent(question);
    // The assistant takes focus; search mustn't hand it back to the page.
    handingOff.current = true;
    close();
    askDocket(question);
  }

  async function createTask() {
    const title = parsed.title || query.trim();
    if (!title) return;
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, dueAt: parsed.due ? parsed.due.toUTC().toISO() : null, priority: parsed.priority }),
    });
    if (!res.ok) return toast.error("Couldn't add that task");
    void globalMutate("/api/tasks");
    toast.success(parsed.due ? `Task added, ${describeDue(parsed.due).toLowerCase()}` : "Task added");
    close();
  }

  const askItem = (
    <Command.Item key="ask" value="ask" onSelect={() => ask(query)} className="search-item">
      <span aria-hidden className="flex size-8 shrink-0 items-center justify-center">
        <AskMark className="size-7" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold text-foreground">Ask Docket</span>
        <span className="block truncate text-[12px] text-foreground-muted">&ldquo;{query.trim()}&rdquo;</span>
      </span>
      <kbd className="search-kbd">Tab</kbd>
    </Command.Item>
  );

  // Before you type, the sheet is as tall as what it shows; with results
  // it's taller. Both are real numbers, and the change between them is
  // animated by hand (height can't glide to or from "auto").
  const [restHeight, setRestHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!open || q) return;
    // The sheet mounts a frame after `open` flips (it's portaled): measure
    // once it's there, and again after it settles (fonts, recent searches).
    let raf = 0;
    let tries = 0;
    const measure = () => {
      const el = document.querySelector<HTMLElement>(".search-sheet");
      if (!el) {
        if (tries++ < 10) raf = requestAnimationFrame(measure);
        return;
      }
      const prev = el.style.height;
      el.style.height = "auto";
      const h = Math.ceil(el.scrollHeight);
      el.style.height = prev;
      if (h) setRestHeight((cur) => (cur === h ? cur : h));
    };
    measure();
    const t = setTimeout(measure, 180);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [open, q, recent.length]);
  const sheetHeight = q ? Math.round(Math.min(620, (typeof window === "undefined" ? 900 : window.innerHeight) * 0.84)) : restHeight;
  const shownHeight = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = document.querySelector<HTMLElement>(".search-sheet");
    const from = shownHeight.current;
    shownHeight.current = sheetHeight;
    if (!el || !from || !sheetHeight || from === sheetHeight || !open) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate([{ height: `${from}px` }, { height: `${sheetHeight}px` }], { duration: 220, easing: "cubic-bezier(0.32, 0.72, 0, 1)" });
  }, [sheetHeight, open]);
  useLayoutEffect(() => {
    if (!open) shownHeight.current = null;
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showClose={false}
        phone="top"
        className="search-sheet search-ask top-[7vh] flex max-h-[84dvh] w-[calc(100vw-1.5rem)] max-w-[720px] translate-y-0 flex-col gap-0 overflow-visible p-0"
        style={{ height: sheetHeight ? `${sheetHeight}px` : "auto" }}
        onCloseAutoFocus={(e) => {
          if (!handingOff.current) return;
          handingOff.current = false;
          e.preventDefault();
        }}
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        <Command
          shouldFilter={false}
          value={selected}
          onValueChange={setSelected}
          loop
          className="flex min-h-0 flex-1 flex-col"
          onKeyDown={(e) => {
            if (e.key === "Tab" && q) {
              e.preventDefault();
              void ask(query);
            }
          }}
        >
          {/* The field. */}
          {/* The same dark bar the assistant uses, so asking feels continuous. */}
          <div className="ask-bar shrink-0">
            {/* The magnifier becomes the orb as soon as what you type reads
                like a question: Enter or Tab will ask, not search. */}
            <span aria-hidden className="search-lead relative z-[1] grid size-11 shrink-0 place-items-center text-foreground-muted" data-ask={looksLikeQuestion || undefined}>
              <Search className="search-lead-icon size-5" />
              <LivingOrb state="idle" className="search-lead-orb size-8" />
            </span>
              <Command.Input
                autoFocus
                value={query}
                onValueChange={(v) => {
                  setQuery(v);
                  setSelected("");
                }}
                aria-label="Search your classes and planner"
                placeholder="Search or ask anything"
                className="ask-bar-input"
                data-gramm="false"
                data-enable-grammarly="false"
              />
            {query && (
              <button onClick={() => setQuery("")} aria-label="Clear" className="ask-bar-btn">
                <X className="size-4" />
              </button>
            )}
            {q && (
              <button
                onClick={() => ask(query)}
                className="relative z-[1] hidden h-10 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-[14px] font-semibold text-accent-foreground transition-transform active:scale-95 sm:flex"
              >
                <AskMark className="size-4 shadow-none" /> Ask <kbd className="ml-1 rounded bg-white/20 px-1.5 text-[11px] font-semibold">Tab</kbd>
              </button>
            )}
            <button type="button" onClick={() => onOpenChange(false)} aria-label="Close search" className="ask-bar-btn"><X className="size-4" /></button>
          </div>
          <div className="ask-sheet mt-2.5 flex min-h-0 flex-1 flex-col">

          {q && (
            <div className="flex shrink-0 gap-1.5 overflow-x-auto px-4 pb-3 pt-3.5 [scrollbar-width:none]">
              {SCOPES.map((s) => (
                <button
                  key={s.key}
                  onClick={() => setScope(s.key)}
                  aria-pressed={scope === s.key}
                  className={cn(
                    "h-7 shrink-0 rounded-full px-3 text-[12px] font-semibold transition-[background-color,color,box-shadow] duration-200",
                    scope === s.key ? "bg-foreground text-background" : "glass-control text-foreground-muted hover:text-foreground"
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          <div className="min-h-0 flex-1 border-t border-border/70">
            {(
              <div className="flex h-full min-h-0">
                <Command.List className="search-list min-h-0 flex-1 overflow-y-auto px-2.5 py-2.5">
                  {!q ? (
                    <>
                      <Command.Group heading="Jump to">
                        <div className="grid grid-cols-3 gap-2 px-1.5 pb-1 sm:grid-cols-6">
                          {JUMP.map((href) => PAGES.find((p) => p.href === href)!).map((p) => (
                            <Command.Item key={p.href} value={`go:${p.href}`} onSelect={() => go(p.href)} className="search-tile">
                              <IconTile tile={JUMP_TINT[p.href]} size="lg"><p.icon weight="bold" /></IconTile>
                              <span className="text-[12px] font-medium text-foreground">{p.label}</span>
                            </Command.Item>
                          ))}
                        </div>
                      </Command.Group>
                      <Command.Group heading="Ask Docket">
                        {smart.map((text) => (
                          <Command.Item key={text} value={`suggest:${text}`} onSelect={() => ask(text)} className="search-item">
                            <span aria-hidden className="flex size-8 shrink-0 items-center justify-center">
                              <AskMark className="size-7" />
                            </span>
                            <ItemText title={text} />
                          </Command.Item>
                        ))}
                      </Command.Group>
                      {nextUp.length > 0 && (
                        <Command.Group heading="Up next">
                          {nextUp.map((a) => (
                            <Command.Item key={a.id} value={`next:${a.id}`} onSelect={() => go(`${pathname}?assignment=${a.id}`)} className="search-item">
                              <ResultIcon color={a.course.color}>
                                <BookOpen className="size-4" />
                              </ResultIcon>
                              <ItemText title={a.name} meta={`${a.course.courseCode ?? a.course.name} · ${DateTime.fromISO(a.dueAt!).setZone(tz).toRelative()}`} />
                            </Command.Item>
                          ))}
                        </Command.Group>
                      )}
                      {recent.length > 0 && (
                        <Command.Group heading="Recent">
                          {recent.map((r) => (
                            <Command.Item key={r} value={`recent:${r}`} onSelect={() => setQuery(r)} className="search-item">
                              <ResultIcon>
                                <Clock className="size-4" />
                              </ResultIcon>
                              <ItemText title={r} />
                            </Command.Item>
                          ))}
                        </Command.Group>
                      )}
                      <Command.Group heading="Actions">
                        <Command.Item
                          value="act:task"
                          onSelect={() => {
                            close();
                            onQuickAdd();
                          }}
                          className="search-item"
                        >
                          <ResultIcon>
                            <Plus className="size-4" />
                          </ResultIcon>
                          <ItemText title="New task" />
                        </Command.Item>
                        <Command.Item
                          value="act:sync"
                          onSelect={() => {
                            close();
                            openUi("sync");
                          }}
                          className="search-item"
                        >
                          <ResultIcon>
                            <RefreshCw className="size-4" />
                          </ResultIcon>
                          <ItemText title="Sync with Canvas" />
                        </Command.Item>
                      </Command.Group>
                    </>
                  ) : (
                    <>
                      {matchingPages.length > 0 && <Command.Group heading="Pages and settings">{matchingPages.map(page => <Command.Item key={page.label} value={`page:${page.label}`} onSelect={() => runCommand(page)} className="search-item"><ResultIcon><page.icon className="size-4" /></ResultIcon><ItemText title={<Highlight text={page.label} q={q} />} meta={page.group === "setting" ? "Setting" : undefined} /></Command.Item>)}</Command.Group>}
                      {matchingActions.length > 0 && <Command.Group heading="Actions">{matchingActions.map(action => <Command.Item key={action.label} value={`do:${action.label}`} onSelect={() => runCommand(action)} className="search-item"><ResultIcon><action.icon className="size-4" /></ResultIcon><ItemText title={<Highlight text={action.label} q={q} />} /></Command.Item>)}</Command.Group>}
                      {looksLikeQuestion && <Command.Group heading="Assistant">{askItem}</Command.Group>}
                      {results.length > 0 && (
                        <Command.Group heading={scope === "all" ? "Best matches" : SCOPES.find((s) => s.key === scope)?.label}>
                          {results.map((r) => (
                            <Command.Item key={r.key} value={r.key} onSelect={() => open_(r)} className="search-item">
                              <ResultRow r={r} q={q} tz={tz} />
                            </Command.Item>
                          ))}
                        </Command.Group>
                      )}
                      {!looksLikeQuestion && <Command.Group heading="Assistant">{askItem}</Command.Group>}
                      {results.length === 0 && matchingPages.length === 0 && matchingActions.length === 0 && (
                        <div className="mx-2 my-3 rounded-2xl border border-border/60 bg-surface/45 px-4 py-5 text-center">
                          <p className="text-[14px] font-medium text-foreground">No matches yet</p>
                          <p className="mt-1 text-[12px] text-foreground-muted">Try a class name or a shorter phrase, or press Tab to ask Docket.</p>
                        </div>
                      )}
                      <Command.Group heading="Add">
                        <Command.Item value="create" onSelect={createTask} className="search-item">
                          <ResultIcon>
                            <Plus className="size-4" />
                          </ResultIcon>
                          <ItemText
                            title={`Create task “${parsed.title || query.trim()}”`}
                            meta={[parsed.due && describeDue(parsed.due), parsed.priority && `${parsed.priority} priority`].filter(Boolean).join(" · ") || "No date"}
                          />
                        </Command.Item>
                      </Command.Group>
                    </>
                  )}
                </Command.List>

                {/* Preview of the highlighted result (wide screens). */}
                {q && preview && (
                  <aside key={preview.key} className="search-pop hidden w-[260px] shrink-0 border-l border-border/70 p-4 md:block">
                    <Preview r={preview} tz={tz} onOpen={() => open_(preview)} />
                  </aside>
                )}
              </div>
            )}
          </div>

          <footer className="hidden shrink-0 items-center gap-4 border-t border-border/70 px-5 py-2.5 text-[12px] text-foreground-subtle sm:flex">
            <span className="flex items-center gap-1.5">
              <kbd className="search-kbd">↑↓</kbd> move
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="search-kbd">
                <CornerDownLeft className="size-3" />
              </kbd>
              open
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="search-kbd">Tab</kbd> ask Docket
            </span>
            <span className="ml-auto flex items-center gap-1.5">
              <kbd className="search-kbd">esc</kbd> close
            </span>
          </footer>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function ResultIcon({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <span
      className="flex size-8 shrink-0 items-center justify-center"
      style={{ color: color ?? "var(--foreground-subtle)" }}
    >
      {children}
    </span>
  );
}

function ItemText({ title, meta }: { title: ReactNode; meta?: ReactNode }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[14px] font-medium text-foreground">{title}</span>
      {meta && <span className="block truncate text-[12px] text-foreground-muted">{meta}</span>}
    </span>
  );
}

const KIND_LABEL: Record<Result["kind"], string> = { assignment: "Assignment", task: "Task", note: "Note", class: "Class", inbox: "Inbox", person: "Person", file: "File", page: "Class page", event: "Event" };

function ResultRow({ r, q, tz }: { r: Result; q: string; tz: string }) {
  const due = (iso: string | null) => (iso ? DateTime.fromISO(iso).setZone(tz).toRelative() : null);
  let icon: ReactNode;
  let title = "";
  let meta: string | null = null;
  if (r.kind === "assignment") {
    icon = <ResultIcon color={r.a.course.color}><BookOpen className="size-4" /></ResultIcon>;
    title = r.a.name;
    meta = [r.a.course.courseCode ?? r.a.course.name, r.a.status === "completed" ? "Done" : due(r.a.dueAt) && `due ${due(r.a.dueAt)}`].filter(Boolean).join(" · ");
  } else if (r.kind === "class") {
    icon = <ResultIcon color={r.c.color}><GraduationCap className="size-4" /></ResultIcon>;
    title = r.c.name;
    meta = r.c.courseCode;
  } else if (r.kind === "inbox") {
    icon = <ResultIcon color={r.i.course?.color}><Mail className="size-4" /></ResultIcon>;
    title = r.i.title;
    meta = [r.i.from, r.i.course?.courseCode ?? r.i.course?.name].filter(Boolean).join(" · ");
  } else if (r.kind === "task") {
    icon = <ResultIcon><ListChecks className="size-4" /></ResultIcon>;
    title = r.t.title;
    meta = r.t.completed ? "Done" : r.t.dueAt ? `due ${due(r.t.dueAt)}` : "Task";
  } else if (r.kind === "note") {
    icon = <ResultIcon color={r.n.course?.color}><FileText className="size-4" /></ResultIcon>;
    title = r.n.title;
    meta = r.n.body.slice(0, 80) || "Note";
  } else if (r.kind === "file") {
    icon = <ResultIcon color={r.f.course.color}><FileText className="size-4" /></ResultIcon>;
    title = r.f.displayName;
    meta = r.f.course.courseCode ?? r.f.course.name;
  } else if (r.kind === "page") {
    icon = <ResultIcon color={r.pg.course.color}><BookOpen className="size-4" /></ResultIcon>;
    title = r.pg.title;
    meta = `Page · ${r.pg.course.courseCode ?? r.pg.course.name}`;
  } else if (r.kind === "event") {
    icon = <ResultIcon color={r.e.course?.color}><CalendarRange className="size-4" /></ResultIcon>;
    title = r.e.title;
    meta = [r.e.startAt && DateTime.fromISO(r.e.startAt).setZone(tz).toFormat(r.e.allDay ? "ccc, LLL d" : "ccc, LLL d · h:mm a"), r.e.course?.courseCode ?? r.e.course?.name ?? (r.e.source === "docket" ? "Your event" : null)].filter(Boolean).join(" · ");
  } else {
    icon = <ResultIcon color={r.p.course.color}><UserRound className="size-4" /></ResultIcon>;
    title = r.p.name;
    meta = `${r.p.role === "teacher" ? "Teacher" : r.p.role === "ta" ? "TA" : "Classmate"} · ${r.p.course.courseCode ?? r.p.course.name}`;
  }
  return (
    <>
      {icon}
      <ItemText title={<Highlight text={title} q={q} />} meta={meta} />
      <span className="hidden shrink-0 text-[11px] font-medium text-foreground-subtle sm:inline">{KIND_LABEL[r.kind]}</span>
    </>
  );
}

function Preview({ r, tz, onOpen }: { r: Result; tz: string; onOpen: () => void }) {
  const strip = (html: string | null) => (html ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  const color =
    r.kind === "assignment" ? r.a.course.color : r.kind === "class" ? r.c.color : r.kind === "inbox" ? r.i.course?.color : r.kind === "person" ? r.p.course.color : r.kind === "note" ? r.n.course?.color : r.kind === "file" ? r.f.course.color : r.kind === "page" ? r.pg.course.color : r.kind === "event" ? r.e.course?.color : undefined;
  const title = r.kind === "assignment" ? r.a.name : r.kind === "class" ? r.c.name : r.kind === "inbox" ? r.i.title : r.kind === "task" ? r.t.title : r.kind === "note" ? r.n.title : r.kind === "file" ? r.f.displayName : r.kind === "page" ? r.pg.title : r.kind === "event" ? r.e.title : r.p.name;
  const facts: string[] = [];
  let body = "";
  if (r.kind === "assignment") {
    if (r.a.dueAt) facts.push(`Due ${DateTime.fromISO(r.a.dueAt).setZone(tz).toFormat("ccc, LLL d · h:mm a")}`);
    if (r.a.pointsPossible != null) facts.push(r.a.score != null ? `${r.a.score} / ${r.a.pointsPossible} pts` : `${r.a.pointsPossible} pts`);
    const st = r.a.status === "completed" ? "done" : r.a.status.replace(/_/g, " ");
    facts.push(st[0].toUpperCase() + st.slice(1));
    body = strip(r.a.description);
  } else if (r.kind === "class") {
    if (r.c.currentGrade || r.c.currentScore != null) facts.push(`Grade ${r.c.currentGrade ?? `${r.c.currentScore}%`}`);
    if (r.c.term) facts.push(r.c.term);
  } else if (r.kind === "inbox") {
    if (r.i.from) facts.push(r.i.from);
    if (r.i.at) facts.push(DateTime.fromISO(r.i.at).setZone(tz).toRelative() ?? "");
    body = r.i.preview;
  } else if (r.kind === "task") {
    if (r.t.dueAt) facts.push(`Due ${DateTime.fromISO(r.t.dueAt).setZone(tz).toFormat("ccc, LLL d · h:mm a")}`);
    if (r.t.priority) facts.push(`${r.t.priority} priority`);
    body = r.t.description ?? "";
  } else if (r.kind === "note") {
    body = r.n.body;
  } else if (r.kind === "file") {
    facts.push(r.f.course.name);
    if (r.f.contentType) facts.push(r.f.contentType.split("/").pop()!.toUpperCase().slice(0, 8));
  } else if (r.kind === "page") {
    facts.push(r.pg.course.name);
  } else if (r.kind === "event") {
    if (r.e.startAt) facts.push(DateTime.fromISO(r.e.startAt).setZone(tz).toFormat(r.e.allDay ? "ccc, LLL d" : "ccc, LLL d · h:mm a"));
    if (r.e.location) facts.push(r.e.location);
    if (r.e.course) facts.push(r.e.course.name);
  } else {
    facts.push(r.p.role === "teacher" ? "Teacher" : r.p.role ?? "Classmate", r.p.course.name);
  }
  return (
    <div className="flex h-full flex-col">
      <span className="mb-2 h-1 w-10 rounded-full" style={{ background: color ?? "var(--accent)" }} />
      <p className="text-[12px] font-semibold text-foreground-subtle">{KIND_LABEL[r.kind]}</p>
      <p className="mt-1 line-clamp-3 text-[16px] font-semibold leading-snug tracking-tight text-foreground">{title}</p>
      {facts.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {facts.filter(Boolean).map((f) => (
            <span key={f} className="glass-control rounded-full px-2.5 py-1 text-[12px] font-medium text-foreground-muted">
              {f}
            </span>
          ))}
        </div>
      )}
      {body && <p className="mt-3 line-clamp-[8] text-[13px] leading-relaxed text-foreground-muted">{body}</p>}
      <button onClick={onOpen} className="glass-tint mt-auto flex h-9 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold text-accent-foreground transition-[filter,transform,scale] hover:brightness-105 active:scale-[0.98]">
        Open <CornerDownLeft className="size-3.5" />
      </button>
    </div>
  );
}
