import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Segmented } from "../../../components/segmented";
import { TabToolbar } from "../../../components/tab-toolbar";
import { Empty } from "../../../components/empty";
import { useInbox, htmlToPlain, type Thread, type Topic } from "../../../lib/inbox";
import { shortStamp } from "../../../lib/dates";
import { type, useTheme } from "../../../lib/theme";
import { Backdrop } from "../../../components/wallpaper";

type Tab = "messages" | "updates";

export default function InboxScreen() {
  const t = useTheme();
  const inbox = useInbox();
  const [tab, setTab] = useState<Tab>("messages");
  const { load } = inbox;

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const items: (Thread | Topic)[] = tab === "messages" ? inbox.threads.filter((x) => x.workflowState !== "archived") : inbox.topics;

  return (
    <Backdrop>
      <FlatList
       
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: 120 }}
        data={items}
        keyExtractor={(x) => x.id}
        refreshControl={<RefreshControl refreshing={inbox.loading && inbox.loadedAt > 0} onRefresh={() => load(true).catch(() => {})} />}
        ListHeaderComponent={
          <>
            <TabToolbar />
            <Segmented
              style={styles.segment}
              values={["Messages", "Class updates"]}
              selectedIndex={tab === "messages" ? 0 : 1}
              onChange={(e) => {
                Haptics.selectionAsync();
                setTab(e.nativeEvent.selectedSegmentIndex === 0 ? "messages" : "updates");
              }}
            />
          </>
        }
        ListEmptyComponent={
          inbox.loadedAt === 0 && inbox.loading ? (
            <ActivityIndicator style={{ marginTop: 48 }} accessibilityLabel="Loading your inbox" />
          ) : inbox.loadedAt === 0 ? (
            <Empty symbol="tray" title="Couldn't load your inbox" body="Check your connection, then pull down to try again." />
          ) : tab === "messages" ? (
            <Empty symbol="tray" title="No messages" body="Messages from your teachers in Canvas show up here." />
          ) : (
            <Empty symbol="megaphone.fill" title="No class updates" body="Announcements your teachers post show up here." />
          )
        }
        renderItem={({ item, index }) => {
          const first = index === 0;
          const last = index === items.length - 1;
          return (
            <View style={[styles.cell, { backgroundColor: t.card, borderColor: t.cardBorder }, first && styles.top, last && styles.bottom]}>
              {!first ? <View style={[styles.sep, { backgroundColor: t.separator }]} /> : null}
              {"subject" in item ? <ThreadRow th={item} /> : <TopicRow topic={item} />}
            </View>
          );
        }}
      />
    </Backdrop>
  );
}

function ThreadRow({ th }: { th: Thread }) {
  const t = useTheme();
  const unread = th.workflowState === "unread";
  const who = th.participants.slice(0, 3).join(", ") || th.contextName || "Canvas";
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/inbox/[id]", params: { id: th.id } })}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.cardPressed }]}
    >
      <View style={[styles.unread, { backgroundColor: unread ? t.accent : "transparent" }]} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.topLine}>
          <Text numberOfLines={1} style={[type.headline, { color: t.label, flex: 1 }]}>
            {who}
          </Text>
          {th.lastMessageAt ? <Text style={[type.subhead, { color: t.secondary }]}>{shortStamp(th.lastMessageAt)}</Text> : null}
        </View>
        <Text numberOfLines={1} style={[type.subhead, { color: t.label }]}>
          {th.subject || "(No subject)"}
        </Text>
        <Text numberOfLines={2} style={[type.subhead, { color: t.secondary }]}>
          {th.preview ?? ""}
        </Text>
      </View>
    </Pressable>
  );
}

function TopicRow({ topic }: { topic: Topic }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/update/[id]", params: { id: topic.id } })}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.cardPressed }]}
    >
      <View style={[styles.unread, { backgroundColor: topic.course.color }]} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.topLine}>
          <Text numberOfLines={1} style={[type.subhead, { color: t.secondary, fontWeight: "600", flex: 1 }]}>
            {topic.course.name}
          </Text>
          {topic.postedAt ? <Text style={[type.subhead, { color: t.secondary }]}>{shortStamp(topic.postedAt)}</Text> : null}
        </View>
        <Text numberOfLines={2} style={[type.headline, { color: t.label }]}>
          {topic.title}
        </Text>
        <Text numberOfLines={2} style={[type.subhead, { color: t.secondary }]}>
          {htmlToPlain(topic.message ?? "").replace(/\s+/g, " ")}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  segment: { marginHorizontal: 16, marginTop: 4, marginBottom: 16, height: 34 },
  cell: { marginHorizontal: 16, overflow: "hidden", borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth },
  top: { borderTopLeftRadius: 26, borderTopRightRadius: 26, borderCurve: "continuous", borderTopWidth: StyleSheet.hairlineWidth },
  bottom: { borderBottomLeftRadius: 26, borderBottomRightRadius: 26, borderCurve: "continuous", borderBottomWidth: StyleSheet.hairlineWidth },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 34 },
  row: { flexDirection: "row", gap: 10, paddingLeft: 12, paddingRight: 16, paddingVertical: 12 },
  unread: { width: 10, height: 10, borderRadius: 5, marginTop: 6 },
  topLine: { flexDirection: "row", alignItems: "baseline", gap: 8 },
});
