import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Stack, router } from "expo-router";
import { DateTime } from "luxon";
import { Backdrop } from "../../../components/wallpaper";
import { Icon, type IconName } from "../../../components/icon";
import { EmptyState, Glass, Skeleton, T } from "../../../components/ui";
import { useInbox, htmlToPlain } from "../../../lib/inbox";
import { useStore } from "../../../lib/store";
import { api } from "../../../lib/api";
import { className } from "../../../lib/work";
import { radius, useTheme } from "../../../lib/theme";

type Kind = "announcement" | "discussion" | "message" | "comment";
type Item = { kind: Kind; id: string; readKey: string; title: string; from: string | null; at: string | null; preview: string; unread: boolean; course: { name: string; courseCode?: string | null; color: string } | null; go: () => void };
type Filter = "all" | "unread" | Kind;
type Comment = { id: string | number; author: string; mine: boolean; body: string; createdAt: string };

const KIND_LABEL: Record<Kind, string> = { message: "Message", discussion: "Discussion", comment: "Comment", announcement: "Announcement" };
const KIND_ICON: Record<Kind, IconName> = { message: "envelope", discussion: "bubble.left.and.bubble.right", comment: "text.bubble", announcement: "megaphone" };
const UNREAD_WINDOW = 7 * 86400_000;

/**
 * Inbox, the website's /inbox: announcements, messages and comments from
 * your teachers in one feed, newest first, with the same filters.
 */
