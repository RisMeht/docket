import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { DateTime } from "luxon";
import { Icon } from "./icon";
import { Skeleton } from "./ui";
import { openLink } from "./rich-text";
import { canvasWrite, useCanvas } from "../lib/canvas";
import { radius, type, useTheme } from "../lib/theme";

type Topic = { id: number; title: string; posted_at?: string | null; last_reply_at?: string | null; discussion_subentry_count?: number; unread_count?: number; locked?: boolean; pinned?: boolean; author?: { display_name?: string } | null; user_name?: string | null; assignment?: { points_possible?: number | null } | null };
type Conference = { id: number; title: string; started_at?: string | null; ended_at?: string | null };
type Collab = { id: number; title: string; url?: string | null; user_name?: string | null; updated_at?: string };
type Person = { name?: string; display_name?: string; short_name?: string };
export type Group = { id: number; name: string; members_count?: number; course_id?: number | null; leader?: Person | null };

const nameOf = (p: Person) => p.name ?? p.display_name ?? p.short_name ?? "Someone";

/** Every Canvas group the student is in, from all classes. */
export function useMyGroups() {
  return useCanvas<Group[]>("/users/self/groups", { per_page: "100" }, { all: true });
}

function Title({ children, action }: { children: string; action?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={styles.title}>
      <Text style={[type.footnote, styles.pill, { color: t.secondary, backgroundColor: t.fill }]}>{children}</Text>
      <View style={{ flex: 1 }} />
      {action}
    </View>
  );
}

/** A class's Discuss tab (the website's DiscussHub): discussions, live
 * sessions you can join, and shared documents, all live from Canvas. */
