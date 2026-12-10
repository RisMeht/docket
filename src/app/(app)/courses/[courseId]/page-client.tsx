"use client";

import { IntentLink as Link } from "@/components/ui/intent-link";

import { useLastDefined } from "@/lib/use-last-defined";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { toast } from "sonner";
import {
  FileText,
  BookOpen,
  ExternalLink,
  Lock,
  CheckCircle2,
  ChevronDown,
  Search,
  AlertTriangle,
  CalendarClock,
  Link2,
  MessageSquare,
  HelpCircle,
  ClipboardList,
  Wrench,
  PartyPopper,
  ScrollText,
  X,
  Pencil,
  UsersRound,
  ChevronRight,
  MoreHorizontal,
  ListChecks,
  Plus,
} from "@/components/icons";
import { ClassTaskRows, useClassTasks } from "@/components/course/class-tasks";
import { IconTile } from "@/components/ui/grouped-list";
import useSWR from "swr";
import { InboxView } from "@/components/inbox/inbox-view";
import { AnimatePresence } from "framer-motion";
import { RowList, Collapse } from "@/components/motion/presence";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { CourseCover, courseGlyph } from "@/components/course/course-cover";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { useLinger } from "@/lib/use-linger";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SwapPanels } from "@/components/motion/swap-panels";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { SyllabusView } from "@/components/course/syllabus-view";
import { FileBrowser } from "@/components/files/file-browser";
import { CourseGrades } from "@/components/grades/course-grades";
import { DiscussHub } from "@/components/discuss/discuss-hub";
import { CourseGroups, useMyGroups } from "@/components/groups/groups";
import { ClassTools, useClassTools } from "@/components/course/class-tools";
import { TakeAlong } from "@/components/course/take-along";
import { useClassWorkload } from "@/components/course/class-workload";
import { classBrief, groupUpcoming } from "@/lib/class-brief";
import { formatMinutes } from "@/lib/plan";
import { openUi } from "@/lib/ui-bus";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useInboxFeed, feedItemHref, feedKindLabel, markFeedItemOpened } from "@/lib/inbox-feed";
import {
  useAssignmentActions,
  useCourses,
  useCoursePeople,
  useCourseFiles,
  useCourseModules,
  useCoursePages,
  useCanvasEvents,
  useMe,
  type CanvasEventDTO,
} from "@/lib/hooks";
import { DateTime } from "luxon";
import { ClassPanel, type NextMeeting } from "@/components/course/class-panel";
import type { AssignmentDTO, CoursePageDTO, CoursePersonDTO } from "@/lib/types";

const ROLE_LABELS: Record<string, string> = {
  teacher: "Teacher",
  ta: "TA",
  designer: "Designer",
  observer: "Observer",
  student: "Student",
};

const SWATCHES = [
  "#4C7EFF", "#2E63EA", "#22D3EE", "#0EA5B7", "#34D399", "#16A34A", "#84CC16", "#CA8A04",
  "#F5A524", "#F97316", "#FB6F84", "#EF4444", "#F472B6", "#EC4899", "#D946EF", "#A78BFA",
  "#8B5CF6", "#6366F1", "#94A3B8", "#64748B",
];

const ITEM_ICON: Record<string, typeof FileText> = {
  Assignment: ClipboardList,
  Page: BookOpen,
  File: FileText,
  Discussion: MessageSquare,
  Quiz: HelpCircle,
  ExternalUrl: Link2,
  ExternalTool: Wrench,
};

