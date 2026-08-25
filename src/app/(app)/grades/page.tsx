"use client";

import { motion } from "framer-motion";
import { GraduationCap } from "lucide-react";
import { useCourses, useAssignments } from "@/lib/hooks";
import { StaggerGroup, StaggerItem } from "@/components/motion/stagger";
import { cn } from "@/lib/utils";

function letterFromScore(score: number | null): string | null {
  if (score == null) return null;
  if (score >= 93) return "A";
  if (score >= 90) return "A-";
  if (score >= 87) return "B+";
  if (score >= 83) return "B";
  if (score >= 80) return "B-";
  if (score >= 77) return "C+";
  if (score >= 73) return "C";
  if (score >= 70) return "C-";
  if (score >= 67) return "D+";
  if (score >= 60) return "D";
  return "F";
}

function gradeColor(score: number | null): string {
  if (score == null) return "var(--foreground-subtle)";
  if (score >= 90) return "var(--success)";
  if (score >= 80) return "var(--accent)";
  if (score >= 70) return "var(--warning)";
  return "var(--danger)";
}

export default function GradesPage() {
  const { courses, isLoading } = useCourses();
  const { assignments } = useAssignments();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 p-4 md:p-6 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-40 animate-pulse rounded-[var(--radius-lg)] bg-surface" />
        ))}
      </div>
    );
  }

  const active = courses.filter((c) => c.isActive && !c.archived);

  if (active.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 px-6 py-24 text-center">
        <GraduationCap className="size-8 text-foreground-subtle" />
        <p className="text-[15px] font-medium text-foreground">No grades yet</p>
        <p className="max-w-sm text-sm text-foreground-subtle">
          Connect your Canvas account in Settings and sync to pull in your current grades.
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <StaggerGroup className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {active.map((c) => {
          const courseAssignments = assignments
            .filter((a) => a.courseId === c.id && a.score != null)
            .sort((a, b) => (a.dueAt && b.dueAt ? new Date(b.dueAt).getTime() - new Date(a.dueAt).getTime() : 0));
          const score = c.currentScore;
          const grade = c.currentGrade ?? letterFromScore(score);
          const color = gradeColor(score);

          return (
            <StaggerItem key={c.id}>
              <motion.div
                whileHover={{ y: -2 }}
                transition={{ type: "spring", stiffness: 260, damping: 26 }}
                className="flex h-full flex-col gap-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: c.color }} />
                      <p className="truncate text-[14px] font-semibold text-foreground">{c.courseCode ?? c.name}</p>
                    </div>
                    {c.term && <p className="mt-0.5 text-[11px] text-foreground-subtle">{c.term}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col items-end">
                    <span className="text-[22px] font-bold tabular-nums" style={{ color }}>
                      {grade ?? "—"}
                    </span>
                    {score != null && (
                      <span className="text-[11px] text-foreground-subtle">{score.toFixed(1)}%</span>
                    )}
                  </div>
                </div>

                {courseAssignments.length > 0 ? (
                  <div className="flex flex-col gap-0.5 border-t border-border pt-3">
                    {courseAssignments.slice(0, 6).map((a) => (
                      <div key={a.id} className="flex items-center justify-between gap-3 py-1">
                        <p className="truncate text-[12.5px] text-foreground-muted">{a.name}</p>
                        <span
                          className={cn(
                            "shrink-0 text-[12px] font-medium tabular-nums",
                            a.excused ? "text-foreground-subtle" : "text-foreground"
                          )}
                        >
                          {a.excused
                            ? "Excused"
                            : a.pointsPossible != null
                              ? `${a.score}/${a.pointsPossible}`
                              : a.grade ?? a.score}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="border-t border-border pt-3 text-[12px] text-foreground-subtle">
                    No graded assignments yet.
                  </p>
                )}
              </motion.div>
            </StaggerItem>
          );
        })}
      </StaggerGroup>
    </div>
  );
}