export function DiscussHub({ courseCanvasId, tz }: { courseCanvasId: string; tz: string }) {
  const t = useTheme();
  const topics = useCanvas<Topic[]>(`/courses/${courseCanvasId}/discussion_topics`, { per_page: "50" }, { all: true });
  const conferences = useCanvas<{ conferences?: Conference[] } | Conference[]>(`/courses/${courseCanvasId}/conferences`);
  const collabs = useCanvas<Collab[]>(`/courses/${courseCanvasId}/collaborations`);
  const sessions = Array.isArray(conferences.data) ? conferences.data : (conferences.data?.conferences ?? []);
  const docs = Array.isArray(collabs.data) ? collabs.data : [];
  const list = [...(topics.data ?? [])].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (b.last_reply_at ?? b.posted_at ?? "").localeCompare(a.last_reply_at ?? a.posted_at ?? ""));

  const join = async (c: Conference) => {
    try {
      const out = await canvasWrite<{ url?: string }>("POST", `/courses/${courseCanvasId}/conferences/${c.id}/join`);
      if (out?.url) openLink(out.url);
      else Alert.alert("Couldn't get a link to join.");
    } catch (e) {
      Alert.alert("Couldn't join", e instanceof Error ? e.message : "Try again.");
    }
  };

  return (
    <View style={{ gap: 20 }}>
      <View>
        <Title
          action={
            <Pressable onPress={() => router.push({ pathname: "/new-topic", params: { kind: "courses", cid: courseCanvasId } })} style={[styles.newBtn, { backgroundColor: t.card, borderColor: t.separator }]} accessibilityRole="button" accessibilityLabel="New discussion">
              <Icon name="plus" size={11} weight="bold" tintColor={t.accent} />
              <Text style={[type.footnote, { color: t.accent, fontWeight: "700" }]}>New</Text>
            </Pressable>
          }
        >
          Discussions
        </Title>
        <View style={[styles.card, { backgroundColor: t.card, borderColor: t.separator }]}>
          {topics.loading ? (
            <View style={{ padding: 16, gap: 10 }}>
              <Skeleton width="70%" />
              <Skeleton width="50%" />
            </View>
          ) : topics.error ? (
            <Text style={[type.subhead, styles.empty, { color: t.secondary }]}>Discussions need a Canvas token connection.</Text>
          ) : !list.length ? (
            <Text style={[type.subhead, styles.empty, { color: t.secondary }]}>No discussions in this class yet.</Text>
          ) : (
            list.map((x, i) => (
              <Pressable
                key={x.id}
                onPress={() => router.push({ pathname: "/discussion", params: { kind: "courses", cid: courseCanvasId, topic: String(x.id) } })}
                style={({ pressed }) => [styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator }, pressed && { backgroundColor: t.fill }]}
                accessibilityRole="button"
              >
                <Icon name={x.locked ? "lock.fill" : "bubble.left.and.bubble.right"} size={15} tintColor={t.accent} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text numberOfLines={1} style={[type.subhead, { color: t.label, fontWeight: "600", flexShrink: 1 }]}>
                      {x.title}
                    </Text>
                    {x.unread_count ? <Text style={[styles.count, { backgroundColor: t.accent, color: t.onAccent }]}>{x.unread_count}</Text> : null}
                  </View>
                  <Text numberOfLines={1} style={[type.caption, { color: t.tertiary }]}>
                    {[x.author?.display_name ?? x.user_name, `${x.discussion_subentry_count ?? 0} replies`, x.last_reply_at ? `active ${DateTime.fromISO(x.last_reply_at).setZone(tz).toRelative()}` : null, x.assignment?.points_possible ? `${x.assignment.points_possible} pts` : null].filter(Boolean).join(" · ")}
                  </Text>
                </View>
              </Pressable>
            ))
          )}
        </View>
      </View>

      {sessions.length ? (
        <View>
          <Title>Live sessions</Title>
          <View style={[styles.card, { backgroundColor: t.card, borderColor: t.separator }]}>
            {sessions.map((c, i) => (
              <View key={c.id} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator }]}>
                <Icon name="video.fill" size={15} tintColor={t.secondary} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={[type.subhead, { color: t.label, fontWeight: "600" }]}>
                    {c.title}
                  </Text>
                  <Text style={[type.caption, { color: t.tertiary }]}>{c.started_at && !c.ended_at ? "Live now" : c.started_at ? `Last held ${DateTime.fromISO(c.started_at).setZone(tz).toFormat("MMM d")}` : "Not started"}</Text>
                </View>
                {c.started_at && !c.ended_at ? (
                  <Pressable onPress={() => join(c)} style={[styles.join, { backgroundColor: t.accent }]}>
                    <Text style={[type.footnote, { color: t.onAccent, fontWeight: "700" }]}>Join</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {docs.length ? (
        <View>
          <Title>Shared documents</Title>
          <View style={[styles.card, { backgroundColor: t.card, borderColor: t.separator }]}>
            {docs.map((d, i) => (
              <Pressable key={d.id} onPress={() => d.url && openLink(d.url)} style={({ pressed }) => [styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator }, pressed && { backgroundColor: t.fill }]}>
                <Icon name="doc.text" size={15} tintColor={t.secondary} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={[type.subhead, { color: t.label, fontWeight: "600" }]}>
                    {d.title}
                  </Text>
                  <Text numberOfLines={1} style={[type.caption, { color: t.tertiary }]}>
                    {[d.user_name, d.updated_at && `updated ${DateTime.fromISO(d.updated_at).setZone(tz).toRelative()}`].filter(Boolean).join(" · ")}
                  </Text>
                </View>
                <Icon name="arrow.up.right" size={12} tintColor={t.tertiary} />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** A class's Groups tab (the website's CourseGroups). */
export function CourseGroups({ courseCanvasId, groups }: { courseCanvasId: string; groups: ReturnType<typeof useMyGroups> }) {
  const t = useTheme();
  const mine = (groups.data ?? []).filter((g) => String(g.course_id) === courseCanvasId).sort((a, b) => a.name.localeCompare(b.name));
  if (groups.loading)
    return (
      <View style={[styles.card, { backgroundColor: t.card, borderColor: t.separator, padding: 16, gap: 10 }]}>
        <Skeleton width="60%" />
        <Skeleton width="40%" />
      </View>
    );
  if (groups.status === 409 || groups.error) return <Text style={[type.subhead, styles.note, { color: t.secondary, backgroundColor: t.platter }]}>Groups need a Canvas token connection.</Text>;
  if (!mine.length) return <Text style={[type.subhead, styles.note, { color: t.secondary, backgroundColor: t.platter }]}>{"You aren't in a group in this class yet. When your teacher puts you in one, it shows up here."}</Text>;
  return (
    <View style={{ gap: 10 }}>
      {mine.map((g) => (
        <Pressable key={g.id} onPress={() => router.push({ pathname: "/group/[id]", params: { id: String(g.id), name: g.name } })} style={({ pressed }) => [styles.groupCard, { backgroundColor: t.card, borderColor: t.separator, transform: [{ scale: pressed ? 0.98 : 1 }] }]} accessibilityRole="button">
          <Icon name="person.3.fill" size={20} tintColor={t.accent} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={[type.headline, { color: t.label }]}>
              {g.name}
            </Text>
            <Text numberOfLines={1} style={[type.caption, { color: t.tertiary }]}>
              {[`${g.members_count ?? 0} members`, g.leader ? `Led by ${nameOf(g.leader).split(/\s+/)[0]}` : null].filter(Boolean).join(" · ")}
            </Text>
          </View>
          <Icon name="chevron.right" size={12} tintColor={t.tertiary} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4, paddingBottom: 8 },
  pill: { fontWeight: "600", borderRadius: 999, overflow: "hidden", paddingHorizontal: 12, paddingVertical: 4 },
  newBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, height: 28, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
  card: { borderRadius: radius.xl, borderCurve: "continuous", borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  empty: { textAlign: "center", paddingVertical: 28, paddingHorizontal: 16 },
  count: { fontSize: 11, fontWeight: "700", borderRadius: 999, overflow: "hidden", paddingHorizontal: 6, paddingVertical: 1 },
  join: { height: 30, borderRadius: 15, paddingHorizontal: 16, justifyContent: "center" },
  note: { borderRadius: 14, overflow: "hidden", paddingHorizontal: 16, paddingVertical: 12 },
  groupCard: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: radius.xl, borderCurve: "continuous", borderWidth: StyleSheet.hairlineWidth },
});
