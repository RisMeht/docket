"use client";

import { IntentLink as Link } from "@/components/ui/intent-link";
import { IntentLink } from "@/components/ui/intent-link";
import { BookOpen } from "@/components/icons";
import { useCourses, useAssignments } from "@/lib/hooks";
import { StaggerGroup, StaggerItem } from "@/components/motion/stagger";
import { CourseCover } from "@/components/course/course-cover";
import { Page } from "@/components/layout/page";
import { PageHeading } from "@/components/page-heading";
import { ClassInvites } from "@/components/course/class-invites";
import { ClassesSwitch } from "@/components/course/classes-switch";
import type { AssignmentDTO, CourseDTO } from "@/lib/types";

export default function CoursesPage() {
  const { courses, loaded, error: coursesError } = useCourses();
  // Same on server and first client render (see useCourses), so no hydration mismatch.
  const isLoading = !loaded && !coursesError;
  const { assignments } = useAssignments();
  const active = courses.filter((c) => c.isActive && !c.archived);
  const inactive = courses.filter((c) => !c.isActive || c.archived);

  return (
    <Page width="wide">
      <PageHeading title="Classes" subtitle={isLoading ? " " : active.length ? `${active.length} this term` : "From Canvas"} actions={<ClassesSwitch />} />
      <ClassInvites />
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-52 animate-pulse rounded-[var(--radius-lg)] bg-overlay-hover" />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="glass flex flex-col items-center gap-2 rounded-[var(--radius-lg)] px-6 py-14 text-center">
          <BookOpen className="size-7 text-foreground-subtle" />
          <p className="text-[15px] font-semibold text-foreground">No classes yet</p>
          <p className="max-w-sm text-[14px] text-foreground-muted">Connect Canvas in Settings and your classes show up here.</p>
          <Link href="/settings?tab=connections" className="glass-tint mt-3 flex h-9 items-center rounded-full px-4 text-[14px] font-semibold text-accent-foreground">
            Connect Canvas
          </Link>
        </div>
      ) : (
        <>
          <CourseGrid list={active} assignments={assignments} />
          {inactive.length > 0 && (
            <section className="mt-4">
              <h2 className="glass-lite mb-3 w-fit rounded-full px-3 py-1 text-[13px] font-semibold text-foreground-muted">Past classes</h2>
              <CourseGrid list={inactive} assignments={assignments} past />
            </section>
          )}
        </>
      )}
    </Page>
  );
}

function CourseGrid({ list, assignments, past = false }: { list: CourseDTO[]; assignments: AssignmentDTO[]; past?: boolean }) {
  return (
    <StaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((c) => {
        const mine = assignments.filter((a) => a.courseId === c.id && !a.hidden);
        const todo = mine.filter((a) => a.status === "upcoming" || a.status === "due_today").length;
        const missing = mine.filter((a) => a.status === "missing" || a.status === "overdue").length;
        const done = mine.filter((a) => a.status === "completed").length;
        const pct = mine.length ? Math.round((done / mine.length) * 100) : 0;
        // The grade is what students come here for, so it leads when Canvas has one.
        const grade = c.currentGrade ?? (c.currentScore != null ? `${Math.round(c.currentScore * 10) / 10}%` : null);
        return (
          <StaggerItem key={c.id}>
            <IntentLink href={`/courses/${c.id}`} className="glass group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] transition-shadow duration-200 hover:shadow-[var(--shadow-md)]">
              <div className="relative h-14 overflow-hidden sm:h-24">
                <CourseCover seed={c.id} color={c.color} className={past ? "absolute inset-0 grayscale-[0.6]" : "absolute inset-0"} />
                {/* The code only when it says something the title doesn't. */}
                {c.courseCode && c.courseCode !== c.name && <span className="absolute bottom-2.5 left-3.5 rounded-full bg-white/90 px-2.5 py-0.5 text-[12px] font-semibold text-neutral-900">{c.courseCode}</span>}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-foreground">{c.name}</p>
                {c.term && <p className="mt-0.5 text-[13px] text-foreground-muted">{c.term}</p>}
                <div className="mt-auto pt-4">
                  <p className="flex items-center gap-1.5 text-[13px] text-foreground-muted">
                    <span>
                      <span className="font-semibold tabular-nums text-foreground">{todo}</span> to do
                    </span>
                    {missing > 0 && (
                      <>
                        <span aria-hidden className="text-foreground-subtle">·</span>
                        <span className="font-semibold text-danger">
                          <span className="tabular-nums">{missing}</span> missing
                        </span>
                      </>
                    )}
                    {grade ? (
                      <span className="ml-auto text-[14px] font-semibold tabular-nums text-foreground">{grade}</span>
                    ) : (
                      <span className="ml-auto tabular-nums text-foreground-subtle">{pct}% done</span>
                    )}
                  </p>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-overlay-hover-strong">
                    <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: c.color }} />
                  </div>
                </div>
              </div>
            </IntentLink>
          </StaggerItem>
        );
      })}
    </StaggerGroup>
  );
}
