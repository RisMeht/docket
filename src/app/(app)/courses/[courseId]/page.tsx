"use client";

import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { useAssignmentActions, useCourses } from "@/lib/hooks";

const SWATCHES = [
  "#4C7EFF", "#34D399", "#F5A524", "#FB6F84", "#A78BFA", "#22D3EE", "#F472B6", "#84CC16",
];

export default function CourseDetailPage() {
  const params = useParams<{ courseId: string }>();
  const courseId = params.courseId;
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions();
  const { courses, mutate: mutateCourses } = useCourses();
  const [tab, setTab] = useState("all");

  const course = courses.find((c) => c.id === courseId);
  const courseAssignments = useMemo(
    () => assignments.filter((a) => a.courseId === courseId).sort((a, b) => (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999")),
    [assignments, courseId]
  );

  const filtered = useMemo(() => {
    switch (tab) {
      case "upcoming":
        return courseAssignments.filter((a) => a.status === "upcoming" || a.status === "due_today");
      case "missing":
        return courseAssignments.filter((a) => a.status === "missing" || a.status === "overdue");
      case "completed":
        return courseAssignments.filter((a) => a.status === "completed");
      default:
        return courseAssignments;
    }
  }, [courseAssignments, tab]);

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
      <div className="flex flex-col gap-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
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
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="missing">Missing</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
        </TabsList>
        <TabsContent value={tab} className="mt-4">
          {filtered.length === 0 ? (
            <p className="py-12 text-center text-sm text-foreground-subtle">Nothing here.</p>
          ) : (
            <div className="flex flex-col gap-0.5">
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
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
