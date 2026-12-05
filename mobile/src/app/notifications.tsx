import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Animated, { FadeIn } from "react-native-reanimated";
import { DateTime } from "luxon";
import { Icon, type IconName } from "../components/icon";
import { useFeed, type FeedItem } from "../components/feed";
import { plainText } from "../components/rich-text";
import { useStore } from "../lib/store";
import { api } from "../lib/api";
import { className } from "../lib/work";
import { mix, type, useTheme } from "../lib/theme";

type Kind = "grade" | "comment" | "new" | "due" | "missing" | "excused" | "announcement" | "message" | "discussion" | "docket" | "chat" | "friend";
type Stored = { id: string; title: string; body: string; createdAt: string; readAt: string | null; batchId: string | null };
type Row = { key: string; kind: Kind; title: string; body: string; at: number; unread: boolean; course: { name: string; color: string } | null; storedId?: string; storedIds?: string[]; feed?: FeedItem; open: () => void };

const KIND: Record<Kind, { label: string; icon: IconName; tone: string }> = {
  grade: { label: "Grade", icon: "graduationcap.fill", tone: "green" },
  comment: { label: "Comment", icon: "text.bubble", tone: "accent" },
  new: { label: "New assignment", icon: "plus", tone: "accent" },
  due: { label: "Due date changed", icon: "calendar.badge.clock", tone: "orange" },
  missing: { label: "Missing", icon: "exclamationmark.triangle.fill", tone: "red" },
  excused: { label: "Excused", icon: "checkmark.shield.fill", tone: "green" },
  announcement: { label: "Announcement", icon: "megaphone", tone: "#8b5cf6" },
  message: { label: "Message", icon: "envelope", tone: "accent" },
  discussion: { label: "Discussion", icon: "bubble.left.and.bubble.right", tone: "#0ea5b7" },
  docket: { label: "Docket", icon: "megaphone", tone: "accent" },
  chat: { label: "Message", icon: "text.bubble", tone: "accent" },
  friend: { label: "Friends", icon: "person.2.fill", tone: "#10b981" },
};

