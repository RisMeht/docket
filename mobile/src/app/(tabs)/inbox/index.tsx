import { useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Stack, router } from "expo-router";
import { DateTime } from "luxon";
import { Backdrop } from "../../../components/wallpaper";
import { Icon } from "../../../components/icon";
import { EmptyState, Glass, Skeleton, T } from "../../../components/ui";
import { FeedRow, useFeed, type FeedKind } from "../../../components/feed";
import { useStore } from "../../../lib/store";
import { useCanvas } from "../../../lib/canvas";
import { radius, useTheme } from "../../../lib/theme";

type Folder = "starred" | "sent" | "archived";
type Filter = "all" | "unread" | FeedKind | Folder;
type Conv = { id: number; subject: string | null; last_message: string | null; last_message_at: string | null; starred?: boolean; workflow_state?: string; participants?: { id: number; name: string }[] };

/**
 * Inbox, the website's /inbox: announcements, messages and comments from
 * your teachers in one feed, newest first, with the same filters, plus the
 * Canvas Inbox folders the sync doesn't keep (Starred, Sent, Archived).
 */
export default function InboxScreen() {
  const t = useTheme();
  const { canvas, me } = useStore();
  const feed = useFeed();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const tz = me?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const canReply = !!canvas && canvas.connectionSource !== "extension";
  const isFolder = filter === "starred" || filter === "sent" || filter === "archived";
  const folder = useCanvas<Conv[]>(isFolder ? "/conversations" : null, { scope: filter, per_page: "50" });
  const items = feed.items;

  const has = (k: FeedKind) => items.some((i) => i.kind === k);
  const unread = items.filter((i) => i.unread).length;
  const chips: [Filter, string][] = [
    ["all", "All"],
    ...(unread || filter === "unread" ? ([["unread", "Unread"]] as [Filter, string][]) : []),
    ["announcement", "Announcements"],
    ...(has("comment") ? ([["comment", "Comments"]] as [Filter, string][]) : []),
    ...(has("message") ? ([["message", "Messages"]] as [Filter, string][]) : []),
    ...(has("discussion") ? ([["discussion", "Discussions"]] as [Filter, string][]) : []),
    ...(canReply
      ? ([
          ["starred", "Starred"],
          ["sent", "Sent"],
          ["archived", "Archived"],
        ] as [Filter, string][])
      : []),
  ];
  const needle = query.trim().toLowerCase();
  const matches = (i: (typeof items)[number]) => !needle || [i.title, i.from, i.preview, i.course?.name].some((v) => v?.toLowerCase().includes(needle));
  const shown = isFolder ? [] : (filter === "all" ? items : filter === "unread" ? items.filter((i) => i.unread) : items.filter((i) => i.kind === filter)).filter(matches);
  const convs = isFolder ? (folder.data ?? []).filter((c) => !needle || [c.subject, c.last_message, ...(c.participants ?? []).map((p) => p.name)].some((v) => v?.toLowerCase().includes(needle))) : [];
  const first = feed.loadedAt === 0 && feed.loading;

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
            refreshing={feed.loading && feed.loadedAt > 0}
            onRefresh={() => {
              feed.refresh();
              if (isFolder) folder.reload();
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
            {isFolder ? (
              folder.loading ? (
                <Glass r={radius.lg} style={{ padding: 16, gap: 10 }}>
                  <Skeleton width="55%" />
                  <Skeleton width="80%" height={12} />
                </Glass>
              ) : folder.error ? (
                <T v="footnote" c="tertiary" style={styles.empty}>
                  Folders need a Canvas token connection.
                </T>
              ) : !convs.length ? (
                <T v="footnote" c="tertiary" style={styles.empty}>{needle ? `Nothing matches "${query.trim()}".` : `Nothing in ${filter} yet.`}</T>
              ) : (
                <View>
                  {convs.map((c, i) => (
                    <Pressable
                      key={c.id}
                      onPress={() => router.push({ pathname: "/conversation/[id]", params: { id: String(c.id), subject: c.subject ?? "", people: (c.participants ?? []).map((p) => p.name).join(", ") } })}
                      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? t.elevated : t.card }, i === 0 && styles.firstRow, i === convs.length - 1 && styles.lastRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator }]}
                      accessibilityRole="button"
                    >
                      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                        <View style={styles.line}>
                          {c.starred ? <Icon name="star.fill" size={11} tintColor={t.gold} /> : null}
                          <T v="subhead" numberOfLines={1} style={{ flex: 1, fontWeight: "600" }}>
                            {c.subject || "(No subject)"}
                          </T>
                          {c.last_message_at ? (
                            <T v="caption" c="tertiary">
                              {DateTime.fromISO(c.last_message_at).setZone(tz).toFormat("MMM d")}
                            </T>
                          ) : null}
                        </View>
                        <T v="footnote" c="secondary" numberOfLines={1}>
                          {(c.participants ?? []).map((p) => p.name).join(", ")}
                        </T>
                        {c.last_message ? (
                          <T v="footnote" c="tertiary" numberOfLines={1}>
                            {c.last_message}
                          </T>
                        ) : null}
                      </View>
                    </Pressable>
                  ))}
                </View>
              )
            ) : null}
          </View>
        }
        renderItem={({ item, index }) => (
          <FeedRow
            item={item}
            tz={tz}
            first={index === 0}
            last={index === shown.length - 1}
            onOpen={() => {
              if (item.unread && item.readKey) feed.markRead(item.readKey);
              item.go();
            }}
          />
        )}
        ListEmptyComponent={
          isFolder ? undefined : first ? (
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
  row: { flexDirection: "row", gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  firstRow: { borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  lastRow: { borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  line: { flexDirection: "row", alignItems: "center", gap: 6 },
  empty: { textAlign: "center", paddingVertical: 32 },
});
