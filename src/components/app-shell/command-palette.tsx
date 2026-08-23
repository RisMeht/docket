"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
} from "lucide-react";
import { fetcher } from "@/lib/types";
import type { AssignmentDTO, TaskDTO, NoteDTO, CourseDTO } from "@/lib/types";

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
}

const GROUP_CLASS =
  "px-1 pb-1 pt-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-foreground-subtle";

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
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  useEffect(() => {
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

  const hasResults = useMemo(
    () =>
      results &&
      (results.assignments.length || results.tasks.length || results.notes.length || results.courses.length),
    [results]
  );

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Command palette"
      shouldFilter={false}
      overlayClassName="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-fade-in"
      contentClassName="fixed left-1/2 top-[18%] z-50 w-full max-w-xl -translate-x-1/2 overflow-hidden rounded-[var(--radius-xl)] border border-border-strong bg-surface-2 shadow-[var(--shadow-lg)] data-[state=open]:animate-scale-in outline-none"
    >
      <div className="flex items-center gap-2 border-b border-border px-4">
        <Command.Input
          value={query}
          onValueChange={setQuery}
          placeholder="Search assignments, tasks, notes, courses…"
          className="h-12 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-subtle"
        />
        <kbd className="rounded border border-border-strong px-1.5 py-0.5 text-[10px] text-foreground-subtle">
          Esc
        </kbd>
      </div>
      <Command.List className="max-h-[60vh] overflow-y-auto p-2">
        <Command.Empty className="px-3 py-6 text-center text-sm text-foreground-subtle">
          No results.
        </Command.Empty>

        {query.trim().length < 2 && (
          <>
            <Command.Group heading="Quick actions" className={GROUP_CLASS}>
              <Command.Item
                onSelect={() => {
                  onOpenChange(false);
                  onQuickAdd();
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-overlay-hover-strong"
              >
                <Plus className="size-4 text-foreground-subtle" /> Quick add task
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  onOpenChange(false);
                  fetch("/api/canvas/sync", { method: "POST" });
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-overlay-hover-strong"
              >
                <RefreshCw className="size-4 text-foreground-subtle" /> Sync with Canvas
              </Command.Item>
            </Command.Group>
            <Command.Group heading="Go to" className={GROUP_CLASS}>
              {PAGES.map((p) => (
                <Command.Item
                  key={p.href}
                  onSelect={() => go(p.href)}
                  className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-overlay-hover-strong"
                >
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
                  <Command.Item
                    key={a.id}
                    onSelect={() => go(`/courses/${a.courseId}`)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-overlay-hover-strong"
                  >
                    <span className="size-1.5 shrink-0 rounded-full" style={{ background: a.course.color }} />
                    <span className="truncate">{a.name}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            {results.notes.length > 0 && (
              <Command.Group heading="Notes" className={GROUP_CLASS}>
                {results.notes.map((n) => (
                  <Command.Item
                    key={n.id}
                    onSelect={() => go("/notes")}
                    className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-overlay-hover-strong"
                  >
                    <FileText className="size-4 text-foreground-subtle" />
                    <span className="truncate">{n.title}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            {results.courses.length > 0 && (
              <Command.Group heading="Courses" className={GROUP_CLASS}>
                {results.courses.map((c) => (
                  <Command.Item
                    key={c.id}
                    onSelect={() => go(`/courses/${c.id}`)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-overlay-hover-strong"
                  >
                    <span className="size-1.5 shrink-0 rounded-full" style={{ background: c.color }} />
                    <span className="truncate">{c.name}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </>
        )}
      </Command.List>
    </Command.Dialog>
  );
}