const stripEmoji = (s: string) => s.replace(/^[\p{Extended_Pictographic}️\s]+/u, "");
function ago(ms: number, now: number) {
  const s = Math.max(0, (now - ms) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return DateTime.fromMillis(ms).toFormat("LLL d");
}

let cache: Stored[] = [];
const listeners = new Set<(n: Stored[]) => void>();
function setCache(n: Stored[]) {
  cache = n;
  listeners.forEach((l) => l(n));
}

/**
 * Everything the bell shows (the website's NotificationCenter): Docket's own
 * notifications (grades, comments, new and changed work, friends) and the
 * teacher feed from the last two weeks, unread first.
 */
export function useNotifications() {
  const { assignments, me } = useStore();
  const feed = useFeed();
  const [stored, setStored] = useState(cache);
  const [now] = useState(() => Date.now());
  const tz = me?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    listeners.add(setStored);
    api<{ notifications: Stored[] }>("/api/notifications")
      .then((r) => setCache(r.notifications ?? []))
      .catch(() => {});
    return () => {
      listeners.delete(setStored);
    };
  }, []);

  const readStored = useCallback((ids?: string[]) => {
    const at = new Date().toISOString();
    setCache(cache.map((n) => (!ids || ids.includes(n.id) ? { ...n, readAt: n.readAt ?? at } : n)));
    api("/api/notifications", { method: "POST", json: ids ? { ids } : {} }).catch(() => {});
  }, []);

  const rows = useMemo<Row[]>(() => {
    const byId = new Map(assignments.map((a) => [a.id, a]));
    const courseOf = (id?: string) => {
      const c = id ? byId.get(id)?.course : null;
      return c ? { name: className(c), color: c.color } : null;
    };
    const out: Row[] = [];
    const notified = new Set<string>();
    for (const n of stored) {
      const parts = n.batchId?.split(":") ?? [];
      const [tag, a, b] = parts;
      const chatWith = tag === "fdm" ? a : tag === "dm" && a === "friend" ? `${parts[2]},${parts[3]}` : null;
      let kind: Kind = "docket";
      let assignmentId: string | undefined;
      let comment = false;
      if (tag === "comment") {
        kind = "comment";
        assignmentId = a;
        comment = true;
        notified.add(a);
      } else if (tag === "chg") {
        assignmentId = b;
        kind = a === "grade" || a === "regrade" ? "grade" : a === "new" ? "new" : a === "due" ? "due" : a === "excused" ? "excused" : a === "missing" ? "missing" : "docket";
      } else if (chatWith) kind = "chat";
      else if (tag === "friend") kind = "friend";
      out.push({
        key: `n:${n.id}`,
        kind,
        title: stripEmoji(n.title),
        body: tag === "bc" ? plainText(n.body) : n.body,
        at: new Date(n.createdAt).getTime(),
        unread: !n.readAt,
        course: courseOf(assignmentId),
        storedId: n.id,
        open: () => {
          if (assignmentId) router.push({ pathname: "/assignment/[id]", params: comment ? { id: assignmentId, tab: "comments" } : { id: assignmentId } });
          else if (chatWith || tag === "friend") router.push("/more/friends");
          else if (tag === "dm") router.push("/inbox");
          else if (tag === "bc") api("/api/broadcasts", { method: "POST", json: { id: a, event: "clicked" } }).catch(() => {});
        },
      });
    }
    const twoWeeks = now - 14 * 86400_000;
    for (const i of feed.items) {
      if (i.kind === "comment" && notified.has(i.id.replace(/^comment-/, ""))) continue;
      const at = i.at ? new Date(i.at).getTime() : 0;
      if (!i.unread && at < twoWeeks) continue;
      out.push({
        key: `f:${i.kind}:${i.id}`,
        kind: i.kind,
        title: i.kind === "comment" ? `${i.from ?? "Your teacher"} commented` : i.title,
        body: i.kind === "comment" ? `${i.title}: ${i.preview}` : i.from ? `${i.from}${i.preview ? `: ${i.preview}` : ""}` : i.preview,
        at,
        unread: i.unread,
        course: i.course ? { name: className({ name: i.course.name, courseCode: i.course.courseCode ?? null }), color: i.course.color } : null,
        feed: i,
        open: () => {
          if (i.unread && i.readKey) feed.markRead(i.readKey);
          i.go();
        },
      });
    }
    return out.sort((x, y) => Number(y.unread) - Number(x.unread) || y.at - x.at);
  }, [stored, feed, assignments, now]);

  const fold = (list: Row[]): Row[] => {
    const grades = list.filter((r) => r.kind === "grade" && r.storedId);
    if (grades.length < 2) return list;
    const names = [...new Set(grades.map((g) => g.course?.name).filter(Boolean))] as string[];
    const folded: Row = { key: `fold:${grades[0].key}`, kind: "grade", title: `${grades.length} grades back`, body: names.length ? `${names.slice(0, 2).join(", ")}${names.length > 2 ? ` and ${names.length - 2} more` : ""}` : "See them in Grades", at: grades[0].at, unread: grades.some((g) => g.unread), course: null, storedIds: grades.map((g) => g.storedId!), open: () => router.push("/grades") };
    const res: Row[] = [];
    let placed = false;
    for (const r of list) {
      if (r.kind === "grade" && r.storedId) {
        if (!placed) res.push(folded);
        placed = true;
      } else res.push(r);
    }
    return res;
  };
  const unread = fold(rows.filter((r) => r.unread));
  const earlier = fold(rows.filter((r) => !r.unread)).slice(0, 10);
  return { rows, unread, earlier, stored, readStored, feed, now, tz };
}

