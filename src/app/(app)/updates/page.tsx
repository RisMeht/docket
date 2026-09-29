"use client";

import { useMemo } from "react";
import { Megaphone, MessagesSquare } from "lucide-react";
import { useDiscussions, useMe } from "@/lib/hooks";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { TopicList } from "@/components/updates/topic-list";

export default function UpdatesPage() {
  const { topics, isLoading } = useDiscussions();
  const { data: me } = useMe();
  const tz = me?.user?.timezone ?? "America/New_York";

  const announcements = useMemo(() => topics.filter((t) => t.isAnnouncement), [topics]);
  const discussions = useMemo(() => topics.filter((t) => !t.isAnnouncement), [topics]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2.5 p-4 md:p-6">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-[var(--radius-lg)] bg-surface" />
        ))}
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <Tabs defaultValue="announcements">
        <TabsList>
          <TabsTrigger value="announcements">
            <Megaphone className="mr-1 size-3.5" /> Announcements {announcements.length > 0 && `(${announcements.length})`}
          </TabsTrigger>
          <TabsTrigger value="discussions">
            <MessagesSquare className="mr-1 size-3.5" /> Discussions {discussions.length > 0 && `(${discussions.length})`}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="announcements" className="mt-4">
          <TopicList topics={announcements} tz={tz} emptyLabel="No announcements from your courses yet." />
        </TabsContent>
        <TabsContent value="discussions" className="mt-4">
          <TopicList topics={discussions} tz={tz} emptyLabel="No discussion topics from your courses yet." />
        </TabsContent>
      </Tabs>
    </div>
  );
}
