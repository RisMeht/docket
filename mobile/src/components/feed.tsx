import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { DateTime } from "luxon";
import { Icon, type IconName } from "./icon";
import { T } from "./ui";
import { useInbox, htmlToPlain } from "../lib/inbox";
import { useStore } from "../lib/store";
import { api } from "../lib/api";
import { className } from "../lib/work";
import { useTheme } from "../lib/theme";

export type FeedKind = "announcement" | "discussion" | "message" | "comment";
export type FeedItem = { kind: FeedKind; id: string; readKey: string; title: string; from: string | null; at: string | null; preview: string; unread: boolean; courseId: string | null; course: { name: string; courseCode?: string | null; color: string } | null; go: () => void };
type Comment = { id: string | number; author: string; mine: boolean; body: string; createdAt: string };

export const KIND_LABEL: Record<FeedKind, string> = { message: "Message", discussion: "Discussion", comment: "Comment", announcement: "Announcement" };
const KIND_ICON: Record<FeedKind, IconName> = { message: "envelope", discussion: "bubble.left.and.bubble.right", comment: "text.bubble", announcement: "megaphone" };
const UNREAD_WINDOW = 7 * 86400_000;

/** The website's inbox feed (lib/inbox-feed): announcements, discussions,
 * messages and teacher comments, newest first, with read state shared with
 * the website. Pass a class id for one class (its Updates tab). */
export function useFeed(courseId?: string) {
  const inbox = useInbox();
  const { assignments } = useStore();
  const [read, setRead] = useState<Set<string>>(new Set());
  const [subs, setSubs] = useState<Record<string, { comments: Comment[] }>>({});
  const [mountedAt] = useState(() => Date.now());
  const { load } = inbox;

  const loadExtras = useCallback(() => {
    api<{ itemIds: string[] }>("/api/feed/read-state")
      .then((r) => setRead(new Set(r.itemIds ?? [])))
      .catch(() => {});
    api<{ byAssignment: Record<string, { comments: Comment[] }> }>("/api/submissions")
      .then((r) => setSubs(r.byAssignment ?? {}))
      .catch(() => {});
  }, []);
  useEffect(() => {
    load().catch(() => {});
    loadExtras();
  }, [load, loadExtras]);

  const markRead = useCallback((id: string) => {
    setRead((s) => new Set(s).add(id));
    api("/api/feed/read-state", { method: "POST", json: { itemIds: [id] } }).catch(() => {});
  }, []);

  const items: FeedItem[] = useMemo(() => {
    const cutoff = mountedAt - UNREAD_WINDOW;
    const out: FeedItem[] = [];
    for (const x of inbox.topics) {
      const recent = x.postedAt ? new Date(x.postedAt).getTime() > cutoff : false;
      out.push({ kind: x.isAnnouncement ? "announcement" : "discussion", id: x.id, readKey: x.id, title: x.title, from: x.authorName, at: x.postedAt, preview: htmlToPlain(x.message ?? "").replace(/\s+/g, " ").trim().slice(0, 180), unread: recent && !read.has(x.id), courseId: x.course?.id ?? null, course: x.course, go: () => router.push({ pathname: "/update/[id]", params: { id: x.id } }) });
    }
    for (const th of inbox.threads) {
      if (th.workflowState === "archived") continue;
      out.push({ kind: "message", id: th.id, readKey: "", title: th.subject || "(No subject)", from: th.messages[0]?.author ?? th.participants[0] ?? null, at: th.lastMessageAt, preview: th.preview ?? "", unread: th.workflowState === "unread", courseId: th.course?.id ?? null, course: th.course ?? null, go: () => router.push({ pathname: "/inbox/[id]", params: { id: th.id } }) });
    }
    const byId = new Map(assignments.map((a) => [a.id, a]));
    for (const [aid, sub] of Object.entries(subs)) {
      const a = byId.get(aid);
      const theirs = (sub.comments ?? []).filter((c) => !c.mine);
      if (!a || !theirs.length) continue;
      const latest = theirs.reduce((x, y) => (y.createdAt > x.createdAt ? y : x));
      const id = `comment-${aid}`;
      const key = `${id}:${latest.id}`;
      out.push({ kind: "comment", id, readKey: key, title: a.name, from: latest.author, at: latest.createdAt, preview: latest.body.replace(/\s+/g, " ").slice(0, 180), unread: new Date(latest.createdAt).getTime() > cutoff && !read.has(key), courseId: a.courseId, course: a.course ?? null, go: () => router.push({ pathname: "/assignment/[id]", params: { id: aid, tab: "comments" } }) });
    }
    return out.filter((i) => !courseId || i.courseId === courseId).sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
  }, [inbox.topics, inbox.threads, assignments, subs, read, mountedAt, courseId]);

  const refresh = useCallback(() => {
    load(true).catch(() => {});
    loadExtras();
  }, [load, loadExtras]);

  return { items, markRead, refresh, loading: inbox.loading, loadedAt: inbox.loadedAt };
}

/** One feed row, as the website's inbox list draws it. */
export function FeedRow({ item, first, last, onOpen, tz, hideClass }: { item: FeedItem; first: boolean; last: boolean; onOpen: () => void; tz: string; hideClass?: boolean }) {
  const t = useTheme();
  const now = DateTime.now().setZone(tz);
  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? t.elevated : t.card }, first && styles.firstRow, last && styles.lastRow, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator }]}
      accessibilityRole="button"
      accessibilityLabel={`${item.unread ? "Unread. " : ""}${item.from ?? ""}: ${item.title}`}
    >
      <View style={[styles.unread, { backgroundColor: item.unread ? t.accent : "transparent" }]} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={styles.line}>
          <T v="subhead" numberOfLines={1} style={{ flex: 1, fontWeight: item.unread ? "700" : "500" }}>
            {item.from ?? item.course?.name ?? "Canvas"}
          </T>
          {item.at ? (
            <T v="caption" c="tertiary">
              {(() => {
                const w = DateTime.fromISO(item.at).setZone(tz);
                return w.hasSame(now, "day") ? w.toFormat("h:mm a") : w.toFormat("MMM d");
              })()}
            </T>
          ) : null}
        </View>
        <T v="footnote" numberOfLines={1} style={{ fontWeight: item.unread ? "600" : "400" }}>
          {item.title}
        </T>
        {item.preview ? (
          <T v="footnote" c="secondary" numberOfLines={1}>
            {item.preview}
          </T>
        ) : null}
        <View style={[styles.line, { marginTop: 4 }]}>
          {item.course && !hideClass ? (
            <>
              <View style={[styles.dot, { backgroundColor: item.course.color }]} />
              <T v="caption" c="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>
                {className({ name: item.course.name, courseCode: item.course.courseCode ?? null })}
              </T>
              <T v="caption" c="tertiary">
                ·
              </T>
            </>
          ) : null}
          <Icon name={KIND_ICON[item.kind]} size={11} tintColor={t.tertiary} />
          <T v="caption" c="tertiary">
            {KIND_LABEL[item.kind]}
          </T>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 10, paddingHorizontal: 12, paddingVertical: 12 },
  firstRow: { borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  lastRow: { borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  unread: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  line: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
