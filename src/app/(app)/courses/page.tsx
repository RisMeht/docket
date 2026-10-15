"use client";

import Link from "next/link";
import { BookOpen } from "@/components/icons";
import { useCourses, useAssignments } from "@/lib/hooks";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { StaggerGroup, StaggerItem } from "@/components/motion/stagger";
import type { AssignmentDTO, CourseDTO } from "@/lib/types";

export default function CoursesPage() {
  const { courses, isLoading } = useCourses();
  const { assignments } = useAssignments();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-[var(--radius-lg)] bg-surface" />
        ))}
      </div>
    );
  }

  if (courses.length === 0) {
    return (
      <div className="glass mx-4 my-10 flex flex-col items-center justify-center gap-3 rounded-[var(--radius-xl)] px-6 py-14 text-center md:mx-auto md:max-w-md">
        <BookOpen className="size-8 text-foreground-subtle" />
        <p className="text-[15px] font-medium text-foreground">No courses yet</p>
        <p className="max-w-sm text-sm text-foreground-subtle">
          Connect your Canvas account in Settings to pull in your current courses and assignments.
        </p>
      </div>
    );
  }

  const active = courses.filter((c) => c.isActive && !c.archived);
  const inactive = courses.filter((c) => !c.isActive || c.archived);

  return (
    <div className="flex flex-col gap-8 p-4 md:p-6">
      <section>
        <h2 className="glass-text mb-3 w-fit rounded-full px-3 py-1 text-[13px] font-semibold text-foreground-muted">Active</h2>
        <CourseGrid list={active} assignments={assignments} />
      </section>
      {inactive.length > 0 && (
        <section>
          <h2 className="mb-3 text-[13px] font-semibold text-foreground-muted">Past</h2>
          <CourseGrid list={inactive} assignments={assignments} />
        </section>
      )}
    </div>
  );
}

function CourseGrid({ list, assignments }: { list: CourseDTO[]; assignments: AssignmentDTO[] }) {
  return (
    <StaggerGroup className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
      {list.map((c) => {
        const courseAssignments = assignments.filter((a) => a.courseId === c.id);
        const completed = courseAssignments.filter((a) => a.status === "completed").length;
        const total = courseAssignments.length;
        const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
        return (
          <StaggerItem key={c.id}>
            <Link prefetch href={`/courses/${c.id}`}>
              <div className="glass relative group flex h-full flex-col gap-2.5 rounded-[var(--radius-lg)] p-4 sm:gap-4 sm:p-5 transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)]"
              >
                <div className="hidden items-start justify-between sm:flex">
                  <span
                    className="flex size-9 items-center justify-center rounded-[var(--radius-md)]"
                    style={{ background: `${c.color}22` }}
                  >
                    <span className="size-2.5 rounded-full" style={{ background: c.color }} />
                  </span>
                  {!c.isActive && <Badge variant="neutral">Past</Badge>}
                </div>
                <div>
                  <p className="line-clamp-2 flex items-center gap-2 text-[15px] font-semibold text-foreground sm:text-[14px]">
                    <span className="size-2.5 shrink-0 rounded-full sm:hidden" style={{ background: c.color }} />
                    {c.name}
                  </p>
                  {c.term && <p className="mt-0.5 text-[12px] text-foreground-subtle">{c.term}</p>}
                </div>
                <div className="mt-auto">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-foreground-subtle">
                    <span>{total} assignments</span>
                    <span>{pct}%</span>
                  </div>
                  <Progress value={pct} />
                </div>
              </div>
            </Link>
          </StaggerItem>
        );
      })}
    </StaggerGroup>
  );
}
