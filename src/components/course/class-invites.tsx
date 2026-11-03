"use client";

import { useState } from "react";
import { toast } from "sonner";
import { mutate as globalMutate } from "swr";
import { BookOpen, Loader2 } from "@/components/icons";
import { canvasWrite, useCanvas } from "@/lib/use-canvas";

/*
 * Classes a teacher invited the student to. Canvas shows these on its
 * dashboard with Accept and Decline; until accepted, the class has no
 * assignments to sync.
 */
type Enrollment = { id: number; course_id: number; enrollment_state: string; type?: string };
type Course = { id: number; name: string; course_code?: string };

export function ClassInvites() {
  const invites = useCanvas<Enrollment[]>("/users/self/enrollments", { "state[]": ["invited", "creation_pending"], per_page: "50" });
  const courses = useCanvas<Course[]>(invites.data?.length ? "/users/self/courses" : null, { enrollment_state: "invited_or_pending", per_page: "50" });
  const [busy, setBusy] = useState<number | null>(null);
  const [answered, setAnswered] = useState<Set<number>>(new Set());
  const list = (invites.data ?? []).filter((e) => e.enrollment_state === "invited" && !answered.has(e.id));
  if (!list.length) return null;

  async function answer(e: Enrollment, accept: boolean) {
    setBusy(e.id);
    try {
      await canvasWrite("POST", `/courses/${e.course_id}/enrollments/${e.id}/${accept ? "accept" : "reject"}`);
      setAnswered((s) => new Set(s).add(e.id));
      if (accept) {
        toast.success("You're in. Bringing in the class now.");
        await fetch("/api/canvas/sync?force=1", { method: "POST" }).catch(() => null);
        await Promise.all([globalMutate("/api/courses"), globalMutate("/api/assignments")]);
      } else {
        toast.success("Invitation declined");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't answer that invitation");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-label="Class invitations" className="mb-5 flex flex-col gap-2.5">
      {list.map((e) => {
        const course = courses.data?.find((c) => c.id === e.course_id);
        return (
          <div key={e.id} className="glass flex flex-wrap items-center gap-3 rounded-[var(--radius-xl)] p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[13px] text-accent">
              <BookOpen className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-foreground">{course?.name ?? "A new class"}</span>
              <span className="block text-[13px] text-foreground-muted">You&apos;ve been invited to join{e.type && e.type !== "StudentEnrollment" ? ` as ${e.type.replace(/Enrollment$/, "").toLowerCase()}` : ""}.</span>
            </span>
            <span className="flex gap-2">
              <button disabled={busy === e.id} onClick={() => void answer(e, false)} className="h-9 rounded-full px-4 text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover disabled:opacity-50">Decline</button>
              <button disabled={busy === e.id} onClick={() => void answer(e, true)} className="glass-tint flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-accent-foreground disabled:opacity-50">
                {busy === e.id && <Loader2 className="size-4 animate-spin" />} Accept
              </button>
            </span>
          </div>
        );
      })}
    </section>
  );
}
