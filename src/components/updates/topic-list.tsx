"use client";

import { useState } from "react";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { ExternalLink } from "lucide-react";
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
        className="glass relative flex w-full flex-col gap-2 rounded-[var(--radius-lg)] p-4 text-left transition-shadow hover:shadow-[var(--shadow-sm)]"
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

export function TopicList({ topics, tz, emptyLabel }: { topics: DiscussionTopicDTO[]; tz: string; emptyLabel: string }) {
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
