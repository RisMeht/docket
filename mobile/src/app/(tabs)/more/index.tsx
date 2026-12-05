import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import { useEffect, useState } from "react";
import { countMissing } from "@/lib/counts";
import { Card, Glass, ListCard, PressScale, Row, SectionHeader, T } from "../../../components/ui";
import { Icon, type IconName } from "../../../components/icon";
import { useUnread } from "../../../components/header";
import { Backdrop } from "../../../components/wallpaper";
import { api } from "../../../lib/api";
import { useStore } from "../../../lib/store";
import { useRewards } from "../../../lib/rewards";
import { useTheme } from "../../../lib/theme";

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

const initials = (s: string) =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

/**
 * More, the website's /more page for phones: four tiles for the lists
 * checked most, then short grouped lists. Same labels as docketplanner.me.
 */
export default function More() {
  const t = useTheme();
  const unread = useUnread();
  const { me, canvas, assignments, tasks } = useStore();
  const { progress, balance, enabled } = useRewards();
  const [notes, setNotes] = useState<number | null>(null);
  const [requests, setRequests] = useState(0);
  useEffect(() => {
    api<{ notes: unknown[] }>("/api/notes").then((r) => setNotes(r.notes.length)).catch(() => {});
    api<{ incoming: unknown[] }>("/api/friends").then((r) => setRequests(r.incoming?.length ?? 0)).catch(() => {});
  }, []);
  const go = (path: string) => () => router.push(path as never);

  const missing = countMissing(assignments);
  const starred = assignments.filter((a) => a.starred && !a.hidden && a.status !== "completed").length + tasks.filter((k) => k.starred && !k.completed).length;
  const hidden = assignments.filter((a) => a.hidden).length;
  const name = me?.name || me?.email || "Student";
  const canvasLine = !canvas ? "Canvas not connected" : canvas.lastSyncError || canvas.lastSyncStatus === "error" || canvas.lastSyncStatus === "failed" ? "Canvas needs a fix" : canvas.lastSyncedAt ? `Canvas · ${ago(canvas.lastSyncedAt)}` : "Canvas · syncing";

  return (
    <Backdrop>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="tray" accessibilityLabel={unread ? `Inbox, ${unread} unread` : "Inbox"} onPress={() => router.push("/inbox")}>
          {unread ? <Stack.Toolbar.Badge>{String(unread)}</Stack.Toolbar.Badge> : null}
        </Stack.Toolbar.Button>
      </Stack.Toolbar>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Card onPress={go("/more/settings")}>
          <View style={styles.profile}>
            <Glass kind="chrome" r={26} tint={t.accent} style={styles.avatar}>
              <Text style={[styles.initial, { color: t.onAccent }]}>{initials(name)}</Text>
            </Glass>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="headline" numberOfLines={1}>
                {name}
              </T>
              <T v="footnote" c={canvasLine === "Canvas needs a fix" ? "red" : "secondary"} numberOfLines={1}>
                {canvasLine}
              </T>
            </View>
            <Icon name="chevron.right" size={13} weight="semibold" tintColor={t.tertiary} />
          </View>
        </Card>

        <View style={styles.tiles}>
          <Tile symbol="exclamationmark.circle" color={t.red} label="Missing" value={missing} alert={missing > 0} onPress={go("/lists?view=missing")} />
          <Tile symbol="star" color={t.orange} label="Starred" value={starred} onPress={go("/lists?view=starred")} />
          <Tile symbol="note.text" color={t.gold} label="Notes" value={notes} onPress={go("/more/notes")} />
          <Tile symbol="chart.bar" color={t.green} label="Grades" onPress={go("/grades")} />
        </View>

        {enabled ? (
          <>
            <SectionHeader title="Rewards" />
            <ListCard>
              <Row symbol="flame" tile={t.orange} title="Progress" value={progress ? `Level ${progress.level} · ${progress.streak} day streak` : null} onPress={go("/rewards")} />
              <Row symbol="trophy" tile={t.gold} title="League" onPress={go("/rewards/league")} />
              <Row symbol="person.2" tile={t.accent} title="Friends" value={requests ? `${requests} new` : null} onPress={go("/more/friends")} />
              <Row symbol="paintbrush" tile={t.purple} title="Style" value={`${balance} gems`} onPress={go("/rewards/style")} />
            </ListCard>
          </>
        ) : null}

        <SectionHeader title="Your work" />
        <ListCard>
          <Row symbol="checkmark.circle" tile={t.green} title="Done" onPress={go("/lists?view=done")} />
          <Row symbol="eye.slash" tile={"#8e8e93"} title="Hidden" value={hidden ? String(hidden) : null} onPress={go("/more/hidden")} />
          <Row symbol="chart.line.uptrend.xyaxis" tile={t.purple} title="Insights" onPress={go("/more/insights")} />
        </ListCard>

        <SectionHeader title="School" />
        <ListCard>
          <Row symbol="rectangle.on.rectangle" tile={t.green} title="Flashcards" onPress={go("/more/flashcards")} />
          <Row symbol="folder" tile={t.accent} title="My files" onPress={go("/more/files")} />
          <Row symbol="person.3" tile={t.purple} title="Groups" onPress={go("/more/workspaces")} />
        </ListCard>

        <SectionHeader title="Docket" />
        <ListCard>
          <Row symbol="paintpalette" tile={t.accent} title="Customize Docket" subtitle="Theme, effects, layout" onPress={go("/more/appearance")} />
          <Row symbol="gearshape" tile={"#8e8e93"} title="Settings" onPress={go("/more/settings")} />
          <Row symbol="gift" tile={t.red} title="Invite friends" onPress={go("/more/invite")} />
          {!enabled ? <Row symbol="sparkles" tile={t.purple} title="Rewards" value="Off" onPress={go("/rewards")} /> : null}
        </ListCard>

        <SectionHeader title="Help" />
        <ListCard>
          <Row symbol="questionmark.circle" tile={t.accent} title="Help" onPress={go("/more/help")} />
        </ListCard>
      </ScrollView>
    </Backdrop>
  );
}

function Tile({ symbol, color, label, value, alert, onPress }: { symbol: IconName; color: string; label: string; value?: number | null; alert?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <PressScale onPress={onPress} style={styles.tile} accessibilityRole="button" accessibilityLabel={value != null ? `${label}, ${value}` : label}>
      <Glass r={20} style={styles.tileInner}>
        <View style={styles.tileTop}>
          <Icon name={symbol} size={20} tintColor={color} />
          {value != null ? (
            alert ? (
              <View style={[styles.badge, { backgroundColor: t.red }]}>
                <Text style={styles.badgeText}>{value}</Text>
              </View>
            ) : (
              <T v="title3" style={{ fontWeight: "700" }}>
                {value}
              </T>
            )
          ) : null}
        </View>
        <T v="subhead" style={{ fontWeight: "600" }} numberOfLines={1}>
          {label}
        </T>
      </Glass>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60, gap: 4 },
  profile: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 52, height: 52, alignItems: "center", justifyContent: "center" },
  initial: { fontSize: 19, fontWeight: "700" },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
  tile: { width: "48.4%" },
  tileInner: { padding: 14, gap: 14, minHeight: 92 },
  tileTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 28 },
  badge: { minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 7, alignItems: "center", justifyContent: "center" },
  badgeText: { color: "#fff", fontSize: 13, fontWeight: "700" },
});
