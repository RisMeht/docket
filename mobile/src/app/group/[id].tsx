import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { DateTime } from "luxon";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../components/wallpaper";
import { Icon, type IconName } from "../../components/icon";
import { RichText } from "../../components/rich-text";
import { GlassButton, Skeleton } from "../../components/ui";
import { useCanvas } from "../../lib/canvas";
import { openCanvasFile, openTeacherLink } from "../../lib/links";
import { mix, radius, type, useTheme } from "../../lib/theme";

type Person = { id: number; name?: string; display_name?: string; short_name?: string; avatar_url?: string | null; avatar_image_url?: string | null };
type Group = { id: number; name: string; description?: string | null; members_count?: number; leader?: Person | null };
type Topic = { id: number; title: string; unread_count?: number; discussion_subentry_count?: number };
type WikiPage = { url: string; title: string; updated_at?: string; body?: string | null };
type CFile = { id: number; display_name: string; size?: number | null; updated_at?: string };
type Tab = "people" | "announcements" | "discussions" | "pages" | "files";

const nameOf = (p: Person) => p.name ?? p.display_name ?? p.short_name ?? "Someone";
const photoOf = (p: Person) => {
  const url = p.avatar_url ?? p.avatar_image_url;
  return url && !/avatar-50\.png|images\/messages\/avatar/.test(url) ? url : null;
};

/** A Canvas group, live (the website's GroupDialog): who's in it and who
 * leads it, its announcements, discussions, pages and files, and a message
 * to the whole group. */
