"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { mutate as globalMutate } from "swr";
import { Command } from "cmdk";
import {
  Sun,
  CalendarDays,
  CalendarRange,
  BookOpen,
  Star,
  AlertTriangle,
  CheckCircle2,
  StickyNote,
  BarChart3,
  Settings,
  Plus,
  RefreshCw,
  FileText,
  ListChecks,
  UserRound,
  Sparkles,
  ArrowLeft,
  Loader2,
} from "lucide-react";
import { fetcher } from "@/lib/types";
import { useTheme } from "@/components/theme-provider";
import { ChatMessageText } from "@/components/agent/chat-text";
import type { AssignmentDTO, TaskDTO, NoteDTO, CourseDTO, CoursePersonDTO } from "@/lib/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onQuickAdd: () => void;
}

interface SearchResults {
  assignments: AssignmentDTO[];
  tasks: TaskDTO[];
  notes: NoteDTO[];
  courses: CourseDTO[];
  people: (CoursePersonDTO & { course: CourseDTO })[];
}

const GROUP_CLASS =
  "px-1 pb-1 pt-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-foreground-subtle";
const ITEM_CLASS =
  "flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-overlay-hover-strong";

const PAGES = [
  { href: "/today", label: "Today", icon: Sun },
  { href: "/upcoming", label: "Upcoming", icon: CalendarDays },
  { href: "/calendar", label: "Calendar", icon: CalendarRange },
  { href: "/courses", label: "Courses", icon: BookOpen },
  { href: "/starred", label: "Starred", icon: Star },
  { href: "/missing", label: "Missing", icon: AlertTriangle },
  { href: "/completed", label: "Completed", icon: CheckCircle2 },
  { href: "/notes", label: "Notes", icon: StickyNote },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function CommandPalette({ open, onOpenChange, onQuickAdd }: Props) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [asked, setAsked] = useState<{ question: string; answer: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  useEffect(() => {
    // Clear on *open*, not on close — clearing on close swaps the visible
    // content (search results -> quick actions/go-to list, a different
    // height) out from under the close animation, so the dialog visibly
    // snaps to a short strip before it even starts animating shut.
    if (open) {
      setQuery("");
      setAsked(null);
      setAskError(null);
    }
  }, [open]);

  useEffect(() => {
    // Typing again after an answer leaves the "answer" view and goes back
    // to live search — the query box driving two different result shapes
    // at once would be confusing.
    setAsked(null);
    setAskError(null);
    if (query.trim().length < 2) {
      setResults(null);
      return;
    }
    const controller = new AbortController();
    const id = setTimeout(() => {
      fetcher(`/api/search?q=${encodeURIComponent(query)}`)
        .then(setResults)
        .catch(() => {});
    }, 150);
    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [query]);

  function go(href: string) {
    router.push(href);
    onOpenChange(false);
  }

  async function askAI(question: string) {
    const trimmed = question.trim();
    if (!trimmed || asking) return;
    setAsking(true);
    setAskError(null);
    try {
      const res = await fetch("/api/ai/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [{ role: "user", content: trimmed }] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't get an answer");
      setAsked({ question: trimmed, answer: data.reply });
      if (data.actions?.length > 0) {
        globalMutate("/api/assignments");
        globalMutate("/api/tasks");
        globalMutate("/api/notes");
        globalMutate("/api/auth/me");
      }
      const clientActions: ({ type: "set_theme"; theme: "light" | "dark" } | { type: "navigate"; path: string })[] =
        data.clientActions ?? [];
      for (const action of clientActions) {
        if (action.type === "set_theme") setTheme(action.theme);
        if (action.type === "navigate") {
          onOpenChange(false);
          router.push(action.path);
        }
      }
    } catch (err) {
      setAskError(err instanceof Error ? err.message : "Couldn't get an answer");
    } finally {
      setAsking(false);
    }
  }

  const hasResults = useMemo(
    () =>
      results &&
      (results.assignments.length ||
        results.tasks.length ||
        results.notes.length ||
        results.courses.length ||
        results.people.length),
    [results]
  );

  const showingAnswer = asking || asked || askError;

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Command palette"
      shouldFilter={false}
      overlayClassName="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out"
      contentClassName="glass fixed left-1/2 top-[18%] z-50 w-full max-w-xl -translate-x-1/2 overflow-hidden rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] outline-none data-[state=open]:animate-scale-in data-[state=closed]:animate-scale-out"
    >
      <div className="flex items-center gap-2 border-b border-border/60 px-4">
        {showingAnswer ? (
          <button
            onClick={() => {
              setAsked(null);
              setAskError(null);
            }}
            className="flex h-12 shrink-0 items-center gap-1.5 text-[13px] font-medium text-foreground-muted hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" /> Back
          </button>
        ) : (
          <Sparkles className="size-4 shrink-0 text-accent" />
        )}
        <Command.Input
          value={query}
          onValueChange={setQuery}
          placeholder="Search assignments, courses, people… or ask anything"
          className="h-12 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-subtle"
        />
        <kbd className="shrink-0 rounded border border-border-strong px-1.5 py-0.5 text-[10px] text-foreground-subtle">
          Esc
        </kbd>
      </div>

      {showingAnswer ? (
        <div className="max-h-[60vh] overflow-y-auto p-4">
          {asking && (
            <div className="flex items-center gap-2 text-[13px] text-foreground-subtle">
              <Loader2 className="size-3.5 animate-spin" /> Thinking…
            </div>
          )}
          {askError && <p className="text-[13px] text-danger">{askError}</p>}
          {asked && (
            <div className="flex flex-col gap-2">
              <p className="text-[12px] font-medium text-foreground-subtle">{asked.question}</p>
              <div className="rounded-[var(--radius-md)] border border-accent/20 bg-accent-soft/60 p-3.5 text-[13px] leading-relaxed text-foreground">
                <ChatMessageText text={asked.answer} />
              </div>
            </div>
          )}
        </div>
      ) : (
        <Command.List className="max-h-[60vh] overflow-y-auto p-2">
          <Command.Empty className="px-3 py-6 text-center text-sm text-foreground-subtle">
            No results.
          </Command.Empty>

          {query.trim().length >= 2 && (
            <Command.Group className={GROUP_CLASS}>
              <Command.Item onSelect={() => askAI(query)} className={ITEM_CLASS}>
                <Sparkles className="size-4 shrink-0 text-accent" />
                <span className="truncate">
                  Ask: <span className="text-foreground-muted">&ldquo;{query}&rdquo;</span>
                </span>
              </Command.Item>
            </Command.Group>
          )}

          {query.trim().length < 2 && (
            <>
              <Command.Group heading="Quick actions" className={GROUP_CLASS}>
                <Command.Item
                  onSelect={() => {
                    onOpenChange(false);
                    onQuickAdd();
                  }}
                  className={ITEM_CLASS}
                >
                  <Plus className="size-4 text-foreground-subtle" /> Quick add task
                </Command.Item>
                <Command.Item
                  onSelect={() => {
                    onOpenChange(false);
                    fetch("/api/canvas/sync", { method: "POST" });
                  }}
                  className={ITEM_CLASS}
                >
                  <RefreshCw className="size-4 text-foreground-subtle" /> Sync with Canvas
                </Command.Item>
              </Command.Group>
              <Command.Group heading="Go to" className={GROUP_CLASS}>
                {PAGES.map((p) => (
                  <Command.Item key={p.href} onSelect={() => go(p.href)} className={ITEM_CLASS}>
                    <p.icon className="size-4 text-foreground-subtle" /> {p.label}
                  </Command.Item>
                ))}
              </Command.Group>
            </>
          )}

          {hasResults && results && (
            <>
              {results.assignments.length > 0 && (
                <Command.Group heading="Assignments" className={GROUP_CLASS}>
                  {results.assignments.map((a) => (
                    <Command.Item key={a.id} onSelect={() => go(`/courses/${a.courseId}`)} className={ITEM_CLASS}>
                      <span className="size-1.5 shrink-0 rounded-full" style={{ background: a.course.color }} />
                      <span className="truncate">{a.name}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {results.tasks.length > 0 && (
                <Command.Group heading="Tasks" className={GROUP_CLASS}>
                  {results.tasks.map((t) => (
                    <Command.Item key={t.id} onSelect={() => go("/today")} className={ITEM_CLASS}>
                      <ListChecks className="size-4 shrink-0 text-foreground-subtle" />
                      <span className="truncate">{t.title}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {results.notes.length > 0 && (
                <Command.Group heading="Notes" className={GROUP_CLASS}>
                  {results.notes.map((n) => (
                    <Command.Item key={n.id} onSelect={() => go("/notes")} className={ITEM_CLASS}>
                      <FileText className="size-4 text-foreground-subtle" />
                      <span className="truncate">{n.title}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {results.courses.length > 0 && (
                <Command.Group heading="Courses" className={GROUP_CLASS}>
                  {results.courses.map((c) => (
                    <Command.Item key={c.id} onSelect={() => go(`/courses/${c.id}`)} className={ITEM_CLASS}>
                      <span className="size-1.5 shrink-0 rounded-full" style={{ background: c.color }} />
                      <span className="truncate">{c.name}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {results.people.length > 0 && (
                <Command.Group heading="People" className={GROUP_CLASS}>
                  {results.people.map((p) => (
                    <Command.Item key={p.id} onSelect={() => go(`/courses/${p.courseId}?tab=people`)} className={ITEM_CLASS}>
                      <UserRound className="size-4 shrink-0 text-foreground-subtle" />
                      <span className="min-w-0 flex-1 truncate">{p.name}</span>
                      <span className="shrink-0 text-[11px] capitalize text-foreground-subtle">
                        {p.role ?? "Person"} · {p.course.name}
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
            </>
          )}
        </Command.List>
      )}
    </Command.Dialog>
  );
}
