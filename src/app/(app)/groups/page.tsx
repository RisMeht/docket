"use client";

import { useState } from "react";
import { Loader2 } from "@/components/icons";
import { CanvasConnectionNotice } from "@/components/canvas-connection-notice";
import { LoadError } from "@/components/load-error";
import { PageHeading } from "@/components/page-heading";
import { GroupCard, GroupDialog, useMyGroups, type Group } from "@/components/groups/groups";
import { useAssignments, useCourses } from "@/lib/hooks";

/** Every Canvas group the student is in, by class. */
export default function GroupsPage() {
  const { courses } = useCourses();
  const { timezone } = useAssignments();
  const tz = timezone ?? "America/New_York";
  const { data, loading, error, status, mutate } = useMyGroups();
  const [open, setOpen] = useState<Group | null>(null);

  // Classes in sidebar order; groups outside a class (clubs, the school) last.
  const byClass = new Map<string, Group[]>();
  for (const g of [...(data ?? [])].sort((a, b) => a.name.localeCompare(b.name))) {
    const course = courses.find((c) => c.canvasId === String(g.course_id));
    const label = course?.name ?? "Other groups";
    byClass.set(label, [...(byClass.get(label) ?? []), g]);
  }
  const order = [...courses.map((c) => c.name), "Other groups"];
  const sections = [...byClass.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));

  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <PageHeading title="Groups" subtitle="Your project and discussion groups, who's in them and who leads them." />
      <div className="mt-4 flex flex-col gap-5">
        {loading && (
          <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-foreground-muted">
            <Loader2 className="size-4 animate-spin" /> Loading your groups
          </div>
        )}
        {error && <LoadError embedded title="Groups" description="We couldn’t load your groups from Canvas." retry={mutate} />}
        {status === 409 && <CanvasConnectionNotice description="See your Canvas groups, their members and leaders, and group discussions and files." />}
        {data && data.length === 0 && <p className="glass-note rounded-[14px] px-4 py-3 text-[14px] text-foreground-muted">You aren’t in any groups yet. When a teacher puts you in one, it shows up here.</p>}
        {sections.map(([label, groups]) => (
          <section key={label}>
            <h2 className="glass-text mb-2 inline-block rounded-full px-3 py-1 text-[12px] font-semibold text-foreground-muted">{label}</h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {groups.map((g) => <GroupCard key={g.id} group={g} onOpen={() => setOpen(g)} />)}
            </div>
          </section>
        ))}
      </div>
      <GroupDialog group={open} tz={tz} onClose={() => setOpen(null)} />
    </div>
  );
}