export default function GroupScreen() {
  const t = useTheme();
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const [tab, setTab] = useState<Tab>("people");
  const [page, setPage] = useState<string | null>(null);
  const detail = useCanvas<Group>(`/groups/${id}`);
  const members = useCanvas<Person[]>(tab === "people" ? `/groups/${id}/users` : null, { per_page: "100", "include[]": "avatar_url" }, { all: true });
  const topics = useCanvas<Topic[]>(tab === "discussions" ? `/groups/${id}/discussion_topics` : null, { per_page: "50" });
  const announcements = useCanvas<Topic[]>(tab === "announcements" ? `/groups/${id}/discussion_topics` : null, { per_page: "50", only_announcements: "true" });
  const pages = useCanvas<WikiPage[]>(tab === "pages" && !page ? `/groups/${id}/pages` : null, { per_page: "50", sort: "updated_at", order: "desc" });
  const one = useCanvas<WikiPage>(tab === "pages" && page ? `/groups/${id}/pages/${page}` : null);
  const files = useCanvas<CFile[]>(tab === "files" ? `/groups/${id}/files` : null, { per_page: "100", sort: "updated_at", order: "desc" });
  const g = detail.data;
  const leader = g?.leader ?? null;
  const people = [...(members.data ?? [])].sort((a, b) => Number(b.id === leader?.id) - Number(a.id === leader?.id) || nameOf(a).localeCompare(nameOf(b)));
  const title = g?.name ?? name ?? "Group";
  const openTopic = (x: Topic, announcement?: boolean) => router.push({ pathname: "/discussion", params: { kind: "groups", cid: id, topic: String(x.id), ...(announcement ? { announcement: "1" } : {}) } });

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: t.label }]}>{title}</Text>
        <View style={styles.metaRow}>
          <Text style={[type.footnote, { color: t.secondary, flexShrink: 1 }]}>{[`${g?.members_count ?? 0} members`, leader ? `Led by ${nameOf(leader)}` : null].filter(Boolean).join(" · ")}</Text>
          <GlassButton small symbol="envelope.fill" title="Message group" onPress={() => router.push({ pathname: "/new-topic", params: { kind: "groups", cid: id, group: id, name: title } })} />
        </View>
        {g?.description ? (
          <Text numberOfLines={2} style={[type.footnote, { color: t.tertiary }]}>
            {g.description}
          </Text>
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {(["people", "announcements", "discussions", "pages", "files"] as const).map((x) => (
            <Pressable
              key={x}
              onPress={() => {
                Haptics.selectionAsync();
                setTab(x);
                setPage(null);
              }}
              style={[styles.tab, tab === x && { backgroundColor: mix(t.accent, "transparent", 0.16) }]}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === x }}
            >
              <Text style={[type.footnote, { color: tab === x ? t.accent : t.secondary, fontWeight: "600" }]}>{x[0].toUpperCase() + x.slice(1)}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={[styles.panel, { backgroundColor: t.card, borderColor: t.separator }]}>
          {tab === "people" ? (
            members.loading ? (
              <Loading />
            ) : !people.length ? (
              <Empty text={"Canvas didn't share who is in this group."} />
            ) : (
              people.map((m) => (
                <View key={m.id} style={styles.row}>
                  {photoOf(m) ? (
                    <Image source={{ uri: photoOf(m)! }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, { backgroundColor: t.fill, alignItems: "center", justifyContent: "center" }]}>
                      <Text style={[type.footnote, { color: t.secondary, fontWeight: "700" }]}>{nameOf(m).slice(0, 1)}</Text>
                    </View>
                  )}
                  <Text numberOfLines={1} style={[type.subhead, { color: t.label, flex: 1 }]}>
                    {nameOf(m)}
                  </Text>
                  {m.id === leader?.id ? (
                    <View style={[styles.leader, { backgroundColor: mix(t.accent, "transparent", 0.16) }]}>
                      <Icon name="crown.fill" size={10} tintColor={t.accent} />
                      <Text style={[type.caption, { color: t.accent, fontWeight: "700" }]}>Leader</Text>
                    </View>
                  ) : null}
                </View>
              ))
            )
          ) : tab === "announcements" ? (
            <Topics list={announcements} empty="No group announcements yet." icon="megaphone" onOpen={(x) => openTopic(x, true)} />
          ) : tab === "discussions" ? (
            <>
              <Pressable onPress={() => router.push({ pathname: "/new-topic", params: { kind: "groups", cid: id } })} style={[styles.newBtn, { backgroundColor: t.fill }]} accessibilityRole="button">
                <Icon name="plus" size={12} weight="bold" tintColor={t.accent} />
                <Text style={[type.footnote, { color: t.accent, fontWeight: "700" }]}>New</Text>
              </Pressable>
              <Topics list={topics} empty="No group discussions yet. Start one for your group." icon="bubble.left.and.bubble.right" onOpen={(x) => openTopic(x)} />
            </>
          ) : tab === "pages" ? (
            page ? (
              <View style={{ gap: 10 }}>
                <Pressable onPress={() => setPage(null)} hitSlop={8} style={{ alignSelf: "flex-start" }}>
                  <Text style={[type.footnote, { color: t.accent, fontWeight: "600" }]}>← All pages</Text>
                </Pressable>
                {one.loading ? (
                  <Loading />
                ) : (
                  <>
                    <Text style={[type.headline, { color: t.label }]}>{one.data?.title}</Text>
                    {one.data?.body ? <RichText html={one.data.body} onLink={openTeacherLink} /> : <Text style={[type.subhead, { color: t.secondary }]}>This page is empty.</Text>}
                  </>
                )}
              </View>
            ) : pages.loading ? (
              <Loading />
            ) : !(pages.data ?? []).length ? (
              <Empty text="No group pages yet." />
            ) : (
              (pages.data ?? []).map((p) => (
                <Pressable key={p.url} onPress={() => setPage(p.url)} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
                  <Icon name="doc.text" size={15} tintColor={t.accent} />
                  <Text numberOfLines={1} style={[type.subhead, { color: t.label, flex: 1, fontWeight: "500" }]}>
                    {p.title}
                  </Text>
                  {p.updated_at ? <Text style={[type.caption, { color: t.tertiary }]}>{DateTime.fromISO(p.updated_at).toFormat("LLL d")}</Text> : null}
                </Pressable>
              ))
            )
          ) : files.loading ? (
            <Loading />
          ) : !(files.data ?? []).length ? (
            <Empty text="No files in this group yet." />
          ) : (
            (files.data ?? []).map((f) => (
              <Pressable key={f.id} onPress={() => openCanvasFile(String(f.id))} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
                <Icon name="doc.fill" size={15} tintColor={t.accent} />
                <Text numberOfLines={1} style={[type.subhead, { color: t.label, flex: 1, fontWeight: "500" }]}>
                  {f.display_name}
                </Text>
                {f.updated_at ? <Text style={[type.caption, { color: t.tertiary }]}>{DateTime.fromISO(f.updated_at).toFormat("LLL d")}</Text> : null}
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>
    </Backdrop>
  );
}

function Topics({ list, empty, icon, onOpen }: { list: { data?: Topic[]; loading: boolean }; empty: string; icon: IconName; onOpen: (x: Topic) => void }) {
  const t = useTheme();
  if (list.loading) return <Loading />;
  if (!(list.data ?? []).length) return <Empty text={empty} />;
  return (
    <>
      {(list.data ?? []).map((x) => (
        <Pressable key={x.id} onPress={() => onOpen(x)} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
          <Icon name={icon} size={15} tintColor={t.accent} />
          <Text numberOfLines={1} style={[type.subhead, { color: t.label, flex: 1, fontWeight: "500" }]}>
            {x.title}
          </Text>
          {x.unread_count ? <Text style={[styles.count, { backgroundColor: t.accent, color: t.onAccent }]}>{x.unread_count}</Text> : null}
          <Text style={[type.caption, { color: t.tertiary }]}>{x.discussion_subentry_count ?? 0}</Text>
        </Pressable>
      ))}
    </>
  );
}

function Loading() {
  return (
    <View style={{ gap: 10, paddingVertical: 6 }}>
      <Skeleton width="70%" />
      <Skeleton width="55%" />
    </View>
  );
}

function Empty({ text }: { text: string }) {
  const t = useTheme();
  return <Text style={[type.subhead, { color: t.secondary, textAlign: "center", paddingVertical: 24 }]}>{text}</Text>;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 80, gap: 10 },
  title: { fontSize: 26, fontWeight: "700", letterSpacing: -0.6 },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" },
  tabs: { gap: 4, paddingVertical: 6 },
  tab: { paddingHorizontal: 14, height: 32, borderRadius: 16, justifyContent: "center" },
  panel: { borderRadius: radius.xl, borderCurve: "continuous", borderWidth: StyleSheet.hairlineWidth, padding: 12, gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 6, paddingVertical: 10 },
  avatar: { width: 32, height: 32, borderRadius: 16 },
  leader: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  newBtn: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-end", paddingHorizontal: 12, height: 28, borderRadius: 14, marginBottom: 4 },
  count: { fontSize: 11, fontWeight: "700", borderRadius: 999, overflow: "hidden", paddingHorizontal: 6, paddingVertical: 1 },
});
