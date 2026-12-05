import { useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import { Segmented } from "../../../components/segmented";
import { Backdrop } from "../../../components/wallpaper";
import { Icon } from "../../../components/icon";
import { EmptyState, Glass, Skeleton, T } from "../../../components/ui";
import { useInbox, htmlToPlain, type Thread, type Topic } from "../../../lib/inbox";
import { useStore } from "../../../lib/store";
import { shortStamp } from "../../../lib/dates";
import { inkOn, radius, type, useTheme } from "../../../lib/theme";

type Tab = "messages" | "updates";
type Item = { kind: "thread"; x: Thread } | { kind: "topic"; x: Topic };

/**
 * Inbox, like the website's: Canvas messages and class updates
 * (announcements and discussions) in one place. Unread ones lead with a
 * dot and bold sender; tap to read, reply, or join the discussion.
 */
export default function InboxScreen() {
  const t = useTheme();
  const inbox = useInbox();
  const { canvas } = useStore();
  const [tab, setTab] = useState<Tab>("messages");
  const [query, setQuery] = useState("");
  const { load } = inbox;

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const items: Item[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const hit = (...s: (string | null | undefined)[]) => !q || s.some((v) => v?.toLowerCase().includes(q));
    if (tab === "messages")
      return inbox.threads
        .filter((x) => x.workflowState !== "archived" && hit(x.subject, x.preview, x.participants.join(" "), x.course?.name))
        .map((x) => ({ kind: "thread" as const, x }));
    return inbox.topics
      .filter((x) => hit(x.title, x.authorName, x.course?.name))
      .sort((a, b) => (b.postedAt ?? "").localeCompare(a.postedAt ?? ""))
      .map((x) => ({ kind: "topic" as const, x }));
  }, [tab, inbox.threads, inbox.topics, query]);

  const first = inbox.loadedAt === 0 && inbox.loading;

  return (
    <Backdrop>
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button icon="person.crop.circle" accessibilityLabel="You" onPress={() => router.push("/you")} />
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="square.and.pencil" accessibilityLabel="New message" onPress={() => router.push("/new-message")} />
      </Stack.Toolbar>
      <Stack.Screen
        options={{
          headerSearchBarOptions: {
            placeholder: tab === "messages" ? "Search messages" : "Search updates",
            onChangeText: (e) => setQuery(e.nativeEvent.text),
            onCancelButtonPress: () => setQuery(""),
            hideWhenScrolling: true,
            textColor: t.label,
            tintColor: t.accent,
          },
        }}
      />
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        data={first ? [] : items}
        keyExtractor={(i) => i.x.id}
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={inbox.loading && inbox.loadedAt > 0} onRefresh={() => load(true).catch(() => {})} />}
        ListHeaderComponent={
          <Segmented
            style={styles.segment}
            values={[inbox.unread ? `Messages ${inbox.unread}` : "Messages", "Class updates"]}
            selectedIndex={tab === "messages" ? 0 : 1}
            onChange={(e) => setTab(e.nativeEvent.selectedSegmentIndex === 0 ? "messages" : "updates")}
            appearance={t.dark ? "dark" : "light"}
          />
        }
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => (item.kind === "thread" ? <ThreadRow th={item.x} /> : <TopicRow tp={item.x} />)}
        ListEmptyComponent={
          first ? (
            <View style={{ gap: 10 }}>
              {[0, 1, 2, 3].map((i) => (
                <Glass key={i} r={radius.lg} style={{ padding: 16, gap: 8 }}>
                  <Skeleton width="45%" />
                  <Skeleton width="80%" height={12} />
                  <Skeleton width="60%" height={12} />
                </Glass>
              ))}
            </View>
          ) : !canvas ? (
            <EmptyState symbol="tray" title="Connect Canvas to see messages" body="Messages from teachers and classmates, plus class announcements, land here." action="Connect Canvas" onAction={() => router.push("/connect-canvas")} />
          ) : query ? (
            <EmptyState symbol="magnifyingglass" title="No matches" body={`Nothing matches "${query}".`} />
          ) : tab === "messages" ? (
            <EmptyState symbol="tray" title="No messages" body="Canvas messages from teachers and classmates show up here." action="Write a message" onAction={() => router.push("/new-message")} />
          ) : (
            <EmptyState symbol="megaphone" title="No class updates" body="Announcements and discussions from your classes show up here." />
          )
        }
      />
    </Backdrop>
  );
}

