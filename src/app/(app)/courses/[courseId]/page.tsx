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
  Link2,
  MessageSquare,
  HelpCircle,
  ClipboardList,
  Wrench,
  ScrollText,
  X,
  Pencil,
  UsersRound,
  ChevronRight,
  MoreHorizontal,
  GraduationCap,
  Plus,
} from "@/components/icons";
import { ClassTaskRows, useClassTasks } from "@/components/course/class-tasks";
import useSWR from "swr";
import { InboxView } from "@/components/inbox/inbox-view";
import { AnimatePresence } from "framer-motion";
import { RowList, Collapse } from "@/components/motion/presence";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { courseGlyph } from "@/components/course/course-cover";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { useLinger } from "@/lib/use-linger";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Stat } from "@/components/ui/stat";
import { DueStyleContext } from "@/components/today/due-style";
import { friendlyCourseName } from "@/lib/course-name";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { SyllabusView } from "@/components/course/syllabus-view";
import { FileBrowser } from "@/components/files/file-browser";
import { CourseGrades } from "@/components/grades/course-grades";
import { DiscussHub } from "@/components/discuss/discuss-hub";
import { CourseGroups, useMyGroups } from "@/components/groups/groups";
import { ClassTools, useClassTools } from "@/components/course/class-tools";
import { TakeAlong } from "@/components/course/take-along";
import { useClassWorkload, WorkloadBars } from "@/components/course/class-workload";
import { groupUpcoming } from "@/lib/class-brief";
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