export default function Notifications() {
  const t = useTheme();
  const { assignments, tasks } = useStore();
  const { rows, unread, earlier, stored, readStored, feed, now, tz } = useNotifications();
  const [openedAt] = useState(() => Date.now());
  const storedRef = useRef(stored);
  useEffect(() => {
    storedRef.current = stored;
  }, [stored]);
  // Looking counts as reading: Docket's own notifications clear when you
  // close the panel after a moment, like the website.
  useEffect(
    () => () => {
      if (Date.now() - openedAt < 1200) return;
      const ids = storedRef.current.filter((n) => !n.readAt).map((n) => n.id);
      if (ids.length) readStored(ids);
    },
    [readStored, openedAt],
  );

  const today = DateTime.now().setZone(tz).startOf("day");
  const missing = assignments.filter((a) => (a.status === "missing" || a.status === "overdue") && !a.hidden).length + tasks.filter((k) => !k.completed && !!k.dueAt && DateTime.fromISO(k.dueAt).setZone(tz) < today).length;
  const dueToday = assignments.filter((a) => a.status === "due_today").length;
  const attention = missing + dueToday;

  const markAll = () => {
    readStored();
    for (const r of unread) {
      const i = r.feed;
      if (!i) continue;
      if (i.kind === "message") api(`/api/inbox/${i.id}`, { method: "PATCH" }).catch(() => {});
      else if (i.readKey) feed.markRead(i.readKey);
    }
  };
  const pick = (r: Row) => {
    if (r.storedId) readStored([r.storedId]);
    if (r.storedIds) readStored(r.storedIds);
    router.back();
    setTimeout(r.open, 250);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.head}>
        <Text style={[type.title3, { color: t.label, fontWeight: "700", flex: 1 }]}>Notifications</Text>
        {unread.length ? (
          <Pressable onPress={markAll} hitSlop={6} style={styles.headBtn} accessibilityRole="button">
            <Icon name="checkmark.circle" size={13} tintColor={t.secondary} />
            <Text style={[type.footnote, { color: t.secondary, fontWeight: "600" }]}>Mark all read</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => {
            router.back();
            setTimeout(() => router.push("/more/notifications"), 250);
          }}
          hitSlop={8}
          accessibilityLabel="Notification settings"
          style={styles.gear}
        >
          <Icon name="gearshape" size={17} tintColor={t.tertiary} />
        </Pressable>
      </View>

      {attention > 0 ? (
        <Pressable
          onPress={() => {
            router.back();
            setTimeout(() => (missing > 0 ? router.push("/catch-up") : router.push("/today")), 250);
          }}
          style={[styles.attention, { backgroundColor: missing > 0 ? mix(t.red, "transparent", 0.12) : mix(t.accent, "transparent", 0.14) }]}
          accessibilityRole="button"
        >
          <Text style={[styles.big, type.num, { color: missing > 0 ? t.red : t.accent }]}>{missing > 0 ? missing : dueToday}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[type.subhead, { color: t.label, fontWeight: "600" }]}>{missing > 0 ? "missing" : "due today"}</Text>
            {missing > 0 && dueToday > 0 ? <Text style={[type.caption, { color: t.secondary }]}>{`and ${dueToday} due today`}</Text> : null}
          </View>
          <Text style={[type.footnote, { color: missing > 0 ? t.red : t.accent, fontWeight: "700" }]}>{missing > 0 ? "Catch up" : "Open Today"}</Text>
          <Icon name="arrow.right" size={12} weight="semibold" tintColor={missing > 0 ? t.red : t.accent} />
        </Pressable>
      ) : null}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.list, { borderTopColor: t.separator }]}>
        {rows.length === 0 ? (
          <View style={styles.empty}>
            <Icon name="checkmark.circle.fill" size={26} tintColor={t.green} />
            <Text style={[type.headline, { color: t.label }]}>{"You're all caught up"}</Text>
            <Text style={[type.footnote, { color: t.secondary, textAlign: "center", maxWidth: 260 }]}>Grades, teacher comments and new work show up here.</Text>
          </View>
        ) : (
          <>
            {unread.length ? (
              <Group label="New" count={unread.length} accent>
                {unread.map((r) => (
                  <NotifRow key={r.key} row={r} now={now} onPick={pick} />
                ))}
              </Group>
            ) : (
              <View style={styles.nothing}>
                <Icon name="checkmark.circle.fill" size={15} tintColor={t.green} />
                <Text style={[type.footnote, { color: t.secondary, fontWeight: "500" }]}>Nothing new since you last looked.</Text>
              </View>
            )}
            {earlier.length ? (
              <Group label="Earlier">
                {earlier.map((r) => (
                  <NotifRow key={r.key} row={r} now={now} onPick={pick} />
                ))}
              </Group>
            ) : null}
          </>
        )}
      </ScrollView>
      <Pressable
        onPress={() => {
          router.back();
          setTimeout(() => router.push("/inbox"), 250);
        }}
        style={[styles.foot, { borderTopColor: t.separator }]}
        accessibilityRole="button"
      >
        <Icon name="tray" size={13} tintColor={t.secondary} />
        <Text style={[type.footnote, { color: t.secondary, fontWeight: "600" }]}>All messages and posts in Inbox</Text>
      </Pressable>
    </View>
  );
}

