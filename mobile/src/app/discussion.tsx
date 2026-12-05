import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { DateTime } from "luxon";
import { Backdrop } from "../components/wallpaper";
import { RichText } from "../components/rich-text";
import { Skeleton } from "../components/ui";
import { LiveThread } from "../components/live-thread";
import { useCanvas } from "../lib/canvas";
import { openTeacherLink } from "../lib/links";
import { type, useTheme } from "../lib/theme";

type Topic = { id: number; title: string; message?: string | null; posted_at?: string | null; author?: { display_name?: string } | null; user_name?: string | null };

/** One Canvas discussion or group announcement, live (the website's
 * TopicDialog): the post, then the whole thread with replies. */
export default function Discussion() {
  const t = useTheme();
  const { kind, cid, topic, announcement } = useLocalSearchParams<{ kind: "courses" | "groups"; cid: string; topic: string; announcement?: string }>();
  const { data, loading } = useCanvas<Topic>(`/${kind}/${cid}/discussion_topics/${topic}`);
  const who = [data?.author?.display_name ?? data?.user_name, data?.posted_at && DateTime.fromISO(data.posted_at).toFormat("LLL d, h:mm a")].filter(Boolean).join(" · ");
  return (
    <Backdrop>
      <Stack.Screen options={{ title: "" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} keyboardDismissMode="interactive">
        {loading && !data ? (
          <View style={{ gap: 10 }}>
            <Skeleton width="70%" height={22} />
            <Skeleton width="40%" />
            <Skeleton width="100%" />
            <Skeleton width="86%" />
          </View>
        ) : (
          <>
            <Text style={[styles.title, { color: t.label }]} selectable>
              {data?.title ?? "Discussion"}
            </Text>
            {who ? <Text style={[type.footnote, { color: t.secondary, marginTop: 6 }]}>{who}</Text> : null}
            {data?.message ? (
              <View style={{ marginTop: 16 }}>
                <RichText html={data.message} onLink={openTeacherLink} />
              </View>
            ) : null}
          </>
        )}
        <LiveThread context={{ kind: kind === "groups" ? "groups" : "courses", canvasId: cid }} topicId={topic} isAnnouncement={announcement === "1"} />
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 80 },
  title: { fontSize: 24, fontWeight: "700", letterSpacing: -0.5, lineHeight: 29 },
});
