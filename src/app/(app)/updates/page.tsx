"use client";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { Megaphone, MessagesSquare, ExternalLink } from "lucide-react";
import { useDiscussions, useMe } from "@/lib/hooks";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { StaggerGroup, StaggerItem } from "@/components/motion/stagger";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import type { DiscussionTopicDTO } from "@/lib/types";

function TopicCard({ topic, tz, onOpen }: { topic: DiscussionTopicDTO; tz: string; onOpen: () => void }) {
  const posted = topic.postedAt ? DateTime.fromISO(topic.postedAt).setZone(tz) : null;
  return (
    <StaggerItem>
      <motion.button
        onClick={onOpen}
        whileHover={{ y: -2 }}
        transition={{ type: "spring", stiffness: 260, damping: 26 }}
        className="flex w-full flex-col gap-2 rounded-[var(--radius-lg)] border border-border bg-surface p-4 text-left hover:border-border-strong hover:shadow-[var(--shadow-sm)]"
      >
        <div className="flex items-center gap-2">
          <span className="size-1.5 shrink-0 rounded-full" style={{ background: topic.course.color }} />
          <span className="truncate text-[12px] font-medium text-foreground-muted">
            {topic.course.courseCode ?? topic.course.name}
          </span>
          {posted && <span className="ml-auto shrink-0 text-[11px] text-foreground-subtle">{posted.toRelative()}</span>}
        </div>
        <p className="text-[14px] font-semibold text-foreground">{topic.title}</p>
        {topic.message && (
          <p className="line-clamp-2 text-[13px] text-foreground-muted">
            {topic.message.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}
          </p>
        )}
        {topic.authorName && <p className="text-[11px] text-foreground-subtle">{topic.authorName}</p>}
      </motion.button>
    </StaggerItem>
  );
}

function TopicList({ topics, tz, emptyLabel }: { topics: DiscussionTopicDTO[]; tz: string; emptyLabel: string }) {
  const [active, setActive] = useState<DiscussionTopicDTO | null>(null);

  if (topics.length === 0) {
    return <p className="px-1 py-12 text-center text-[13px] text-foreground-subtle">{emptyLabel}</p>;
  }

  return (
    <>
      <StaggerGroup className="flex flex-col gap-2.5">
        {topics.map((t) => (
          <TopicCard key={t.id} topic={t} tz={tz} onOpen={() => setActive(t)} />
        ))}
      </StaggerGroup>

      <Dialog open={!!active} onOpenChange={(v) => !v && setActive(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          {active && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 text-sm text-foreground-muted">
                  <span className="size-2 rounded-full" style={{ background: active.course.color }} />
                  {active.course.name}
                </div>
                <DialogTitle className="pr-6">{active.title}</DialogTitle>
                <DialogDescription className="flex flex-wrap items-center gap-2 pt-1">
                  {active.authorName && <span>{active.authorName}</span>}
                  {active.postedAt && (
                    <span>· {DateTime.fromISO(active.postedAt).setZone(tz).toFormat("MMM d, h:mm a")}</span>
                  )}
                </DialogDescription>
              </DialogHeader>

              {active.htmlUrl && (
                <div className="border-b border-border pb-4">
                  <Button size="sm" variant="ghost" asChild>
                    <a href={active.htmlUrl} target="_blank" rel="noopener noreferrer">
                      Open in Canvas <ExternalLink />
                    </a>
                  </Button>
                </div>
              )}

              {active.message ? (
                <div
                  className="canvas-content max-h-96 overflow-y-auto rounded-[var(--radius-md)] border border-border bg-surface-2 p-4 text-[13px] leading-relaxed text-foreground-muted"
                  dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(active.message) }}
                />
              ) : (
                <p className="text-[13px] text-foreground-subtle">No content.</p>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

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
