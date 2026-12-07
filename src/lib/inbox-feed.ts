"use client";

import { useCallback, useMemo, useState } from "react";
import useSWR, { mutate as mutateSWR } from "swr";
import { useAllSubmissions, useAssignments, useDiscussions, useInbox, type InboxThread } from "@/lib/hooks";
import { fetcher, type AssignmentDTO, type DiscussionTopicDTO } from "@/lib/types";
import type { SubmissionCommentView } from "@/lib/canvas/submissions";
import { decodeEntities, htmlToPlain } from "@/lib/html-text";

/** One row in the unified Inbox: an announcement, a discussion, a Canvas
 * Inbox message thread, or a teacher's comments on one of your assignments. */
export type FeedItem =
  | { kind: "comment"; id: string; title: string; from: string | null; at: string | null; preview: string; unread: boolean; course: AssignmentDTO["course"]; assignment: AssignmentDTO; comments: SubmissionCommentView[]; latestId: number }
  | { kind: "announcement" | "discussion"; id: string; title: string; from: string | null; at: string | null; preview: string; unread: boolean; course: DiscussionTopicDTO["course"]; topic: DiscussionTopicDTO }
  | { kind: "message"; id: string; title: string; from: string | null; at: string | null; preview: string; unread: boolean; course: InboxThread["course"]; thread: InboxThread };

// Canvas doesn't provide per-student read state for announcements. Docket
// stores lightweight IDs on the account and checks occasionally while Inbox
// is open, so reads sync between devices without a realtime connection.
const READ_KEY = "/api/feed/read-state";
const UNREAD_WINDOW_MS = 7 * 86400_000;

export function markTopicRead(id: string) {
  void mutateSWR<{ itemIds: string[] }>(READ_KEY, (current) => ({
    itemIds: [...new Set([...(current?.itemIds ?? []), id])],
  }), { revalidate: false });
  void fetch(READ_KEY, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ itemIds: [id] }),
  }).then((response) => {
    if (!response.ok) void mutateSWR(READ_KEY);
  }).catch(() => void mutateSWR(READ_KEY));
}

/** Inbox id for an assignment's comment thread (also used in ?item=). */
export const commentItemId = (assignmentId: string) => `comment-${assignmentId}`;

const plain = (html: string | null) => htmlToPlain(html);

export function useInboxFeed(courseId?: string) {
  const { topics, isLoading: topicsLoading } = useDiscussions();
  const { threads, isLoading: threadsLoading, mutate } = useInbox(courseId);
  const { assignments } = useAssignments();
  const { data: subs } = useAllSubmissions();
  const { data: readState } = useSWR<{ itemIds: string[] }>(READ_KEY, fetcher, {
    refreshInterval: 15 * 60_000,
    refreshWhenHidden: false,
  });
  const [mountedAt] = useState(() => Date.now());

  const items = useMemo(() => {
    const read = new Set(readState?.itemIds ?? []);
    const cutoff = mountedAt - UNREAD_WINDOW_MS;
    const out: FeedItem[] = [];
    for (const t of topics) {
      if (courseId && t.courseId !== courseId) continue;
      const recent = t.postedAt ? new Date(t.postedAt).getTime() > cutoff : false;
      out.push({
        kind: t.isAnnouncement ? "announcement" : "discussion",
        id: t.id,
        title: decodeEntities(t.title),
        from: t.authorName,
        at: t.postedAt,
        preview: plain(t.message).slice(0, 180),
        unread: recent && !read.has(t.id),
        course: t.course,
        topic: t,
      });
    }
    for (const th of threads) {
      out.push({
        kind: "message",
        id: th.id,
        title: decodeEntities(th.subject),
        from: th.messages[0]?.author ?? th.participants[0] ?? null,
        at: th.lastMessageAt,
        preview: decodeEntities(th.preview ?? ""),
        unread: th.workflowState === "unread",
        course: th.course,
        thread: th,
      });
    }
    // Teacher comments on your work: one row per assignment, showing the
    // newest comment from someone other than you.
    const byId = new Map(assignments.map((a) => [a.id, a]));
    for (const [assignmentId, sub] of Object.entries(subs?.byAssignment ?? {})) {
      const a = byId.get(assignmentId);
      if (!a || (courseId && a.courseId !== courseId)) continue;
      const theirs = sub.comments.filter((c) => !c.mine);
      if (!theirs.length) continue;
      const latest = theirs.reduce((x, y) => (y.createdAt > x.createdAt ? y : x));
      const id = commentItemId(assignmentId);
      const recent = new Date(latest.createdAt).getTime() > cutoff;
      out.push({
        kind: "comment",
        id,
        title: decodeEntities(a.name),
        from: latest.author,
        at: latest.createdAt,
        preview: decodeEntities(latest.body).replace(/\s+/g, " ").slice(0, 180),
        unread: recent && !read.has(`${id}:${latest.id}`),
        course: a.course,
        assignment: a,
        comments: sub.comments,
        latestId: latest.id,
      });
    }
    return out.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
  }, [topics, threads, assignments, subs, courseId, readState?.itemIds, mountedAt]);

  const unreadCount = items.filter((i) => i.unread).length;
  const refreshThreads = useCallback(() => mutate(), [mutate]);
  return { items, unreadCount, isLoading: topicsLoading || threadsLoading, refreshThreads };
}

/** What to call a feed item in small labels (bell, Today, search). */
export function feedKindLabel(kind: FeedItem["kind"]) {
  return kind === "message" ? "Message" : kind === "discussion" ? "Discussion" : kind === "comment" ? "Comment" : "Announcement";
}

/** Where clicking a feed item goes. A teacher comment opens its assignment
 * window on the current page, scrolled to that comment; everything else
 * opens in the Inbox. */
export function feedItemHref(item: FeedItem, pathname: string) {
  if (item.kind === "comment") return `${pathname}?assignment=${item.assignment.id}&comment=${item.latestId}`;
  return `/inbox?item=${item.id}`;
}

/** Marks a comment row read when it's opened from outside the Inbox. */
export function markFeedItemOpened(item: FeedItem) {
  if (item.kind === "comment") markTopicRead(`${item.id}:${item.latestId}`);
}
