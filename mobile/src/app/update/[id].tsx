import { useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Section } from "../../components/section";
import { ListRow } from "../../components/list-row";
import { Empty } from "../../components/empty";
import { useInbox } from "../../lib/inbox";
import { parseInstructions } from "../../lib/html";
import { type, useTheme } from "../../lib/theme";

const stamp = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

/** A teacher's announcement, as a sheet. */
export default function UpdateSheet() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const topic = useInbox().topics.find((x) => x.id === id);
  const doc = useMemo(() => parseInstructions(topic?.message), [topic?.message]);
  if (!topic) return <Empty symbol="megaphone.fill" title="Update not found" />;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.classLine}>
        <View style={[styles.dot, { backgroundColor: topic.course.color }]} />
        <Text style={[type.subhead, { color: t.secondary, fontWeight: "600" }]}>{topic.course.name}</Text>
      </View>
      <Text style={[type.title2, { color: t.label, marginTop: 6 }]}>{topic.title}</Text>
      <Text style={[type.callout, { color: t.secondary, marginTop: 6 }]}>
        {[topic.authorName, topic.postedAt ? stamp.format(new Date(topic.postedAt)) : null].filter(Boolean).join(" · ")}
      </Text>
      <View style={{ gap: 10, marginTop: 20 }}>
        {doc.blocks.map((b, i) =>
          b.kind === "h" ? (
            <Text key={i} style={[type.headline, { color: t.label, marginTop: 6 }]}>
              {b.text}
            </Text>
          ) : (
            <Text key={i} selectable style={[type.body, { color: t.label, lineHeight: 24 }]}>
              {b.kind === "li" ? `•  ${b.text}` : b.text}
            </Text>
          ),
        )}
      </View>
      <View style={{ marginHorizontal: -16 }}>
        <Section title={doc.links.length ? "Links and files" : undefined}>
          {doc.links.map((l) => (
            <ListRow key={l.url} symbol="link" tile="#8E8E93" label={l.label} accessory="external" onPress={() => WebBrowser.openBrowserAsync(l.url)} />
          ))}
        </Section>
        <Section>
          {topic.htmlUrl ? <ListRow symbol="safari.fill" tile="#E66000" label="Open in Canvas" accessory="external" onPress={() => WebBrowser.openBrowserAsync(topic.htmlUrl!)} /> : null}
        </Section>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 48 },
  classLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