export default function InboxScreen() {
  const t = useTheme();
  const inbox = useInbox();
  const { canvas, assignments, me } = useStore();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [read, setRead] = useState<Set<string>>(new Set());
  const [subs, setSubs] = useState<Record<string, { comments: Comment[] }>>({});
  const [mountedAt] = useState(() => Date.now());
  const { load } = inbox;
  const tz = me?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;

  const loadExtras = useCallback(() => {
    api<{ itemIds: string[] }>("/api/feed/read-state").then((r) => setRead(new Set(r.itemIds ?? []))).catch(() => {});
    api<{ byAssignment: Record<string, { comments: Comment[] }> }>("/api/submissions").then((r) => setSubs(r.byAssignment ?? {})).catch(() => {});
  }, []);
  useEffect(() => {
    load().catch(() => {});
    loadExtras();
  }, [load, loadExtras]);

  const markRead = (id: string) => {
    setRead((s) => new Set(s).add(id));
    api("/api/feed/read-state", { method: "POST", json: { itemIds: [id] } }).catch(() => {});
  };

  const items: Item[] = useMemo(() => {
    const cutoff = mountedAt - UNREAD_WINDOW;
    const out: Item[] = [];
    for (const x of inbox.topics) {
      const recent = x.postedAt ? new Date(x.postedAt).getTime() > cutoff : false;
      out.push({ kind: x.isAnnouncement ? "announcement" : "discussion", id: x.id, readKey: x.id, title: x.title, from: x.authorName, at: x.postedAt, preview: htmlToPlain(x.message ?? "").replace(/\s+/g, " ").trim().slice(0, 180), unread: recent && !read.has(x.id), course: x.course, go: () => router.push({ pathname: "/update/[id]", params: { id: x.id } }) });
    }
    for (const th of inbox.threads) {
      if (th.workflowState === "archived") continue;
      out.push({ kind: "message", id: th.id, readKey: "", title: th.subject || "(No subject)", from: th.messages[0]?.author ?? th.participants[0] ?? null, at: th.lastMessageAt, preview: th.preview ?? "", unread: th.workflowState === "unread", course: th.course ?? null, go: () => router.push({ pathname: "/inbox/[id]", params: { id: th.id } }) });
    }
    const byId = new Map(assignments.map((a) => [a.id, a]));
    for (const [aid, sub] of Object.entries(subs)) {
      const a = byId.get(aid);
      const theirs = (sub.comments ?? []).filter((c) => !c.mine);
      if (!a || !theirs.length) continue;
      const latest = theirs.reduce((x, y) => (y.createdAt > x.createdAt ? y : x));
      const id = `comment-${aid}`;
      const key = `${id}:${latest.id}`;
      out.push({ kind: "comment", id, readKey: key, title: a.name, from: latest.author, at: latest.createdAt, preview: latest.body.replace(/\s+/g, " ").slice(0, 180), unread: new Date(latest.createdAt).getTime() > cutoff && !read.has(key), course: a.course ?? null, go: () => router.push({ pathname: "/assignment/[id]", params: { id: aid, tab: "comments" } }) });
    }
    return out.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
  }, [inbox.topics, inbox.threads, assignments, subs, read, mountedAt]);

  const has = (k: Kind) => items.some((i) => i.kind === k);
  const unread = items.filter((i) => i.unread).length;
  const chips: [Filter, string][] = [
    ["all", "All"],
    ...(unread || filter === "unread" ? ([["unread", "Unread"]] as [Filter, string][]) : []),
    ["announcement", "Announcements"],
    ...(has("comment") ? ([["comment", "Comments"]] as [Filter, string][]) : []),
    ...(has("message") ? ([["message", "Messages"]] as [Filter, string][]) : []),
    ...(has("discussion") ? ([["discussion", "Discussions"]] as [Filter, string][]) : []),
  ];
  const needle = query.trim().toLowerCase();
  const matches = (i: Item) => !needle || [i.title, i.from, i.preview, i.course?.name].some((v) => v?.toLowerCase().includes(needle));
  const shown = (filter === "all" ? items : filter === "unread" ? items.filter((i) => i.unread) : items.filter((i) => i.kind === filter)).filter(matches);
  const first = inbox.loadedAt === 0 && inbox.loading;
  const now = DateTime.now().setZone(tz);

  return (
    <Backdrop>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="square.and.pencil" accessibilityLabel="New message" onPress={() => router.push("/new-message")} />
      </Stack.Toolbar>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        data={first ? [] : shown}
        keyExtractor={(i) => `${i.kind}:${i.id}`}
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={inbox.loading && inbox.loadedAt > 0}
            onRefresh={() => {
              load(true).catch(() => {});
              loadExtras();
            }}
          />
        }
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 6 }}>
            <T v="subhead" c="secondary">
              Announcements, messages and comments from your teachers
            </T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chips, { backgroundColor: t.fill }]}>
              {chips.map(([v, label]) => (
                <Pressable key={v} onPress={() => setFilter(v)} style={[styles.chip, filter === v && { backgroundColor: t.selected }]} accessibilityRole="tab" accessibilityState={{ selected: filter === v }}>
                  <T v="subhead" c={filter === v ? "label" : "secondary"} style={{ fontWeight: filter === v ? "600" : "500" }}>
                    {label}
                  </T>
                </Pressable>
              ))}
            </ScrollView>
            <View style={[styles.search, { backgroundColor: t.fill }]}>
              <Icon name="magnifyingglass" size={15} tintColor={t.secondary} />
              <TextInput value={query} onChangeText={setQuery} placeholder="Search messages and posts" placeholderTextColor={t.tertiary} style={[styles.input, { color: t.label }]} clearButtonMode="while-editing" returnKeyType="search" />
            </View>
          </View>
        }
        renderItem={({ item, index }) => (
          <Pressable
            onPress={() => {
              if (item.unread && item.readKey) markRead(item.readKey);
              item.go();
            }}
            style={({ pressed }) => [styles.row, { backgroundColor: pressed ? t.elevated : t.card }, index === 0 && styles.firstRow, index === shown.length - 1 && styles.lastRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator }]}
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
                {item.course ? (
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
        )}
        ListEmptyComponent={
          first ? (
            <Glass r={radius.lg} style={{ padding: 16, gap: 10 }}>
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={{ gap: 6 }}>
                  <Skeleton width="45%" />
                  <Skeleton width="80%" height={12} />
                </View>
              ))}
            </Glass>
          ) : !canvas ? (
            <EmptyState symbol="tray" title="Nothing from your teachers yet" body="Connect Canvas and announcements, messages and comments on your work will show up here." action="Connect Canvas" onAction={() => router.push("/connect-canvas")} />
          ) : needle ? (
            <T v="footnote" c="tertiary" style={styles.empty}>{`Nothing matches "${query.trim()}".`}</T>
          ) : filter === "unread" ? (
            <T v="footnote" c="tertiary" style={styles.empty}>
              {"You're all caught up."}
            </T>
          ) : (
            <EmptyState symbol="tray" title="Nothing from your teachers yet" body="Announcements, messages and comments on your work will show up here." />
          )
        }
      />
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 130 },
  chips: { flexDirection: "row", padding: 3, borderRadius: 999, gap: 2 },
  chip: { height: 34, paddingHorizontal: 12, borderRadius: 999, justifyContent: "center" },
  search: { flexDirection: "row", alignItems: "center", gap: 8, height: 38, borderRadius: 19, paddingHorizontal: 12 },
  input: { flex: 1, fontSize: 15, paddingVertical: 0 },
  row: { flexDirection: "row", gap: 10, paddingHorizontal: 12, paddingVertical: 12 },
  firstRow: { borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  lastRow: { borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  unread: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  line: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  empty: { textAlign: "center", paddingVertical: 32 },
});
