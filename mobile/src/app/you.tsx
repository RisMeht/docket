import { useEffect, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import Constants from "expo-constants";
import { Section } from "../components/section";
import { ListRow } from "../components/list-row";
import { GlassCard } from "../components/glass-card";
import { Icon } from "../components/icon";
import { Segmented } from "../components/segmented";
import { useStore } from "../lib/store";
import { DOCKET_URL, api } from "../lib/api";
import { THEME_LIST, thumbUrl, type Look } from "../lib/look";
import { type, useMode, useTheme } from "../lib/theme";

type League = { joined: boolean; tierName: string; rank: number; size: number; xp: number; endsAt: string; daysLeft?: number } | null;

const MODES = ["Automatic", "Light", "Dark"] as const;

/** Account, look and progress in one sheet, opened from every tab's bar
 * (like the account sheet in Apple's apps). */
export default function You() {
  const t = useTheme();
  const mode = useMode();
  const { me, courses, signOut, updateLook } = useStore();
  const [league, setLeague] = useState<League>(null);
  const look: Look = me?.look ?? {};
  const scene = look.scene ?? "horizon";
  const modeIndex = look.auto || !look.theme ? 0 : look.theme === "light" ? 1 : 2;
  const open = (path: string) => WebBrowser.openBrowserAsync(`${DOCKET_URL}${path}`, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });

  useEffect(() => {
    api<{ league: League }>("/api/rewards/league")
      .then((r) => setLeague(r.league && { ...r.league, daysLeft: Math.max(0, Math.ceil((new Date(r.league.endsAt).getTime() - Date.now()) / 86_400_000)) }))
      .catch(() => {});
  }, []);

  const change = (patch: Partial<Look>) => {
    Haptics.selectionAsync();
    updateLook(patch).catch((e: Error) => Alert.alert("Couldn't save your look", e.message));
  };

  const daysLeft = league?.daysLeft ?? 0;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
      <View style={styles.bar}>
        <Text style={[type.headline, { color: t.label }]}>You</Text>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.done} accessibilityRole="button">
          <Text style={[type.headline, { color: t.accent }]}>Done</Text>
        </Pressable>
      </View>
      <View style={styles.profile}>
        <View style={[styles.avatar, { backgroundColor: t.accent }]}>
          <Text style={[styles.initial, { color: t.onAccent }]}>{(me?.name || me?.email || "?").slice(0, 1).toUpperCase()}</Text>
        </View>
        <Text numberOfLines={1} style={[type.title2, { color: t.label }]}>
          {me?.name || "Student"}
        </Text>
        <Text numberOfLines={1} style={[type.subhead, { color: t.secondary }]}>
          {me?.email}
        </Text>
      </View>

      {league?.joined ? (
        <Pressable onPress={() => open("/rewards?tab=league")} accessibilityRole="button" accessibilityLabel={`${league.tierName} league, rank ${league.rank} of ${league.size}`}>
          <GlassCard style={styles.league}>
            <View style={[styles.trophy, { backgroundColor: t.gold }]}>
              <Icon name="trophy.fill" size={20} tintColor="#fff" weight="semibold" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[type.headline, { color: t.label }]}>{league.tierName} league</Text>
              <Text style={[type.subhead, { color: t.secondary }]}>
                {league.rank ? `#${league.rank} of ${league.size}` : "Not ranked yet"} · {league.xp.toLocaleString()} XP · {daysLeft} {daysLeft === 1 ? "day" : "days"} left
              </Text>
            </View>
            <Icon name="chevron.right" size={14} tintColor={t.tertiary} weight="semibold" />
          </GlassCard>
        </Pressable>
      ) : null}

      <View style={styles.block}>
        <Text style={[type.headline, styles.blockTitle, { color: t.label }]}>Appearance</Text>
        <GlassCard style={styles.appearance}>
          <Segmented
            values={[...MODES]}
            selectedIndex={modeIndex}
            onChange={(e) => {
              const i = e.nativeEvent.selectedSegmentIndex;
              change(i === 0 ? { auto: true } : { auto: false, theme: i === 1 ? "light" : "dark" });
            }}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.themes}>
            {THEME_LIST.map((th) => {
              const on = th.id === scene;
              return (
                <Pressable key={th.id} onPress={() => change({ scene: th.id, accent: null })} style={styles.theme} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={th.name}>
                  <View style={[styles.thumbRing, { borderColor: on ? th.accent[mode === "dark" ? 1 : 0] : "transparent" }]}>
                    <Image source={thumbUrl(th.id, mode)} style={styles.thumb} contentFit="cover" cachePolicy="disk" transition={150} />
                    {on ? (
                      <View style={[styles.check, { backgroundColor: th.accent[mode === "dark" ? 1 : 0] }]}>
                        <Icon name="checkmark" size={11} weight="bold" tintColor={t.onAccent} />
                      </View>
                    ) : null}
                  </View>
                  <Text style={[type.caption, { color: on ? t.label : t.secondary, fontWeight: on ? "600" : "400" }]}>{th.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </GlassCard>
      </View>

      <Section title="Docket">
        <ListRow symbol="link.badge.plus" tile="#0A84FF" label={courses.length ? "Reconnect Canvas" : "Connect Canvas"} onPress={() => router.push("/connect-canvas")} />
        <ListRow symbol="flame.fill" tile="#FF9500" label="Rewards and streak" onPress={() => open("/rewards")} accessory="external" />
        <ListRow symbol="tshirt.fill" tile="#AF52DE" label="Style and shop" onPress={() => open("/rewards?tab=style")} accessory="external" />
        <ListRow symbol="gearshape.fill" tile="#8E8E93" label="Settings" onPress={() => open("/settings")} accessory="external" />
        <ListRow symbol="megaphone.fill" tile="#FF2D55" label="What's new" onPress={() => open("/settings?tab=whatsnew")} accessory="external" />
      </Section>

      <Section footer={`Docket for ${Platform.OS === "ios" ? "iPhone" : "Android"} ${Constants.expoConfig?.version ?? ""}. Rewards, style and settings open on docketplanner.me.`}>
        <ListRow
          label="Sign out"
          destructive
          accessory="none"
          onPress={() =>
            Alert.alert("Sign out of Docket?", undefined, [
              { text: "Cancel", style: "cancel" },
              { text: "Sign out", style: "destructive", onPress: signOut },
            ])
          }
        />
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: { height: 56, alignItems: "center", justifyContent: "center" },
  done: { position: "absolute", right: 20, top: 0, bottom: 0, justifyContent: "center" },
  profile: { alignItems: "center", gap: 4, paddingTop: 8, paddingBottom: 4 },
  avatar: { width: 76, height: 76, borderRadius: 38, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  initial: { color: "#fff", fontSize: 32, fontWeight: "700" },
  league: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, marginHorizontal: 16, marginTop: 18 },
  trophy: { width: 40, height: 40, borderRadius: 12, borderCurve: "continuous", alignItems: "center", justifyContent: "center" },
  block: { marginTop: 22, marginHorizontal: 16 },
  blockTitle: { fontSize: 20, fontWeight: "700", paddingHorizontal: 4, marginBottom: 8 },
  appearance: { paddingTop: 14, paddingHorizontal: 14, paddingBottom: 6 },
  themes: { gap: 12, paddingVertical: 14, paddingRight: 4 },
  theme: { alignItems: "center", gap: 6 },
  thumbRing: { borderWidth: 2.5, borderRadius: 18, borderCurve: "continuous", padding: 2 },
  thumb: { width: 62, height: 92, borderRadius: 14, borderCurve: "continuous" },
  check: { position: "absolute", right: 6, bottom: 6, width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" },
});
