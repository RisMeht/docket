import { Alert, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Constants from "expo-constants";
import { Bar, Card, ListCard, PressScale, Ring, Row, SectionHeader } from "../../components/ui";
import { Icon } from "../../components/icon";
import { CloseButton } from "../../components/header";
import { Backdrop } from "../../components/wallpaper";
import { useStore } from "../../lib/store";
import { useRewards } from "../../lib/rewards";
import { openWeb } from "../../lib/web";
import { sceneId } from "../../lib/look";
import { THEME_NAMES } from "../../lib/themes";
import { type, useTheme } from "../../lib/theme";

/** You: your progress, your look, your connections, and everything else. */
export default function You() {
  const t = useTheme();
  const { me, signOut, canvas, google } = useStore();
  const { progress, balance, enabled } = useRewards();
  const theme = THEME_NAMES[sceneId(me?.look?.scene)] ?? "Custom";
  const mode = !me?.look || me.look.auto ? "Automatic" : me.look.theme === "dark" ? "Dark" : "Light";

  return (
    <Backdrop>
      <CloseButton />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Card>
          <View style={styles.profile}>
            <View style={[styles.avatar, { backgroundColor: t.accent }]}>
              <Text style={[styles.initial, { color: t.onAccent }]}>{(me?.name || me?.email || "?").slice(0, 1).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text numberOfLines={1} style={[type.title3, { color: t.label }]}>
                {me?.name || "Student"}
              </Text>
              <Text numberOfLines={1} style={[type.subhead, { color: t.secondary }]}>
                {me?.email}
              </Text>
            </View>
          </View>
        </Card>

        {enabled && progress ? (
          <PressScale onPress={() => router.push("/you/rewards")} style={styles.gap} accessibilityLabel={`Level ${progress.level}, ${progress.levelTitle}. Opens Rewards`}>
            <Card>
              <View style={styles.level}>
                <Ring size={60} stroke={7} progress={progress.levelProgress} color={t.accent}>
                  <Text style={[type.headline, type.rounded, { color: t.label }]}>{progress.level}</Text>
                </Ring>
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={styles.levelTop}>
                    <Text style={[type.headline, { color: t.label, flex: 1 }]} numberOfLines={1}>
                      {progress.levelTitle}
                    </Text>
                    <Icon name="chevron.right" size={13} weight="semibold" tintColor={t.tertiary} />
                  </View>
                  <Bar progress={progress.levelProgress} color={t.accent} />
                  <Text style={[type.footnote, type.num, { color: t.secondary }]}>{`${Math.max(0, progress.levelTo - progress.earned).toLocaleString()} XP to level ${progress.level + 1}`}</Text>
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

        <View style={styles.section}>
          <SectionHeader title="Make it yours" />
          <ListCard inset={58}>
            <Row symbol="paintbrush.fill" tile="#FF9500" title="Themes and appearance" detail={`${theme}, ${mode}`} onPress={() => router.push("/you/appearance")} />
          </ListCard>
        </View>

        <View style={styles.section}>
          <SectionHeader title="Connections" />
          <ListCard inset={58}>
            <Row
              symbol="graduationcap.fill"
              tile="#E66000"
              title="Canvas"
              detail={canvas ? (canvas.lastSyncError ? "Needs attention" : "Connected") : "Not connected"}
              onPress={() => router.push("/you/canvas")}
            />
            <Row symbol="calendar" tile="#FF3B30" title="Calendars" detail={google ? "Google connected" : undefined} onPress={() => router.push("/you/calendars")} />
          </ListCard>
        </View>

        <View style={styles.section}>
          <SectionHeader title="More Docket" />
          <ListCard inset={58}>
            <Row symbol="bag.fill" tile="#AF52DE" title="Shop and avatar" accessory="external" onPress={() => openWeb("/rewards")} />
            <Row symbol="rectangle.stack.fill" tile="#34C759" title="Flashcards" accessory="external" onPress={() => openWeb("/flashcards")} />
            <Row symbol="note.text" tile="#FFCC00" title="Notes" accessory="external" onPress={() => openWeb("/notes")} />
            <Row symbol="person.2.fill" tile="#007AFF" title="Friends" accessory="external" onPress={() => openWeb("/friends")} />
            <Row symbol="gearshape.fill" tile="#8E8E93" title="Settings" accessory="external" onPress={() => openWeb("/settings")} />
            <Row symbol="megaphone.fill" tile="#FF2D55" title="What's new" accessory="external" onPress={() => openWeb("/settings?tab=whatsnew")} />
          </ListCard>
          <Text style={[type.footnote, styles.footer, { color: t.secondary }]}>These open docketplanner.me. You may need to sign in there once.</Text>
        </View>

        <View style={styles.section}>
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
          <Text style={[type.footnote, styles.footer, { color: t.tertiary, textAlign: "center" }]}>{`Docket for ${Platform.OS === "ios" ? "iPhone" : "Android"} ${Constants.expoConfig?.version ?? ""}`}</Text>
        </View>
      </ScrollView>
    </Backdrop>
  );
}

function Mini({ symbol, color, value, label }: { symbol: "flame.fill" | "diamond.fill" | "rosette"; color: string; value: string; label: string }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, gap: 1 }} accessible accessibilityLabel={`${value} ${label}`}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <Icon name={symbol} size={14} tintColor={color} />
        <Text style={[type.headline, type.rounded, { color: t.label }]}>{value}</Text>
      </View>
      <Text style={[type.caption, { color: t.secondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  profile: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatar: { width: 58, height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center" },
  initial: { fontSize: 25, fontWeight: "700" },
  gap: { marginTop: 14 },
  level: { flexDirection: "row", alignItems: "center", gap: 14 },
  levelTop: { flexDirection: "row", alignItems: "center", gap: 6 },
  stats: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, marginTop: 14, paddingTop: 12 },
  section: { marginTop: 24 },
  footer: { marginTop: 8, marginHorizontal: 6 },
});
