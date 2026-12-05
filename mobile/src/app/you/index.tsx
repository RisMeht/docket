import { Alert, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import Constants from "expo-constants";
import { Bar, Card, Glass, ListCard, PressScale, Ring, Row, SectionHeader, T } from "../../components/ui";
import { Icon, type IconName } from "../../components/icon";
import { Backdrop } from "../../components/wallpaper";
import { useStore } from "../../lib/store";
import { useRewards } from "../../lib/rewards";
import { THEME_LIST, sceneId } from "../../lib/look";
import { type, useTheme } from "../../lib/theme";

/**
 * You: everything that's about you rather than your homework, the
 * website's More menu and Settings for phones. Every row opens a native
 * screen on the same account data as docketplanner.me.
 */
export default function You() {
  const t = useTheme();
  const { me, signOut, canvas, google } = useStore();
  const { progress, balance, enabled } = useRewards();
  const scene = sceneId(me?.look?.scene);
  const theme = THEME_LIST.find((x) => x.id === scene)?.name ?? scene[0].toUpperCase() + scene.slice(1);
  const mode = !me?.look || me.look.auto ? "Automatic" : me.look.theme === "dark" ? "Dark" : "Light";
  const go = (path: string) => router.push(path as never);

  return (
    <Backdrop>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="xmark" accessibilityLabel="Close" onPress={() => router.back()} />
      </Stack.Toolbar>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Card>
          <View style={styles.profile}>
            <Glass kind="chrome" r={32} tint={t.accent} style={styles.avatar}>
              <Text style={[styles.initial, { color: t.onAccent }]}>{(me?.name || me?.email || "?").slice(0, 1).toUpperCase()}</Text>
            </Glass>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="title3" numberOfLines={1} style={{ fontWeight: "700" }}>
                {me?.name || "Student"}
              </T>
              <T v="subhead" c="secondary" numberOfLines={1}>
                {me?.email}
              </T>
            </View>
          </View>
        </Card>

        {enabled && progress ? (
          <PressScale onPress={() => go("/you/rewards")} style={{ marginTop: 14 }} accessibilityLabel={`Level ${progress.level}, ${progress.levelTitle}. Opens Rewards`}>
            <Card>
              <View style={styles.level}>
                <Ring value={progress.levelProgress} size={60} stroke={7} color={t.accent}>
                  <Text style={[type.headline, type.rounded, { color: t.label }]}>{progress.level}</Text>
                </Ring>
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={styles.levelTop}>
                    <T v="headline" numberOfLines={1} style={{ flex: 1 }}>
                      {progress.levelTitle}
                    </T>
                    <Icon name="chevron.right" size={13} weight="semibold" tintColor={t.tertiary} />
                  </View>
                  <Bar value={progress.levelProgress} color={t.accent} />
                  <T v="footnote" c="secondary" style={type.num}>{`${Math.max(0, progress.levelTo - progress.earned).toLocaleString()} XP to level ${progress.level + 1}`}</T>
                </View>
              </View>
              <View style={[styles.stats, { borderTopColor: t.separator }]}>
                <Mini symbol="flame.fill" color="#ff7a1a" value={String(progress.streak)} label="day streak" />
                <Mini symbol="diamond.fill" color="#3fa8f5" value={balance.toLocaleString()} label="gems" />
                <Mini symbol="rosette" color={t.gold} value={String(progress.badges.filter((b) => b.earned).length)} label="badges" />
              </View>
            </Card>
          </PressScale>
        ) : null}

        <SectionHeader title="Rewards" />
        <ListCard inset={58}>
          <Row symbol="trophy.fill" tile="#F2A900" title="Rewards" subtitle="Level, streak, quests and badges" onPress={() => go("/you/rewards")} />
          <Row symbol="bag.fill" tile="#AF52DE" title="Shop" value={enabled ? `${balance.toLocaleString()} gems` : undefined} onPress={() => go("/you/shop")} />
          <Row symbol="tshirt.fill" tile="#FF2D55" title="Locker" subtitle="Wear what you own" onPress={() => go("/you/style")} />
          <Row symbol="medal.fill" tile="#5856D6" title="League" onPress={() => go("/you/league")} />
        </ListCard>

        <SectionHeader title="Make it yours" />
        <ListCard inset={58}>
          <Row symbol="paintbrush.fill" tile="#FF9500" title="Themes and appearance" value={`${theme}, ${mode}`} onPress={() => go("/you/appearance")} />
        </ListCard>

        <SectionHeader title="Study" />
        <ListCard inset={58}>
          <Row symbol="chart.bar.fill" tile="#34A853" title="Grades" onPress={() => go("/grades")} />
          <Row symbol="note.text" tile="#FFCC00" title="Notes" onPress={() => go("/you/notes")} />
          <Row symbol="rectangle.stack.fill" tile="#34C759" title="Flashcards" onPress={() => go("/you/flashcards")} />
          <Row symbol="timer" tile="#FF6B35" title="Focus timer" onPress={() => go("/you/focus")} />
          <Row symbol="folder.fill" tile="#5AC8FA" title="Files" onPress={() => go("/you/files")} />
          <Row symbol="list.bullet.rectangle" tile="#007AFF" title="Lists" onPress={() => go("/you/lists")} />
          <Row symbol="chart.line.uptrend.xyaxis" tile="#30B0C7" title="Insights" subtitle="Your activity and habits" onPress={() => go("/you/insights")} />
          <Row symbol="eye.slash" tile="#8E8E93" title="Hidden" onPress={() => go("/you/hidden")} />
        </ListCard>

        <SectionHeader title="People" />
        <ListCard inset={58}>
          <Row symbol="person.2.fill" tile="#007AFF" title="Friends" onPress={() => go("/you/friends")} />
          <Row symbol="person.3.fill" tile="#5856D6" title="Groups" onPress={() => go("/you/groups")} />
          <Row symbol="gift.fill" tile="#FF2D55" title="Invite classmates" subtitle="Earn gems when they join" onPress={() => go("/you/invite")} />
        </ListCard>

        <SectionHeader title="Connections" />
        <ListCard inset={58}>
          <Row symbol="graduationcap.fill" tile="#E66000" title="Canvas" value={canvas ? (canvas.lastSyncError ? "Needs attention" : "Connected") : "Not connected"} onPress={() => go("/you/canvas")} />
          <Row symbol="calendar" tile="#FF3B30" title="Calendars" value={google ? "Google connected" : undefined} onPress={() => go("/you/calendars")} />
        </ListCard>

        <SectionHeader title="Settings" />
        <ListCard inset={58}>
          <Row symbol="bell.fill" tile="#FF3B30" title="Notifications and email" onPress={() => go("/you/notifications")} />
          <Row symbol="person.fill" tile="#8E8E93" title="Account" onPress={() => go("/you/account")} />
          <Row symbol="questionmark.circle" tile="#34C759" title="Help and guide" onPress={() => go("/you/help")} />
        </ListCard>

        <View style={{ marginTop: 26 }}>
          <ListCard>
            <Row
              title="Sign out"
              destructive
              accessory="none"
              onPress={() =>
                Alert.alert("Sign out of Docket?", undefined, [
                  { text: "Cancel", style: "cancel" },
                  { text: "Sign out", style: "destructive", onPress: signOut },
                ])
              }
            />
          </ListCard>
          <T v="footnote" c="tertiary" style={{ textAlign: "center", marginTop: 10 }}>{`Docket for ${Platform.OS === "ios" ? "iPhone" : "Android"} ${Constants.expoConfig?.version ?? ""}`}</T>
        </View>
      </ScrollView>
    </Backdrop>
  );
}

function Mini({ symbol, color, value, label }: { symbol: IconName; color: string; value: string; label: string }) {
  return (
    <View style={{ flex: 1, gap: 1 }} accessible accessibilityLabel={`${value} ${label}`}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <Icon name={symbol} size={14} tintColor={color} />
        <T v="headline" style={type.rounded}>
          {value}
        </T>
      </View>
      <T v="caption" c="secondary">
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  profile: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatar: { width: 64, height: 64, alignItems: "center", justifyContent: "center" },
  initial: { fontSize: 28, fontWeight: "700" },
  level: { flexDirection: "row", alignItems: "center", gap: 14 },
  levelTop: { flexDirection: "row", alignItems: "center", gap: 6 },
  stats: { flexDirection: "row", marginTop: 14, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
