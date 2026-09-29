"use client";

import { useLastDefined } from "@/lib/use-last-defined";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { FileText, Download, BookOpen, ExternalLink, Lock, CheckCircle2 } from "lucide-react";
import { InboxView } from "@/components/inbox/inbox-view";
import { RowList, FadeSwap } from "@/components/motion/presence";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import useSWR from "swr";
import {
  useAssignmentActions,
  useCourses,
  useCoursePeople,
  useCourseFiles,
  useCourseModules,
  useDiscussions,
  useInbox,
  useCoursePages,
} from "@/lib/hooks";
import type { CoursePageDTO } from "@/lib/types";

const ROLE_LABELS: Record<string, string> = {
  teacher: "Teacher",
  ta: "TA",
  designer: "Designer",
  observer: "Observer",
  student: "Student",
};

function formatBytes(bytes: number | null): string {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const SWATCHES = [
  "#4C7EFF", "#2E63EA", "#22D3EE", "#0EA5B7", "#34D399", "#16A34A", "#84CC16", "#CA8A04",
  "#F5A524", "#F97316", "#FB6F84", "#EF4444", "#F472B6", "#EC4899", "#D946EF", "#A78BFA",
  "#8B5CF6", "#6366F1", "#94A3B8", "#64748B",
];

function PageDetailDialog({ courseId, page: current, onOpenChange }: { courseId: string; page: CoursePageDTO | null; onOpenChange: (v: boolean) => void }) {
  // Keep the page's content on screen while the dialog animates closed.
  const page = useLastDefined(current);
  const { data } = useSWR<{ page: CoursePageDTO }>(
    page ? `/api/courses/${courseId}/pages/${page.id}` : null,
    fetcher
  );
  const body = data?.page.body ?? page?.body ?? null;

  return (
    <Dialog open={!!current} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        {page && (
          <>
            <DialogHeader>
              <DialogTitle className="pr-6">{page.title}</DialogTitle>
            </DialogHeader>
            {page.htmlUrl && (
              <div className="border-b border-border pb-4">
                <a
                  href={page.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-accent hover:text-accent-hover"
                >
                  Open in Canvas <ExternalLink className="size-3" />
                </a>
              </div>
            )}
            {body ? (
              <div
                className="canvas-content max-h-96 overflow-y-auto rounded-[var(--radius-md)] border border-border bg-surface-2 p-4 text-[13px] leading-relaxed text-foreground-muted"
                dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(body) }}
              />
            ) : (
              <p className="py-8 text-center text-[13px] text-foreground-subtle">Loading…</p>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

const VALID_TABS = new Set(["all", "upcoming", "missing", "completed", "inbox", "modules", "pages", "syllabus", "people", "files"]);

function CourseDetailContent() {
  const params = useParams<{ courseId: string }>();
  const searchParams = useSearchParams();
  const courseId = params.courseId;
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions();
  const { courses, mutate: mutateCourses } = useCourses();
  const { people } = useCoursePeople(courseId);
  const { files } = useCourseFiles(courseId);
  const { modules } = useCourseModules(courseId);
  const { pages } = useCoursePages(courseId);
  const { topics } = useDiscussions();
  const { threads } = useInbox(courseId);
  const courseTopics = useMemo(() => topics.filter((t) => t.courseId === courseId), [topics, courseId]);
  const initialTab = searchParams.get("tab");
  const FILTERS = ["all", "upcoming", "missing", "completed"];
  // Older links (and the assistant) may still say announcements/messages.
  const requested = initialTab === "announcements" || initialTab === "messages" ? "inbox" : initialTab;
  const [tab, setTab] = useState(requested && VALID_TABS.has(requested) && !FILTERS.includes(requested) ? requested : "all");
  const [filter, setFilter] = useState(initialTab && FILTERS.includes(initialTab) ? initialTab : "all");
  const [openPage, setOpenPage] = useState<CoursePageDTO | null>(null);

  const course = courses.find((c) => c.id === courseId);
  const courseAssignments = useMemo(
    () => assignments.filter((a) => a.courseId === courseId).sort((a, b) => (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999")),
    [assignments, courseId]
  );

  const filtered = useMemo(() => {
    const now = Date.now();
    const t = (a: (typeof courseAssignments)[number]) => (a.dueAt ? new Date(a.dueAt).getTime() : NaN);
    const newestFirst = (x: typeof courseAssignments[number], y: typeof courseAssignments[number]) => (t(y) || 0) - (t(x) || 0);
    const soonestFirst = (x: typeof courseAssignments[number], y: typeof courseAssignments[number]) =>
      (Number.isNaN(t(x)) ? Infinity : t(x)) - (Number.isNaN(t(y)) ? Infinity : t(y));
    switch (filter) {
      case "upcoming":
        return courseAssignments.filter((a) => a.status === "upcoming" || a.status === "due_today").sort(soonestFirst);
      case "missing":
        return courseAssignments.filter((a) => a.status === "missing" || a.status === "overdue").sort(newestFirst);
      case "completed":
        return courseAssignments.filter((a) => a.status === "completed").sort(newestFirst);
      default: {
        // What's coming up (soonest first), then everything past, newest first.
        const ahead = courseAssignments.filter((a) => !Number.isNaN(t(a)) && t(a) >= now).sort(soonestFirst);
        const undated = courseAssignments.filter((a) => Number.isNaN(t(a)));
        const past = courseAssignments.filter((a) => !Number.isNaN(t(a)) && t(a) < now).sort(newestFirst);
        return [...ahead, ...undated, ...past];
      }
    }
  }, [courseAssignments, filter]);

  async function setColor(color: string) {
    if (!course) return;
    await fetch(`/api/courses/${course.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ color }),
    });
    mutateCourses();
  }

  if (isLoading || !course) {
    return (
      <div className="p-6">
        <div className="h-24 animate-pulse rounded-[var(--radius-lg)] bg-surface" />
      </div>
    );
  }

  const completed = courseAssignments.filter((a) => a.status === "completed").length;
  const total = courseAssignments.length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div className="glass relative flex flex-col gap-4 rounded-[var(--radius-lg)] p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[20px] font-semibold tracking-tight">{course.name}</h2>
            <p className="mt-1 text-sm text-foreground-subtle">
              {course.courseCode} {course.term && `· ${course.term}`}
            </p>
          </div>
          <Popover>
            <PopoverTrigger asChild>
              <button className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-border-strong" style={{ background: course.color }} aria-label="Change course color" />
            </PopoverTrigger>
            <PopoverContent className="w-auto">
              <p className="mb-2 text-[12px] text-foreground-muted">Course color</p>
              <div className="grid grid-cols-4 gap-2">
                {SWATCHES.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className="size-7 rounded-full transition-transform hover:scale-110"
                    style={{ background: c, outline: course.color === c ? "2px solid white" : "none", outlineOffset: 2 }}
                  />
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[12px] text-foreground-subtle">
            <span>{completed} of {total} completed</span>
            <span>{pct}%</span>
          </div>
          <Progress value={pct} />
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="all">Assignments</TabsTrigger>
          {(courseTopics.length > 0 || threads.length > 0) && <TabsTrigger value="inbox">Inbox</TabsTrigger>}
          <TabsTrigger value="modules">Modules {modules.length > 0 && `(${modules.length})`}</TabsTrigger>
          <TabsTrigger value="pages">Pages {pages.length > 0 && `(${pages.length})`}</TabsTrigger>
          {course.syllabusBody && <TabsTrigger value="syllabus">Syllabus</TabsTrigger>}
          <TabsTrigger value="people">People {people.length > 0 && `(${people.length})`}</TabsTrigger>
          <TabsTrigger value="files">Files {files.length > 0 && `(${files.length})`}</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-4">
            <div className="mb-3 flex flex-wrap gap-1.5">
              {([
                ["all", "All"],
                ["upcoming", "To do"],
                ["missing", "Missing"],
                ["completed", "Done"],
              ] as const).map(([v, label]) => (
                <button
                  key={v}
                  onClick={() => setFilter(v)}
                  className={cn(
                    "rounded-full px-3 py-1 text-[12.5px] font-medium transition-colors",
                    filter === v ? "bg-foreground text-background" : "glass-control text-foreground-muted hover:text-foreground"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <FadeSwap id={filtered.length === 0 ? `empty-${filter}` : `list-${filter}`}>
            {filtered.length === 0 ? (
              <p className="py-12 text-center text-sm text-foreground-subtle">Nothing here.</p>
            ) : (
              <RowList className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
                {filtered.map((a) => (
                  <AssignmentRow
                    key={a.id}
                    assignment={a}
                    timezone={timezone ?? "America/New_York"}
                    onToggleComplete={toggleComplete}
                    onToggleStar={toggleStar}
                    onUpdated={(id, patch) => update(id, patch)}
                  />
                ))}
              </RowList>
            )}
            </FadeSwap>
        </TabsContent>

        <TabsContent value="people" className="mt-4">
          {people.length === 0 ? (
            <p className="py-12 text-center text-sm text-foreground-subtle">No roster synced yet.</p>
          ) : (
            <div className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
              {people.map((p) => (
                <div key={p.id} className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 hover:bg-overlay-hover">
                  {p.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.avatarUrl} alt="" className="size-8 shrink-0 rounded-full object-cover" />
                  ) : (
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[12px] font-medium text-foreground-muted">
                      {p.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <p className="min-w-0 flex-1 truncate text-[13px] text-foreground">{p.name}</p>
                  {p.role && (
                    <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-foreground-muted">
                      {ROLE_LABELS[p.role] ?? p.role}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="files" className="mt-4">
          {files.length === 0 ? (
            <p className="py-12 text-center text-sm text-foreground-subtle">No files synced yet.</p>
          ) : (
            <div className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
              {files.map((f) => (
                <a
                  key={f.id}
                  href={f.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 hover:bg-overlay-hover"
                >
                  <FileText className="size-4 shrink-0 text-foreground-subtle" />
                  <p className="min-w-0 flex-1 truncate text-[13px] text-foreground">{f.displayName}</p>
                  <span className="shrink-0 text-[11px] text-foreground-subtle">{formatBytes(f.size)}</span>
                  <Download className="size-3.5 shrink-0 text-foreground-subtle" />
                </a>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="modules" className="mt-4">
          {modules.length === 0 ? (
            <p className="py-12 text-center text-sm text-foreground-subtle">No modules synced yet.</p>
          ) : (
            <div className="flex flex-col gap-4">
              {modules.map((m) => (
                <div key={m.id} className="glass relative rounded-[var(--radius-lg)] p-4">
                  <div className="mb-2 flex items-center gap-2">
                    <p className="text-[14px] font-semibold text-foreground">{m.name}</p>
                    {m.state === "locked" && <Lock className="size-3.5 text-foreground-subtle" />}
                    {m.state === "completed" && <CheckCircle2 className="size-3.5 text-success" />}
                  </div>
                  {m.items.length === 0 ? (
                    <p className="text-[12.5px] text-foreground-subtle">No items.</p>
                  ) : (
                    <div className="flex flex-col gap-0.5">
                      {m.items.map((item, i) => (
                        <a
                          key={i}
                          href={item.htmlUrl ?? undefined}
                          target={item.htmlUrl ? "_blank" : undefined}
                          rel="noopener noreferrer"
                          className={cn(
                            "flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-[13px] text-foreground-muted",
                            item.htmlUrl && "hover:bg-overlay-hover hover:text-foreground"
                          )}
                        >
                          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-foreground-subtle">
                            {item.type.replace(/([A-Z])/g, " $1").trim()}
                          </span>
                          <span className="truncate">{item.title}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="pages" className="mt-4">
          {pages.length === 0 ? (
            <p className="py-12 text-center text-sm text-foreground-subtle">No pages synced yet.</p>
          ) : (
            <div className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
              {pages.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setOpenPage(p)}
                  className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 text-left hover:bg-overlay-hover"
                >
                  <BookOpen className="size-4 shrink-0 text-foreground-subtle" />
                  <p className="min-w-0 flex-1 truncate text-[13px] text-foreground">{p.title}</p>
                </button>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="inbox" className="mt-4">
          <InboxView courseId={courseId} />
        </TabsContent>

        {course.syllabusBody && (
          <TabsContent value="syllabus" className="mt-4">
            <div className="glass relative rounded-[var(--radius-lg)] p-2">
              <div
                className="canvas-content rounded-[var(--radius-md)] border border-border bg-surface-2 p-4 text-[13px] leading-relaxed text-foreground-muted"
                dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(course.syllabusBody) }}
              />
            </div>
          </TabsContent>
        )}
      </Tabs>

      <PageDetailDialog courseId={courseId} page={openPage} onOpenChange={(v) => !v && setOpenPage(null)} />
    </div>
  );
}

export default function CourseDetailPage() {
  return (
    <Suspense>
      <CourseDetailContent />
    </Suspense>
  );
}