function formatBytes(bytes: number | null): string {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const CLASS_TABS = ["work", "updates", "materials", "discuss", "groups", "grades"] as const;

// Old links (and the assistant) use the previous tab names.
function tabFor(requested: string | null): "work" | "updates" | "materials" | "grades" | "discuss" | "groups" {
  if (!requested) return "work";
  if (requested === "grades") return "grades";
  if (requested === "groups") return "groups";
  if (requested === "discuss") return "discuss";
  if (["inbox", "announcements", "messages", "updates"].includes(requested)) return "updates";
  if (["modules", "pages", "files", "syllabus", "materials"].includes(requested)) return "materials";
  return "work";
}

function PageDetailDialog({ courseId, page: current, onOpenChange }: { courseId: string; page: CoursePageDTO | null; onOpenChange: (v: boolean) => void }) {
  // Keep the page's content on screen while the dialog animates closed.
  const page = useLastDefined(current);
  const { data } = useSWR<{ page: CoursePageDTO }>(page ? `/api/courses/${courseId}/pages/${page.id}` : null, fetcher);
  const body = data?.page.body ?? page?.body ?? null;

  return (
    <Dialog open={!!current} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        {page && (
          <>
            <DialogHeader className="mb-0 shrink-0 border-b border-border px-6 pb-4 pt-6">
              <DialogTitle className="pr-8 text-[20px]">{page.title}</DialogTitle>
              {page.htmlUrl && (
                <a href={page.htmlUrl} target="_blank" rel="noopener noreferrer" className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-accent hover:underline">
                  Open in Canvas <ExternalLink className="size-3" />
                </a>
              )}
            </DialogHeader>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              {body ? (
                <div className="canvas-content max-w-[68ch] text-[15px] leading-[1.75] text-foreground" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(body) }} />
              ) : (
                <p className="py-10 text-center text-[13px] text-foreground-subtle">Loading…</p>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PeopleDialog({ open, onOpenChange, people }: { open: boolean; onOpenChange: (v: boolean) => void; people: CoursePersonDTO[] }) {
  const [q, setQ] = useState("");
  const shown = people.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
  const staff = shown.filter((p) => p.role && p.role !== "student");
  const students = shown.filter((p) => !p.role || p.role === "student");
  const Person = ({ p }: { p: CoursePersonDTO }) => (
    <div className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2">
      <Avatar person={p} className="size-8 text-[12px]" />
      <p className="min-w-0 flex-1 truncate text-[14px] text-foreground">{p.name}</p>
      {p.role && p.role !== "student" && (
        <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">{ROLE_LABELS[p.role] ?? p.role}</span>
      )}
    </div>
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(620px,calc(100dvh-2rem))] max-w-md flex-col">
        <DialogHeader>
          <DialogTitle>People · {people.length}</DialogTitle>
        </DialogHeader>
        <SearchField value={q} onChange={setQ} placeholder="Find someone" />
        <div className="-mx-2 mt-3 min-h-0 flex-1 overflow-y-auto px-2">
          {staff.map((p) => (
            <Person key={p.id} p={p} />
          ))}
          {staff.length > 0 && students.length > 0 && <div className="my-2 border-t border-border" />}
          {students.map((p) => (
            <Person key={p.id} p={p} />
          ))}
          {shown.length === 0 && <p className="py-10 text-center text-[13px] text-foreground-subtle">No one by that name.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Avatar({ person, className }: { person: CoursePersonDTO; className?: string }) {
  return person.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={person.avatarUrl} alt="" className={cn("shrink-0 rounded-full object-cover", className)} />
  ) : (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-overlay-hover-strong font-semibold text-foreground-muted", className)}>
      {person.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="glass-control flex h-11 items-center gap-2.5 rounded-full px-4">
      <Search className="size-4 shrink-0 text-foreground-subtle" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-[14px] text-foreground outline-none placeholder:text-foreground-subtle"
      />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Clear" className="rounded-full p-1 text-foreground-subtle hover:bg-overlay-hover hover:text-foreground">
          <X className="size-3.5" />
        </button>
      )}
    </label>
  );
}

/** A titled glass card holding a list — the one building block of this page. */
function Section({ title, count, tone, icon, action, children }: { title: string; count?: number; tone?: string; icon?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="glass relative overflow-hidden rounded-[var(--radius-lg)]">
      <div className="flex min-h-12 items-center gap-2.5 px-3.5 pb-1 pt-3">
        {icon}
        <h3 className="text-[15px] font-semibold tracking-tight" style={{ color: tone ?? "var(--foreground)" }}>
          {title}
        </h3>
        {count != null && (
          <span className="text-[13px] font-medium tabular-nums text-foreground-subtle">
            <AnimatedNumber value={count} />
          </span>
        )}
        <span className="flex-1" />
        {action}
      </div>
      {children}
    </section>
  );
}

/** "today", "tomorrow" or the weekday, in the meeting's own timezone. */
function meetingDay(start: DateTime) {
  const today = DateTime.now().setZone(start.zone);
  return start.hasSame(today, "day") ? "today" : start.hasSame(today.plus({ days: 1 }), "day") ? "tomorrow" : start.toFormat("cccc");
}

/** When a class meets next (or "in class now"), from the schedule. */
function nextMeetingFor(events: CanvasEventDTO[], courseId: string, zone: string, t: number): NextMeeting | null {
  let best: NextMeeting | null = null;
  for (const e of events) {
    if (e.course?.id !== courseId || !e.startAt || e.allDay) continue;
    const start = DateTime.fromISO(e.startAt).setZone(zone);
    const end = e.endAt ? DateTime.fromISO(e.endAt).setZone(zone) : null;
    const inClass = start.toMillis() <= t && !!end && end.toMillis() > t;
    if (inClass) return { start, end, location: e.location, title: e.title, now: true };
    if (start.toMillis() < t) continue;
    if (!best || start < best.start) best = { start, end, location: e.location, title: e.title, now: false };
  }
  return best;
}

function CourseDetailContent() {
  const params = useParams<{ courseId: string }>();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const courseId = params.courseId;
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions();
  const { courses, isLoading: coursesLoading, mutate: mutateCourses } = useCourses();
  const { people, isLoading: peopleLoading } = useCoursePeople(courseId);
  const { files } = useCourseFiles(courseId);
  const { modules } = useCourseModules(courseId);
  const { pages } = useCoursePages(courseId);
  const { items: feed, unreadCount } = useInboxFeed(courseId);
  const [tab, setTab] = useState(() => tabFor(searchParams.get("tab")));
  const myGroups = useMyGroups();
  const tools = useClassTools(courses.find((c) => c.id === courseId)?.canvasId);
  const work = useClassWorkload(courseId);
  const [peopleOpen, setPeopleOpen] = useState(searchParams.get("tab") === "people");
  const [showEarlier, setShowEarlier] = useState(searchParams.get("tab") === "completed");
  const [openPage, setOpenPage] = useState<CoursePageDTO | null>(null);
  const [syllabusOpen, setSyllabusOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [openModules, setOpenModules] = useState<Set<string> | null>(null);
  const [editCodeOpen, setEditCodeOpen] = useState(false);
  const [editedCode, setEditedCode] = useState("");
  const tz = timezone ?? "America/New_York";
  const myTasks = useClassTasks(courseId);

  const course = courses.find((c) => c.id === courseId);
  const { data: syllabusData } = useSWR<{ syllabusBody: string | null }>(course?.hasSyllabus ? `/api/courses/${courseId}` : null, fetcher, { revalidateOnFocus: false });
  const syllabus = syllabusData?.syllabusBody ?? null;

  // Three plain buckets instead of filters: what's late, what's next, and
  // everything already behind you (tucked away until you want it).
  const [now] = useState(() => Date.now());
  // Checked-off rows hold their place until the pointer leaves the list
  // (see useLinger), so the next row never slides under the cursor.
  const { listAssignments, liveAssignments, wrapAssignment, isHeld, pointerProps: lingerPointer } = useLinger(assignments);
  const completeAssignment = useMemo(() => wrapAssignment(toggleComplete), [wrapAssignment, toggleComplete]);
  const { missing, upNext, earlier } = useMemo(() => {
    const time = (a: AssignmentDTO) => (a.dueAt ? new Date(a.dueAt).getTime() : NaN);
    const mine = listAssignments.filter((a) => a.courseId === courseId);
    const missing = mine.filter((a) => a.status === "missing" || a.status === "overdue").sort((x, y) => time(y) - time(x));
    const upNext = mine
      .filter((a) => a.status !== "completed" && a.status !== "excused" && a.status !== "missing" && a.status !== "overdue" && (Number.isNaN(time(a)) || time(a) >= now - 12 * 3600 * 1000))
      .sort((x, y) => (Number.isNaN(time(x)) ? Infinity : time(x)) - (Number.isNaN(time(y)) ? Infinity : time(y)));
    const shown = new Set([...missing, ...upNext].map((a) => a.id));
    const earlier = mine.filter((a) => !shown.has(a.id)).sort((x, y) => (time(y) || 0) - (time(x) || 0));
    return { missing, upNext, earlier };
  }, [listAssignments, courseId, now]);

  const teachers = people.filter((p) => p.role === "teacher");
  const latest = feed.slice(0, 2);
  const { events } = useCanvasEvents();
  const { data: me } = useMe();
  // When this class meets next (or "in class now"), from the schedule.
  const nextMeeting = nextMeetingFor(events, courseId, timezone ?? "America/New_York", now);
  const canvasHref = me?.canvasConnection?.baseUrl ? `${me.canvasConnection.baseUrl.replace(/\/$/, "")}/courses/${courses.find((c) => c.id === courseId)?.canvasId ?? ""}` : null;

  const q = query.trim().toLowerCase();
  const match = (s: string) => !q || s.toLowerCase().includes(q);
  const shownModules = modules
    .map((m) => ({ ...m, items: match(m.name) ? m.items : m.items.filter((i) => match(i.title)) }))
    .filter((m) => match(m.name) || m.items.length > 0);
  const shownPages = pages.filter((p) => match(p.title));
  const shownFiles = files.filter((f) => match(f.displayName));
  const hasMaterials = modules.length + pages.length + files.length + tools.length > 0 || !!course?.hasSyllabus;
  // First module open by default; searching opens everything that matches.
  const isModuleOpen = (id: string, i: number) => (q ? true : openModules ? openModules.has(id) : i === 0);
  const toggleModule = (id: string, i: number) =>
    setOpenModules((cur) => {
      const next = new Set(cur ?? (modules[0] ? [modules[0].id] : []));
      if (isModuleOpen(id, i)) next.delete(id);
      else next.add(id);
      return next;
    });

  async function setColor(color: string) {
    if (!course) return;
    await fetch(`/api/courses/${course.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ color }),
    });
    mutateCourses();
  }

  async function saveCourseCode(value = editedCode.trim()) {
    if (!course) return;
    try {
      const res = await fetch(`/api/courses/${course.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ badgeLabel: value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't update the class shorthand");
      await mutateCourses();
      setEditCodeOpen(false);
      toast.success("Class shorthand updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't update the class shorthand");
    }
  }

  if (!course && !coursesLoading && !isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col p-4 md:p-6">
        <div className="glass flex flex-col items-center gap-2 rounded-[var(--radius-lg)] px-6 py-14 text-center">
          <p className="text-[15px] font-semibold text-foreground">This class isn&apos;t here anymore</p>
          <p className="max-w-sm text-[14px] text-foreground-muted">It may have ended or been removed from Canvas.</p>
          <Link href="/courses" className="glass-tint mt-3 flex h-9 items-center rounded-full px-4 text-[14px] font-semibold text-accent-foreground">
            See your classes
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading || !course) {
    return (
      // Same frame as the page (width, header height, tab row), so the class
      // arrives in place instead of pushing everything down by a header.
      <div key="class-loading" className="@container/class mx-auto flex w-full max-w-[1240px] flex-col gap-5 px-4 pb-16 pt-5 md:px-8 md:pt-7">
        <div className="h-[218px] shrink-0 animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />
        <div className="grid items-start gap-5 @min-[64rem]/class:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex min-w-0 flex-col gap-3">
            <div className="h-11 w-72 max-w-full animate-pulse rounded-full bg-overlay-hover" />
            <div className="h-72 animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />
          </div>
          <div className="hidden h-14 animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover @min-[64rem]/class:block" />
        </div>
      </div>
    );
  }

  // Counts follow the live data (held rows still sit in "Up next").
  const mineLive = assignments.filter((a) => a.courseId === courseId);
  const done = mineLive.filter((a) => a.status === "completed").length;
  const total = missing.length + upNext.length + earlier.length;
  const grade = course.currentGrade ?? (course.currentScore != null ? `${Math.round(course.currentScore * 10) / 10}%` : null);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const row = (a: AssignmentDTO, _fromList: boolean) => (
    <div key={a.id} className="linger-row" data-lingering={isHeld(`assignment:${a.id}`) || undefined}>
    <AssignmentRow
      hideCourse
      assignment={liveAssignments.get(a.id) ?? a}
      timezone={tz}
      onToggleComplete={completeAssignment}
      onToggleStar={toggleStar}
      onUpdated={(id, patch) => update(id, patch)}
    />
    </div>
  );

  const openPost = (item: (typeof feed)[number]) => {
    if (item.kind !== "comment") return setTab("updates");
    markFeedItemOpened(item);
    router.push(feedItemHref(item, pathname), { scroll: false });
  };
  const postLabel = (item: (typeof feed)[number]) => (item.kind === "comment" ? `${item.from ?? "Teacher"} commented` : feedKindLabel(item.kind));
  const upcomingGroups = groupUpcoming(upNext, tz);
  const brief = classBrief({ missing: missing.length, upcoming: upNext.map((a) => ({ id: a.id, title: a.name, dueAt: a.dueAt })), meeting: nextMeeting, zone: tz });

  const percentDone = total ? Math.round((done / total) * 100) : 0;
  const dueWeek = upNext.filter((a) => a.dueAt && new Date(a.dueAt).getTime() - now < 7 * 86_400_000).length;
  type HeroLink = { label: string; icon: typeof BookOpen; onClick?: () => void; href?: string };
  const actions: HeroLink[] = [];
  if (course.hasSyllabus) actions.push({ label: "Syllabus", icon: ScrollText, onClick: () => setSyllabusOpen(true) });
  if (people.length > 0) actions.push({ label: "People", icon: UsersRound, onClick: () => setPeopleOpen(true) });
  if (canvasHref) actions.push({ label: "Canvas", icon: ExternalLink, href: canvasHref });
  const scrollToMissing = () => {
    setTab("work");
    requestAnimationFrame(() => document.getElementById("class-missing")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <div key="class" className="@container/class mx-auto flex w-full max-w-[1240px] flex-col gap-5 px-4 pb-16 pt-5 md:px-8 md:pt-7" style={{ "--class": course.color } as CSSProperties}>
      {/* The class at a glance: who teaches it, a plain-words brief of
          what matters now, and four numbers, all in the class's color. */}
      <header className="class-hero glass relative shrink-0 overflow-hidden rounded-[var(--radius-xl)]">
        <div aria-hidden className="class-hero-art pointer-events-none absolute inset-0 -z-[1]">
          <CourseCover seed={course.id} color={course.color} className="absolute inset-0 size-full" />
        </div>

        <div className="flex items-start gap-4 px-5 pt-5 sm:gap-5 sm:px-7 sm:pt-7">
          <button
            type="button"
            onClick={() => { setEditedCode(course.badgeLabel ?? course.courseCode ?? ""); setEditCodeOpen(true); }}
            title="Edit the class badge"
            aria-label="Edit the class badge"
            className="class-badge group relative flex size-14 shrink-0 items-center justify-center rounded-[18px] text-[18px] font-semibold tracking-[-0.035em] text-white sm:size-16 sm:rounded-[20px] sm:text-[20px]"
          >
            {courseGlyph(course.badgeLabel ?? course.courseCode, course.name)}
            <span className="pointer-events-none absolute inset-0 rounded-[inherit] bg-black/0 transition-colors group-hover:bg-black/10 group-focus-visible:bg-black/10" />
            <Pencil className="pointer-events-none absolute bottom-1.5 right-1.5 size-3 opacity-0 transition-opacity group-hover:opacity-90 group-focus-visible:opacity-90" />
          </button>

          <div className="min-w-0 flex-1 pt-0.5">
            {((course.courseCode && course.courseCode !== course.name) || course.term) && (
              <p className="truncate text-[13px] font-semibold text-foreground-muted">
                {[course.courseCode !== course.name ? course.courseCode : null, course.term].filter(Boolean).join(" · ")}
              </p>
            )}
            <h1 className="mt-0.5 text-balance text-[26px] font-semibold leading-[1.1] tracking-[-0.035em] text-foreground sm:text-[32px]">{course.name}</h1>
            {/* The roster usually arrives with the page. If not, its line
                keeps its space and the names fade in. */}
            <AnimatePresence initial={false}>
              {(peopleLoading || people.length > 0) && (
                <Collapse key="roster" className="mt-2">
                  {peopleLoading ? (
                    <span aria-hidden className="block h-6" />
                  ) : (
                    <button onClick={() => setPeopleOpen(true)} className="fade-in-soft group flex h-6 max-w-full items-center gap-2 text-[14px] text-foreground-muted transition-colors hover:text-foreground">
                      <span className="flex -space-x-2">
                        {(teachers.length ? teachers : people).slice(0, 3).map((p) => (
                          <Avatar key={p.id} person={p} className="size-6 text-[11px] ring-2 ring-[var(--surface)]" />
                        ))}
                      </span>
                      <span className="truncate">
                        {teachers.length ? teachers.map((t) => t.name).join(", ") : "Class roster"}
                        <span className="text-foreground-subtle"> · {people.length} people</span>
                      </span>
                    </button>
                  )}
                </Collapse>
              )}
            </AnimatePresence>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden items-center gap-2 @min-[44rem]/class:flex @min-[64rem]/class:hidden">
              {actions.map((x) => <HeroAction key={x.label} {...x} />)}
            </div>
            <ClassLookMenu color={course.color} onColor={setColor} onLabel={() => { setEditedCode(course.badgeLabel ?? course.courseCode ?? ""); setEditCodeOpen(true); }} />
          </div>
        </div>

        {/* What this class needs from you right now, in one quiet line. */}
        <p title={brief} className="mt-3 line-clamp-2 text-pretty px-5 text-[14px] leading-snug text-foreground-muted sm:px-7">{brief}</p>

        {/* The class at a glance: four small numbers in one slim row. */}
        <div className="class-stats mx-3 mb-3 mt-3 grid grid-cols-4 rounded-[14px] sm:mx-5 sm:mb-5">
          <ClassStat
            i={0}
            label={grade ? "Grade" : "Done"}
            value={grade ?? `${percentDone}%`}
            title={grade && course.currentGrade && course.currentScore != null ? `${Math.round(course.currentScore * 10) / 10}%` : grade ? "Current grade" : `${done} of ${total} done`}
            onClick={() => setTab("grades")}
          />
          <ClassStat i={1} label="Missing" value={String(missing.length)} title={missing.length ? "Catch up" : "Nothing missing"} tone={missing.length ? "danger" : undefined} onClick={missing.length ? scrollToMissing : undefined} />
          <ClassStat i={2} label="Due this week" short="This week" value={String(dueWeek)} title={upNext.length > dueWeek ? `${upNext.length - dueWeek} more after that` : undefined} />
          <ClassStat
            i={3}
            label="Next two weeks"
            short="2 weeks"
            value={work.count ? formatMinutes(work.total) : "Free"}
            title={work.count ? `Busiest ${work.busiestName}${work.heavy ? ", heavy" : ""}` : "No planned work"}
            onClick={() => openUi("planner-workload")}
          />
        </div>

        {/* Phones and tablets: when class meets and the quick links, since
            the side column only shows on wide screens. */}
        {(nextMeeting || actions.length > 0) && (
          <div className="flex items-center gap-2 overflow-x-auto border-t border-[var(--hairline)] px-5 py-3 [scrollbar-width:none] sm:px-7 @min-[44rem]/class:hidden">
            {nextMeeting && (
              <span className={cn("flex h-9 shrink-0 items-center gap-1.5 pr-2 text-[13px] font-semibold", nextMeeting.now ? "text-success" : "text-foreground-muted")}>
                <CalendarClock className="size-4" />
                {nextMeeting.now ? `In class until ${nextMeeting.end?.toFormat("h:mm a") ?? "later"}` : `Class ${meetingDay(nextMeeting.start)}, ${nextMeeting.start.toFormat("h:mm a")}`}
              </span>
            )}
            {actions.map((x) => <HeroAction key={x.label} {...x} />)}
          </div>
        )}
      </header>

      {/* Work on the left; "This class" beside it on wide screens. The page
          scrolls normally; the side column stays in view beside the work,
          never taller than the window, so its links are always reachable. */}
      <div className="grid items-start gap-5 @min-[64rem]/class:grid-cols-[minmax(0,1fr)_300px]">
      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="min-w-0">
        {/* Five or six tabs don't fit a phone: the lane scrolls sideways. */}
        <div className="scroll-fade-x -mx-1 shrink-0 overflow-x-auto px-1 py-1 [scrollbar-width:none]">
        <TabsList className="w-max min-w-full !bg-[color-mix(in_srgb,var(--lg-base)_84%,transparent)] sm:min-w-0">
          <TabsTrigger value="work" className="flex-1 sm:flex-none sm:px-5">
            Work
          </TabsTrigger>
          <TabsTrigger value="updates" className="flex-1 sm:flex-none sm:px-5">
            Updates
            {unreadCount > 0 && <span className="ml-1.5 rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-foreground">{unreadCount}</span>}
          </TabsTrigger>
          {hasMaterials && (
            <TabsTrigger value="materials" className="flex-1 sm:flex-none sm:px-5">
              Materials
            </TabsTrigger>
          )}
          <TabsTrigger value="discuss" className="flex-1 sm:flex-none sm:px-5">
            Discuss
          </TabsTrigger>
          {(tab === "groups" || (myGroups.data ?? []).some((g) => String(g.course_id) === course.canvasId)) && (
            <TabsTrigger value="groups" className="flex-1 sm:flex-none sm:px-5">
              Groups
            </TabsTrigger>
          )}
          <TabsTrigger value="grades" className="flex-1 sm:flex-none sm:px-5">
            Grades
          </TabsTrigger>
        </TabsList>
        </div>

        {/* Every tab you've opened stays mounted, so switching cross-fades what's
            already drawn: no remount, no refetch, no loading flash. */}
        <SwapPanels
          value={tab}
          order={CLASS_TABS}
          className="mt-4"
          render={(v) =>
            v === "work" ? (
              <div className="flex flex-col gap-4" {...lingerPointer}>
                {/* The newest teacher post, one tap from here (the side column
                    shows it on wide screens). */}
                {latest.length > 0 && (
                  <button
                    onClick={() => openPost(latest[0])}
                    className="glass hover-surface flex items-center gap-3 rounded-[var(--radius-lg)] px-4 py-3 text-left @min-[64rem]/class:hidden"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center" style={{ color: course.color }}>
                      <MessageSquare className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground-subtle">
                        {postLabel(latest[0])}
                        {latest[0].unread && <span className="size-1.5 rounded-full bg-accent" />}
                      </span>
                      <span className="block truncate text-[14px] font-semibold text-foreground">{latest[0].title}</span>
                      {latest[0].preview && <span className="block truncate text-[13px] text-foreground-muted">{latest[0].preview}</span>}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
                  </button>
                )}

                <AnimatePresence initial={false}>
                  {missing.length > 0 && (
                    <Collapse key="missing" group>
                      <div id="class-missing" className="scroll-mt-4">
                        <Section title="Missing" count={missing.length} tone="var(--danger)" icon={<IconTile tile="var(--danger)" tone="soft"><AlertTriangle weight="bold" /></IconTile>}>
                          <RowList className="flex flex-col gap-0.5 p-1 pt-0">{missing.map((a) => row(a, true))}</RowList>
                        </Section>
                      </div>
                    </Collapse>
                  )}
                </AnimatePresence>

                <Section title="Coming up" count={upNext.length} icon={<IconTile tile={course.color} tone="soft"><CalendarClock weight="bold" /></IconTile>}>
                  {upNext.length === 0 ? (
                    <p className="flex items-center gap-2 px-4 pb-4 pt-1 text-[14px] text-foreground-muted">
                      <PartyPopper className="size-4 text-success" /> Nothing coming up in this class right now.
                    </p>
                  ) : (
                    <div className="flex flex-col pb-1">
                      {upcomingGroups.map((g, gi) => (
                        <div key={g.key} className={cn(gi > 0 && "mt-1 border-t border-[var(--hairline)] pt-1")}>
                          <p className="flex items-baseline gap-2 px-4 pb-0.5 pt-2 text-[12px] font-semibold text-foreground-subtle">
                            {g.label}
                            <span className="tabular-nums font-medium">{g.items.length}</span>
                          </p>
                          <RowList className="flex flex-col gap-0.5 px-1">{g.items.map((a) => row(a, true))}</RowList>
                        </div>
                      ))}
                    </div>
                  )}
                </Section>

                {/* Your own tasks for this class, kept apart from the teacher's work. */}
                <AnimatePresence initial={false}>
                  {myTasks.length > 0 && (
                    <Collapse key="my-tasks" group>
                      <Section
                        title="Your tasks"
                        count={myTasks.length}
                        icon={<IconTile tile={course.color} tone="soft"><ListChecks weight="bold" /></IconTile>}
                        action={
                          <button
                            onClick={() => openUi("new-task")}
                            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground"
                          >
                            <Plus className="size-3.5" /> Add
                          </button>
                        }
                      >
                        <ClassTaskRows tasks={myTasks} timezone={tz} />
                      </Section>
                    </Collapse>
                  )}
                </AnimatePresence>

                {earlier.length > 0 && (
                  <Section
                    title="Done and past"
                    count={earlier.length}
                    icon={<IconTile tile="var(--success)" tone="soft"><CheckCircle2 weight="bold" /></IconTile>}
                    action={
                      <button
                        onClick={() => setShowEarlier((v) => !v)}
                        aria-expanded={showEarlier}
                        className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground"
                      >
                        {showEarlier ? "Hide" : "Show"}
                        <ChevronDown className={cn("size-3.5 transition-transform duration-300", showEarlier && "rotate-180")} />
                      </button>
                    }
                  >
                    <AnimatePresence initial={false}>
                      {showEarlier && (
                        <Collapse key="earlier">
                          <RowList className="flex flex-col gap-0.5 p-1 pt-0">{earlier.map((a) => row(a, false))}</RowList>
                        </Collapse>
                      )}
                    </AnimatePresence>
                  </Section>
                )}
              </div>
            ) : v === "updates" ? (
              <InboxView courseId={courseId} />
            ) : v === "materials" ? (
              <div className="flex flex-col gap-4">
                <SearchField value={query} onChange={setQuery} placeholder="Search this class: handouts, pages, units" />

                {!q && <TakeAlong courseId={courseId} courseName={course.name} files={files} pages={pages} hasSyllabus={!!course.hasSyllabus} />}

                {course.hasSyllabus && !q && (
                  <button
                    onClick={() => setSyllabusOpen(true)}
                    className="glass group flex items-center gap-4 rounded-[var(--radius-xl)] p-4 text-left transition-[filter] hover:brightness-[1.03]"
                  >
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] text-white shadow-md" style={{ background: course.color }}>
                      <ScrollText className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-foreground">Syllabus</span>
                      <span className="block truncate text-[13px] text-foreground-muted">
                        {syllabus ? syllabus.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim().slice(0, 140) : "The class syllabus"}
                      </span>
                    </span>
                    <span className="shrink-0 text-[13px] font-semibold text-accent group-hover:underline">Read</span>
                  </button>
                )}

                {!q && <ClassTools tools={tools} color={course.color} />}

                {shownModules.length > 0 && (
                  <div className="flex flex-col gap-2.5">
                    {shownModules.map((m, i) => {
                      const open = isModuleOpen(m.id, i);
                      return (
                        <section key={m.id} className="glass relative overflow-hidden rounded-[var(--radius-xl)]">
                          <button onClick={() => toggleModule(m.id, i)} className="flex w-full items-center gap-2.5 px-4 py-3.5 text-left">
                            <ChevronDown className={cn("size-4 shrink-0 text-foreground-subtle transition-transform duration-300", !open && "-rotate-90")} />
                            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-foreground">{m.name}</span>
                            {m.state === "locked" && <Lock className="size-3.5 shrink-0 text-foreground-subtle" />}
                            {m.state === "completed" && <CheckCircle2 className="size-4 shrink-0 text-success" />}
                            <span className="shrink-0 text-[12px] tabular-nums text-foreground-subtle">{m.items.filter((it) => it.type !== "SubHeader").length}</span>
                          </button>
                          <div className={cn("grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                            <div className="min-h-0 overflow-hidden">
                              <div className="flex flex-col gap-px px-2 pb-2">
                                {m.items.length === 0 && <p className="px-3 pb-2 text-[13px] text-foreground-subtle">Nothing in this module yet.</p>}
                                {m.items.map((item, j) =>
                                  item.type === "SubHeader" ? (
                                    <p key={j} className="px-3 pb-1 pt-3 text-[12px] font-semibold text-foreground-subtle">
                                      {item.title}
                                    </p>
                                  ) : (
                                    <MaterialRow key={j} icon={ITEM_ICON[item.type] ?? FileText} title={item.title} meta={item.type.replace(/([A-Z])/g, " $1").trim()} href={item.htmlUrl} color={course.color} />
                                  )
                                )}
                              </div>
                            </div>
                          </div>
                        </section>
                      );
                    })}
                  </div>
                )}

                {shownPages.length > 0 && (
                  <Section title="Pages" count={shownPages.length}>
                    <div className="flex flex-col gap-px px-2 pb-2">
                      {shownPages.map((p) => (
                        <MaterialRow key={p.id} icon={BookOpen} title={p.title} onClick={() => setOpenPage(p)} color={course.color} />
                      ))}
                    </div>
                  </Section>
                )}

                {!q && (
                  <section aria-label="Files" className="flex flex-col gap-2.5">
                    <h3 className="glass-text w-fit rounded-full px-3 py-1 text-[12px] font-semibold text-foreground-muted">Files</h3>
                    <FileBrowser scope={{ kind: "course", canvasId: course.canvasId }} color={course.color} />
                  </section>
                )}

                {q && shownFiles.length > 0 && (
                  <Section title="Files" count={shownFiles.length}>
                    <div className="flex flex-col gap-px px-2 pb-2">
                      {shownFiles.map((f) => (
                        <MaterialRow key={f.id} icon={FileText} title={f.displayName} meta={formatBytes(f.size)} href={f.url} color={course.color} />
                      ))}
                    </div>
                  </Section>
                )}

                {q && shownModules.length + shownPages.length + shownFiles.length === 0 && (
                  <p className="py-12 text-center text-[14px] text-foreground-subtle">Nothing in this class matches &ldquo;{query.trim()}&rdquo;.</p>
                )}
              </div>
            ) : v === "discuss" ? (
              <DiscussHub courseCanvasId={course.canvasId} tz={tz} />
            ) : v === "groups" ? (
              <CourseGroups courseCanvasId={course.canvasId} tz={tz} />
            ) : (
              <CourseGrades course={course} assignments={assignments} />
            )
          }
        />
      </Tabs>
      <ClassPanel
        className="sticky top-6 hidden max-h-[calc(100dvh-7.25rem)] @min-[64rem]/class:flex"
        color={course.color}
        next={nextMeeting}
        posts={latest.map((item) => ({ id: item.id, title: item.title, label: postLabel(item), preview: item.preview ?? null, unread: !!item.unread, onOpen: () => openPost(item) }))}
        onAllUpdates={() => setTab("updates")}
        onSyllabus={course.hasSyllabus ? () => setSyllabusOpen(true) : undefined}
        onPeople={peopleLoading || people.length > 0 ? () => setPeopleOpen(true) : undefined}
        peopleCount={people.length}
        canvasHref={canvasHref}
      />
      </div>

      <PageDetailDialog courseId={courseId} page={openPage} onOpenChange={(v) => !v && setOpenPage(null)} />
      <PeopleDialog open={peopleOpen} onOpenChange={setPeopleOpen} people={people} />
      <Dialog open={syllabusOpen} onOpenChange={setSyllabusOpen}>
        <DialogContent className="flex max-h-[85vh] max-w-3xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="mb-0 shrink-0 border-b border-border px-6 pb-4 pt-6">
            <DialogTitle className="text-[20px]">Syllabus</DialogTitle>
            <p className="text-[13px] text-foreground-muted">{course.name}</p>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            {syllabus ? (
              <SyllabusView html={syllabus} courseId={courseId} color={course.color} />
            ) : (
              <p className="py-8 text-center text-[13px] text-foreground-subtle">Loading…</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={editCodeOpen} onOpenChange={setEditCodeOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Class display label</DialogTitle>
            <p className="text-[13px] text-foreground-muted">This changes only the letters inside the square class badge. The Canvas class name and every other label stay unchanged.</p>
          </DialogHeader>
          <Input autoFocus maxLength={20} value={editedCode} onChange={(e) => setEditedCode(e.target.value)} placeholder="For example, HIST" onKeyDown={(e) => e.key === "Enter" && void saveCourseCode()} />
          <div className="mt-1 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => void saveCourseCode("")}>Reset to default</Button>
            <Button onClick={() => void saveCourseCode()}>Save</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** A quick link in the class header (Syllabus, People, Canvas). */
function HeroAction({ label, icon: Icon, onClick, href }: { label: string; icon: typeof BookOpen; onClick?: () => void; href?: string }) {
  const cls = "glass-control flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground";
  const inner = (
    <>
      <Icon className="size-4" style={{ color: "var(--class)" }} />
      {label}
    </>
  );
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>{inner}</a>
  ) : (
    <button type="button" onClick={onClick} className={cls}>{inner}</button>
  );
}

/** One small number in the class header's stat row. Tappable ones go where
 * the number leads. */
function ClassStat({
  i,
  label,
  short,
  value,
  title,
  tone,
  onClick,
}: {
  i: number;
  label: string;
  /** A shorter label for narrow headers. */
  short?: string;
  value: string;
  title?: string;
  tone?: "danger";
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className={cn("t-num whitespace-nowrap text-[17px] font-semibold leading-tight tracking-[-0.02em]", tone === "danger" ? "text-danger" : "text-foreground")}>{value}</span>
      <span className="min-w-0 truncate text-[12px] font-medium text-foreground-muted">
        {short ? (
          <>
            <span className="@min-[40rem]/class:hidden">{short}</span>
            <span className="hidden @min-[40rem]/class:inline">{label}</span>
          </>
        ) : (
          label
        )}
      </span>
    </>
  );
  const cls =
    "class-stat flex min-w-0 flex-col items-start justify-center gap-0.5 px-3 py-2 text-left @min-[40rem]/class:flex-row @min-[40rem]/class:items-baseline @min-[40rem]/class:justify-start @min-[40rem]/class:gap-2 @min-[40rem]/class:px-4";
  const style = { animationDelay: `${60 + i * 45}ms` };
  return onClick ? (
    <button type="button" onClick={onClick} title={title} className={cn(cls, "rounded-[12px] transition-colors hover:bg-overlay-hover")} style={style}>{body}</button>
  ) : (
    <div title={title} className={cls} style={style}>{body}</div>
  );
}

/** The class's color and badge, tucked behind one button. */
function ClassLookMenu({ color, onColor, onLabel }: { color: string; onColor: (c: string) => void; onLabel: () => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Class color and badge" className="glass-control flex size-9 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground">
          <MoreHorizontal className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[244px]" align="end">
        <p className="mb-2.5 text-[12px] font-semibold text-foreground-muted">Class color</p>
        <div className="grid grid-cols-5 gap-2">
          {SWATCHES.map((c) => (
            <button
              key={c}
              onClick={() => onColor(c)}
              aria-label={`Use ${c}`}
              aria-pressed={color === c}
              className="size-8 rounded-full transition-transform duration-200 hover:scale-110 active:scale-95"
              style={{ background: c, outline: color === c ? "2px solid var(--foreground)" : "none", outlineOffset: 2 }}
            />
          ))}
        </div>
        <button type="button" onClick={onLabel} className="hover-surface mt-3 flex h-9 w-full items-center gap-2 rounded-[10px] px-2 text-[13px] font-semibold text-foreground">
          <Pencil className="size-4 text-foreground-subtle" /> Edit badge letters
        </button>
      </PopoverContent>
    </Popover>
  );
}

function MaterialRow({
  icon: Icon,
  title,
  meta,
  href,
  onClick,
  color,
}: {
  icon: typeof FileText;
  title: string;
  meta?: string;
  href?: string | null;
  onClick?: () => void;
  color: string;
}) {
  const inner = (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px]" style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}>
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1 truncate text-[14px] text-foreground">{title}</span>
      {meta && <span className="shrink-0 text-[12px] text-foreground-subtle">{meta}</span>}
      {href && <ExternalLink className="size-3.5 shrink-0 text-foreground-subtle opacity-0 transition-opacity group-hover:opacity-100" />}
    </>
  );
  const cls = "group flex w-full items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 text-left transition-colors hover:bg-overlay-hover";
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {inner}
      </button>
    );
  }
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {inner}
      </a>
    );
  }
  return <div className={cn(cls, "cursor-default hover:bg-transparent")}>{inner}</div>;
}

export default function CourseDetailPage() {
  return (
    <Suspense>
      <CourseDetailContent />
    </Suspense>
  );
}
