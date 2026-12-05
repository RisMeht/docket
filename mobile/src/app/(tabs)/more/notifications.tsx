import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Switch, View } from "react-native";
import { Stack } from "expo-router";
import { Backdrop } from "../../../components/wallpaper";
import { Card, SectionHeader, Skeleton, T } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useStore } from "../../../lib/store";
import { useTheme } from "../../../lib/theme";

type Prefs = { grades: boolean; comments: boolean; newWork: boolean; dueChanges: boolean; announcements: boolean; messages: boolean; reminders: boolean; quietStart: number | null; quietEnd: number | null };
const ITEMS: { key: keyof Prefs; title: string; sub: string }[] = [
  { key: "reminders", title: "Reminders", sub: "The reminders you set on tasks and assignments" },
  { key: "newWork", title: "New assignments", sub: "When a teacher posts something new" },
  { key: "dueChanges", title: "Due date changes", sub: "When a due date moves" },
  { key: "grades", title: "Grades", sub: "When something is graded" },
  { key: "comments", title: "Teacher comments", sub: "Feedback on your work" },
  { key: "announcements", title: "Announcements", sub: "From your classes" },
  { key: "messages", title: "Messages", sub: "Canvas inbox" },
];

/** Notifications and email, the same switches as the website's Settings. */
export default function Notifications() {
  const t = useTheme();
  const { me, refresh } = useStore();
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [email, setEmail] = useState({ on: me?.emailNotificationsEnabled ?? true, weekly: me?.weeklySummaryEnabled ?? true });
  useEffect(() => {
    api<{ prefs: Prefs }>("/api/user/notify-prefs").then((r) => setPrefs(r.prefs)).catch(() => {});
  }, []);

  const set = (key: keyof Prefs, v: boolean) => {
    const before = prefs;
    setPrefs((p) => (p ? { ...p, [key]: v } : p));
    api("/api/user/notify-prefs", { method: "PATCH", json: { [key]: v } }).catch(() => setPrefs(before));
  };
  const setMail = (k: "emailNotificationsEnabled" | "weeklySummaryEnabled", v: boolean) => {
    setEmail((e) => (k === "emailNotificationsEnabled" ? { ...e, on: v } : { ...e, weekly: v }));
    api("/api/user", { method: "PATCH", json: { [k]: v } }).then(() => refresh()).catch(() => {});
  };

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Notifications" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <SectionHeader title="Push notifications" />
        <Card pad={0}>
          {prefs ? ITEMS.map((i, k) => <Line key={i.key} first={k === 0} title={i.title} sub={i.sub} value={!!prefs[i.key]} onChange={(v) => set(i.key, v)} />) : <View style={{ padding: 16, gap: 12 }}><Skeleton width="60%" /><Skeleton width="50%" /></View>}
        </Card>
        <SectionHeader title="Email" style={{ marginTop: 22 }} />
        <Card pad={0}>
          <Line first title="Email notifications" sub="Due soon and missing work" value={email.on} onChange={(v) => setMail("emailNotificationsEnabled", v)} />
          <Line title="Weekly summary" sub="Sunday: your week ahead" value={email.weekly} onChange={(v) => setMail("weeklySummaryEnabled", v)} />
        </Card>
      </ScrollView>
    </Backdrop>
  );
}

function Line({ title, sub, value, onChange, first }: { title: string; sub?: string; value: boolean; onChange: (v: boolean) => void; first?: boolean }) {
  const t = useTheme();
  return (
    <View style={[styles.line, !first && { borderTopColor: t.separator, borderTopWidth: StyleSheet.hairlineWidth }]}>
      <View style={{ flex: 1 }}>
        <T v="body">{title}</T>
        {sub ? <T v="caption" c="secondary">{sub}</T> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: t.accent }} accessibilityLabel={title} />
    </View>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  line: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10, minHeight: 56 },
});
