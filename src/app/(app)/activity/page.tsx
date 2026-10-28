"use client";

import { useState } from "react";
import { PageHeading } from "@/components/page-heading";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { ActivityList, type ActivityFilter } from "@/components/activity/activity-list";
import { useAssignments } from "@/lib/hooks";

export default function ActivityPage() {
  const { timezone } = useAssignments();
  const [filter, setFilter] = useState<ActivityFilter>("all");
  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <PageHeading title="Recent activity" subtitle="Grades, feedback and posts from your classes, newest first" />
      <div className="scroll-fade-x mt-4 overflow-x-auto [scrollbar-width:none]">
        <SlidingSegment
          size="sm"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "Everything" },
            { value: "feedback", label: "Feedback" },
            { value: "announcements", label: "Announcements" },
            { value: "discussions", label: "Discussions" },
            { value: "messages", label: "Messages" },
            { value: "reviews", label: "Peer reviews" },
          ]}
        />
      </div>
      <div className="glass mt-4 overflow-hidden rounded-[var(--radius-xl)] p-1.5">
        <ActivityList filter={filter} timezone={timezone ?? "America/New_York"} />
      </div>
    </div>
  );
}