/** When a class meets next, from the schedule (or "in class now"). */
type NextMeeting = { start: DateTime; end: DateTime | null; location: string | null; title: string; now: boolean };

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
      <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-5 px-4 pb-16 pt-5 md:px-8 md:pt-7">
        <div className="h-44 animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />
        <div className="h-72 animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />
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

  const percentDone = total ? Math.round((done / total) * 100) : 0;
  const dueWeek = upNext.filter((a) => a.dueAt && new Date(a.dueAt).getTime() - now < 7 * 86_400_000).length;
  const scrollToMissing = () => {
    setTab("work");
    requestAnimationFrame(() => document.getElementById("class-missing")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  // A name a person would say ("Computer Vision"); the full Canvas name,
  // term and teacher sit under it in one small line.
  const shortName = friendlyCourseName(null, course.name);
  const fullName = course.name !== shortName ? course.name : course.courseCode && course.courseCode !== shortName ? course.courseCode : null;
  const termShown = course.term && !(fullName ?? "").includes(course.term) ? course.term : null;
  const fullLine = [fullName, termShown, teachers.length ? teachers.map((t) => t.name).join(", ") : null].filter(Boolean).join(" · ");
  const next = upNext.find((a) => a.dueAt) ?? upNext[0] ?? null;
  const nextWhen = next?.dueAt
    ? (() => {
        const d = DateTime.fromISO(next.dueAt).setZone(tz);
        const day = d.hasSame(DateTime.now().setZone(tz), "day") ? "today" : d.hasSame(DateTime.now().setZone(tz).plus({ days: 1 }), "day") ? "tomorrow" : d.toFormat("ccc");
        return d.hour === 23 && d.minute >= 59 ? day : `${day} ${d.toFormat(d.minute === 0 ? "h a" : "h:mm a")}`;
      })()
    : null;
  const meetingLine = nextMeeting
    ? nextMeeting.now
      ? `In class until ${nextMeeting.end?.toFormat("h:mm a") ?? "later"}`
      : ["today", "tomorrow"].includes(meetingDay(nextMeeting.start))
        ? `Class ${meetingDay(nextMeeting.start)} ${nextMeeting.start.toFormat("h:mm a")}`
        : null
    : null;
  // The newest unread word from the teacher, as one slim row atop Work.
  const unreadPost = feed.find((i) => i.unread) ?? null;

  return (
    <div className="@container/class mx-auto flex w-full max-w-[760px] flex-col px-4 pb-16 pt-5 md:px-6 md:pt-9" style={{ "--class": course.color } as CSSProperties}>
      {/* The class at a glance: its name, one quiet line of where things
          stand, and a thin bar of how much is done. */}
      <header className="glass relative overflow-hidden rounded-[var(--r-xl)] px-5 pb-5 pt-5 sm:px-7 sm:pb-6 sm:pt-6">
        <div className="flex items-start gap-3.5">
          <span aria-hidden className="class-icon mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-[14px] text-[15px] font-semibold tracking-[-0.03em] text-white">
            {courseGlyph(course.badgeLabel ?? course.courseCode, course.name)}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-balance text-[26px] font-semibold leading-[1.15] tracking-[-0.03em] text-foreground [overflow-wrap:anywhere] sm:text-[30px]">{shortName}</h1>
            {fullLine && <p className="mt-1 truncate text-[13px] text-foreground-muted" title={fullLine}>{fullLine}</p>}
          </div>
          <ClassMenu
            color={course.color}
            peopleCount={people.length}
            onPeople={peopleLoading || people.length > 0 ? () => setPeopleOpen(true) : undefined}
            onSyllabus={course.hasSyllabus ? () => setSyllabusOpen(true) : undefined}
            canvasHref={canvasHref}
            onColor={setColor}
            onLabel={() => { setEditedCode(course.badgeLabel ?? course.courseCode ?? ""); setEditCodeOpen(true); }}
            onGrades={() => setTab("grades")}
          />
        </div>

        <p className="t-num mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[15px] text-foreground-muted">
          <span className="whitespace-nowrap">{total ? `${done} of ${total} done` : "Nothing assigned yet"}</span>
          <span aria-hidden className="text-foreground-subtle">·</span>
          {missing.length > 0 ? (
            <button type="button" onClick={scrollToMissing} className="-mx-1 whitespace-nowrap rounded-md px-1 font-medium text-danger transition-colors hover:bg-danger/10">{missing.length} missing</button>
          ) : (
            <span className="whitespace-nowrap">0 missing</span>
          )}
          {next && (
            <>
              <span aria-hidden className="text-foreground-subtle">·</span>
              <span className="min-w-0 max-w-full truncate">Next: {next.name}{nextWhen ? `, ${nextWhen}` : ""}</span>
            </>
          )}
          {meetingLine && (
            <>
              <span aria-hidden className="text-foreground-subtle">·</span>
              <span className={cn("whitespace-nowrap", nextMeeting?.now && "font-medium text-success")}>{meetingLine}</span>
            </>
          )}
        </p>
        {total > 0 && (
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-overlay-hover-strong" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentDone} aria-label={`${percentDone}% done`}>
            <span className="class-meter block h-full rounded-full" style={{ width: `${Math.max(2, percentDone)}%`, background: course.color }} />
          </div>
        )}
      </header>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="mt-6 min-w-0">
        <TabsList className="max-w-full max-sm:[&_button]:px-2.5">
          <TabsTrigger value="work">Work</TabsTrigger>
          <TabsTrigger value="updates">
            Updates
            {unreadCount > 0 && <span className="t-num ml-1.5 text-[12px] font-semibold text-accent">{unreadCount}</span>}
          </TabsTrigger>
          {hasMaterials && <TabsTrigger value="materials">Materials</TabsTrigger>}
          <TabsTrigger value="discuss">Discuss</TabsTrigger>
          {(tab === "groups" || (myGroups.data ?? []).some((g) => String(g.course_id) === course.canvasId)) && <TabsTrigger value="groups">Groups</TabsTrigger>}
          <TabsTrigger value="grades">Grades</TabsTrigger>
        </TabsList>

        <TabsContent value="work" className="mt-4">
          <section className="calm-list glass relative rounded-[var(--r-xl)] p-2 sm:p-3" {...lingerPointer}>
            {/* The newest unread word from the teacher, one tap from here. */}
            {unreadPost && (
              <button type="button" onClick={() => openPost(unreadPost)} className="hover-surface mb-1 flex w-full items-center gap-3 rounded-[var(--r-md)] px-3 py-2.5 text-left">
                <span aria-hidden className="size-2 shrink-0 rounded-full bg-accent" />
                <span className="min-w-0 flex-1 truncate text-[14px]">
                  <span className="text-foreground-muted">{postLabel(unreadPost)}: </span>
                  <span className="font-medium text-foreground">{unreadPost.title}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
              </button>
            )}

            <AnimatePresence initial={false}>
              {missing.length > 0 && (
                <Collapse key="missing" group>
                  <div id="class-missing" className="scroll-mt-24 pb-2">
                    <ListHeader title="Missing" count={missing.length} tone="danger" />
                    <RowList className="flex flex-col">{missing.map((a) => row(a, true))}</RowList>
                  </div>
                </Collapse>
              )}
            </AnimatePresence>

            {upNext.length === 0 ? (
              <p className="px-4 pb-6 pt-6 text-[16px] text-foreground-muted">Nothing coming up in this class right now.</p>
            ) : (
              upcomingGroups.map((g) => (
                <div key={g.key} className="pb-2">
                  <ListHeader title={g.label} count={g.items.length} tone={g.key === "week" ? "accent" : undefined} />
                  <DueStyleContext.Provider value="full">
                    <RowList className="flex flex-col">{g.items.map((a) => row(a, true))}</RowList>
                  </DueStyleContext.Provider>
                </div>
              ))
            )}

            {/* Your own tasks for this class, kept apart from the teacher's work. */}
            <AnimatePresence initial={false}>
              {myTasks.length > 0 && (
                <Collapse key="my-tasks" group>
                  <div className="pb-2">
                    <ListHeader
                      title="Your tasks"
                      count={myTasks.length}
                      action={
                        <button type="button" onClick={() => openUi("new-task")} className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
                          <Plus className="size-3.5" /> Add
                        </button>
                      }
                    />
                    <ClassTaskRows tasks={myTasks} timezone={tz} />
                  </div>
                </Collapse>
              )}
            </AnimatePresence>

            {earlier.length > 0 && (
              <div className="border-t border-[var(--lg-separator)] pt-1">
                <button
                  type="button"
                  onClick={() => setShowEarlier((v) => !v)}
                  aria-expanded={showEarlier}
                  className="hover-surface flex w-full items-center gap-2 rounded-[var(--r-md)] px-3 py-3 text-left"
                >
                  <span className="text-[16px] font-semibold text-foreground">Done</span>
                  <span className="t-num text-[14px] text-foreground-subtle">{earlier.length}</span>
                  <ChevronDown className={cn("ml-auto size-4 text-foreground-subtle transition-transform duration-300", showEarlier && "rotate-180")} />
                </button>
                <AnimatePresence initial={false}>
                  {showEarlier && (
                    <Collapse key="earlier">
                      <RowList className="flex flex-col pb-1">{earlier.map((a) => row(a, false))}</RowList>
                    </Collapse>
                  )}
                </AnimatePresence>
              </div>
            )}
          </section>
        </TabsContent>

        <TabsContent value="updates" className="mt-4">
          <InboxView courseId={courseId} />
        </TabsContent>

        {hasMaterials && (
          <TabsContent value="materials" className="mt-4 flex flex-col gap-4">
            <SearchField value={query} onChange={setQuery} placeholder="Search this class: handouts, pages, units" />

            {!q && <TakeAlong courseId={courseId} courseName={course.name} files={files} pages={pages} hasSyllabus={!!course.hasSyllabus} />}

            {course.hasSyllabus && !q && (
              <button
                onClick={() => setSyllabusOpen(true)}
                className="glass group flex items-center gap-3.5 rounded-[var(--r-xl)] px-5 py-4 text-left transition-[filter] hover:brightness-[1.03]"
              >
                <ScrollText className="size-5 shrink-0" style={{ color: course.color }} />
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
          </TabsContent>
        )}

        <TabsContent value="discuss" className="mt-4">
          {tab === "discuss" && <DiscussHub courseCanvasId={course.canvasId} tz={tz} />}
        </TabsContent>

        <TabsContent value="groups" className="mt-4">
          {tab === "groups" && <CourseGroups courseCanvasId={course.canvasId} tz={tz} />}
        </TabsContent>

        <TabsContent value="grades" className="mt-4">
          {tab === "grades" && (
            <div className="flex flex-col gap-4">
              {/* Where the class stands: the numbers and the next two weeks of work. */}
              <section className="glass relative rounded-[var(--r-xl)] px-5 py-4 sm:px-6">
                <div className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
                  <Stat value={grade ?? `${percentDone}%`} label={grade ? "Grade" : `Done, ${done} of ${total}`} />
                  <Stat value={missing.length} label="Missing" tone={missing.length ? "danger" : undefined} />
                  <Stat value={dueWeek} label={upNext.length > dueWeek ? `Due this week, ${upNext.length - dueWeek} after` : "Due this week"} />
                  <button type="button" onClick={() => openUi("planner-workload")} className="-m-2 flex min-w-0 flex-col rounded-[var(--r-md)] p-2 text-left transition-colors hover:bg-overlay-hover">
                    <Stat value={work.count ? formatMinutes(work.total) : "Free"} label={work.count ? `Next two weeks, busiest ${work.busiestName}${work.heavy ? ", heavy" : ""}` : "Next two weeks"} />
                  </button>
                </div>
                {work.count > 0 && <WorkloadBars load={work.load} today={work.today} color={course.color} className="mt-4 h-10 w-full justify-between" />}
              </section>
              <CourseGrades course={course} assignments={assignments} />
            </div>
          )}
        </TabsContent>
      </Tabs>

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

/** A section heading in the Work list, in the same voice as Today's days. */
function ListHeader({ title, count, tone, action }: { title: string; count: number; tone?: "danger" | "accent"; action?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 px-3 pb-1.5 pt-4">
      <h3 className={cn("text-[20px] font-semibold leading-tight tracking-[-0.02em]", tone === "danger" ? "text-danger" : tone === "accent" ? "text-accent" : "text-foreground")}>{title}</h3>
      <span className="t-num text-[14px] font-medium text-foreground-subtle">
        <AnimatedNumber value={count} />
      </span>
      <span className="flex-1" />
      {action}
    </div>
  );
}

/** Everything about the class that isn't the work: people, the syllabus,
 * Canvas, the grade, and its color and badge, behind one "•••". */
function ClassMenu({
  color,
  peopleCount,
  onPeople,
  onSyllabus,
  canvasHref,
  onColor,
  onLabel,
  onGrades,
}: {
  color: string;
  peopleCount: number;
  onPeople?: () => void;
  onSyllabus?: () => void;
  canvasHref: string | null;
  onColor: (c: string) => void;
  onLabel: () => void;
  onGrades: () => void;
}) {
  const [colorOpen, setColorOpen] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label="More for this class" className="lg-hit -mr-2 -mt-0.5 grid size-9 shrink-0 place-items-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
            <MoreHorizontal className="size-[18px]" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {onPeople && (
            <DropdownMenuItem onClick={onPeople}>
              <UsersRound className="size-3.5" /> People
              {peopleCount > 0 && <span className="t-num ml-auto pl-3 text-[12px] text-foreground-subtle">{peopleCount}</span>}
            </DropdownMenuItem>
          )}
          {onSyllabus && (
            <DropdownMenuItem onClick={onSyllabus}>
              <ScrollText className="size-3.5" /> Syllabus
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={onGrades}>
            <GraduationCap className="size-3.5" /> Grades and workload
          </DropdownMenuItem>
          {canvasHref && (
            <DropdownMenuItem asChild>
              <a href={canvasHref} target="_blank" rel="noreferrer">
                <ExternalLink className="size-3.5" /> Open in Canvas
              </a>
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setColorOpen(true)}>
            <span aria-hidden className="size-3.5 rounded-full" style={{ background: color }} /> Class color
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onLabel}>
            <Pencil className="size-3.5" /> Edit badge letters
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={colorOpen} onOpenChange={setColorOpen}>
        <DialogContent className="max-w-[320px]">
          <DialogHeader>
            <DialogTitle>Class color</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-5 gap-2.5">
            {SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onColor(c)}
                aria-label={`Use ${c}`}
                aria-pressed={color === c}
                className="mx-auto size-9 rounded-full transition-transform duration-200 hover:scale-110 active:scale-95"
                style={{ background: c, outline: color === c ? "2px solid var(--foreground)" : "none", outlineOffset: 2 }}
              />
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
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
      <Icon className="size-[18px] shrink-0" style={{ color }} />
      <span className="min-w-0 flex-1 truncate text-[14px] text-foreground">{title}</span>
      {meta && <span className="shrink-0 text-[12px] text-foreground-subtle">{meta}</span>}
      {href && <ExternalLink className="size-3.5 shrink-0 text-foreground-subtle opacity-0 transition-opacity group-hover:opacity-100" />}
    </>
  );
  const cls = "group flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left transition-colors hover:bg-overlay-hover";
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