function Group({ label, count, accent, children }: { label: string; count?: number; accent?: boolean; children: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: 8 }}>
      <View style={styles.groupHead}>
        {accent ? <View style={[styles.dot, { backgroundColor: t.accent }]} /> : null}
        <Text style={[type.caption, { color: accent ? t.accent : t.tertiary, fontWeight: "700" }]}>{label}</Text>
        {count != null ? <Text style={[type.caption, type.num, { color: t.tertiary }]}>{count}</Text> : null}
      </View>
      <View style={{ gap: 2 }}>{children}</View>
    </View>
  );
}

function NotifRow({ row, now, onPick }: { row: Row; now: number; onPick: (r: Row) => void }) {
  const t = useTheme();
  const k = KIND[row.kind];
  const tone = k.tone === "accent" ? t.accent : k.tone === "green" ? t.green : k.tone === "orange" ? t.orange : k.tone === "red" ? t.red : k.tone;
  return (
    <Animated.View entering={FadeIn.duration(180)}>
      <Pressable onPress={() => onPick(row)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.fill }]} accessibilityRole="button" accessibilityLabel={`${row.unread ? "Unread. " : ""}${row.title}`}>
        <View style={[styles.dot, { marginTop: 7, backgroundColor: row.unread ? t.accent : "transparent" }]} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
            <Text numberOfLines={1} style={[type.subhead, { flex: 1, color: row.unread ? t.label : t.secondary, fontWeight: row.unread ? "600" : "500" }]}>
              {row.title}
            </Text>
            <Text style={[type.caption, type.num, { color: t.tertiary }]}>{ago(row.at, now)}</Text>
          </View>
          {row.body ? (
            <Text numberOfLines={2} style={[type.footnote, { color: row.unread ? t.secondary : t.tertiary, marginTop: 2 }]}>
              {row.body}
            </Text>
          ) : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 }}>
            <Icon name={k.icon} size={12} tintColor={tone} />
            <Text style={[type.caption, { color: t.tertiary, fontWeight: "500" }]}>{k.label}</Text>
            {row.course ? (
              <>
                <Text style={[type.caption, { color: t.tertiary }]}>·</Text>
                <View style={[styles.cdot, { backgroundColor: row.course.color }]} />
                <Text numberOfLines={1} style={[type.caption, { color: t.tertiary, fontWeight: "500", flexShrink: 1 }]}>
                  {row.course.name}
                </Text>
              </>
            ) : null}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 20, paddingTop: 26, paddingBottom: 12 },
  headBtn: { flexDirection: "row", alignItems: "center", gap: 5, height: 32, paddingHorizontal: 10 },
  gear: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  attention: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 14, marginBottom: 10, borderRadius: 14, borderCurve: "continuous", paddingHorizontal: 14, paddingVertical: 11 },
  big: { fontSize: 22, fontWeight: "700" },
  list: { paddingHorizontal: 8, paddingBottom: 16, borderTopWidth: StyleSheet.hairlineWidth },
  groupHead: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4 },
  row: { flexDirection: "row", gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16, borderCurve: "continuous" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cdot: { width: 6, height: 6, borderRadius: 3 },
  empty: { alignItems: "center", gap: 8, paddingVertical: 48, paddingHorizontal: 24 },
  nothing: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingTop: 14 },
  foot: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 50, borderTopWidth: StyleSheet.hairlineWidth, paddingBottom: 6 },
});