function Avatar({ name, color }: { name: string; color: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <View style={[styles.avatar, { backgroundColor: color }]}>
      <Text style={[type.subhead, { color: inkOn(color), fontWeight: "700" }]}>{initials || "?"}</Text>
    </View>
  );
}

function ThreadRow({ th }: { th: Thread }) {
  const t = useTheme();
  const unread = th.workflowState === "unread";
  const last = th.messages[th.messages.length - 1];
  const who = last?.author ?? th.participants[0] ?? "Canvas";
  const preview = th.preview ?? (last ? htmlToPlain(last.body) : "");
  const files = th.messages.reduce((n, m) => n + m.attachments.length, 0);
  return (
    <Pressable onPress={() => router.push({ pathname: "/inbox/[id]", params: { id: th.id } })} accessibilityRole="button" accessibilityLabel={`${unread ? "Unread. " : ""}${who}: ${th.subject}`}>
      {({ pressed }) => (
        <Glass r={radius.lg} interactive style={[styles.row, pressed && { opacity: 0.85 }]}>
          <View>
            <Avatar name={who} color={th.course?.color ?? t.accent} />
            {unread ? <View style={[styles.unread, { backgroundColor: t.accent, borderColor: t.solid }]} /> : null}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={styles.line}>
              <T v="headline" numberOfLines={1} style={{ flex: 1, fontWeight: unread ? "700" : "600" }}>
                {who}
              </T>
              <T v="caption" c={unread ? "accent" : "tertiary"} style={{ fontWeight: unread ? "700" : "500" }}>
                {th.lastMessageAt ? shortStamp(th.lastMessageAt) : ""}
              </T>
            </View>
            <T v="subhead" numberOfLines={1} style={{ fontWeight: unread ? "600" : "500" }}>
              {th.subject || "(No subject)"}
            </T>
            <T v="footnote" c="secondary" numberOfLines={2}>
              {preview}
            </T>
            {th.course || files ? (
              <View style={[styles.line, { marginTop: 4 }]}>
                {th.course ? (
                  <>
                    <View style={[styles.dot, { backgroundColor: th.course.color }]} />
                    <T v="caption" c="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>
                      {th.course.name}
                    </T>
                  </>
                ) : null}
                {files ? (
                  <View style={styles.line}>
                    <Icon name="paperclip" size={11} tintColor={t.tertiary} />
                    <T v="caption" c="tertiary">
                      {String(files)}
                    </T>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </Glass>
      )}
    </Pressable>
  );
}

function TopicRow({ tp }: { tp: Topic }) {
  const t = useTheme();
  const color = tp.course?.color ?? t.accent;
  return (
    <Pressable onPress={() => router.push({ pathname: "/update/[id]", params: { id: tp.id } })} accessibilityRole="button" accessibilityLabel={`${tp.isAnnouncement ? "Announcement" : "Discussion"}: ${tp.title}`}>
      {({ pressed }) => (
        <Glass r={radius.lg} interactive style={[styles.row, pressed && { opacity: 0.85 }]}>
          <View style={[styles.avatar, { backgroundColor: color, borderRadius: 12 }]}>
            <Icon name={tp.isAnnouncement ? "megaphone.fill" : "bubble.left.and.bubble.right.fill"} size={17} tintColor={inkOn(color)} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={styles.line}>
              <T v="caption" c="secondary" numberOfLines={1} style={{ flex: 1, fontWeight: "600" }}>
                {[tp.course?.name, tp.isAnnouncement ? "Announcement" : "Discussion"].filter(Boolean).join("  ·  ")}
              </T>
              <T v="caption" c="tertiary">
                {tp.postedAt ? shortStamp(tp.postedAt) : ""}
              </T>
            </View>
            <T v="headline" numberOfLines={2}>
              {tp.title}
            </T>
            {tp.message ? (
              <T v="footnote" c="secondary" numberOfLines={2}>
                {htmlToPlain(tp.message)}
              </T>
            ) : null}
            {tp.authorName ? (
              <T v="caption" c="tertiary" style={{ marginTop: 2 }}>
                {tp.authorName}
              </T>
            ) : null}
          </View>
        </Glass>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 130 },
  segment: { marginBottom: 14, height: 34 },
  row: { flexDirection: "row", gap: 12, padding: 14, alignItems: "flex-start" },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  unread: { position: "absolute", top: -1, right: -1, width: 13, height: 13, borderRadius: 7, borderWidth: 2 },
  line: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
