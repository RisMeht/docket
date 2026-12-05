import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { Icon } from "../../../components/icon";
import { Card, SectionHeader } from "../../../components/ui";
import { Segmented } from "../../../components/segmented";
import { Backdrop } from "../../../components/wallpaper";
import { useStore } from "../../../lib/store";
import { sceneId, thumbUrl } from "../../../lib/look";
import { SEASONAL_THEMES, THEMES, THEME_GROUPS, seasonalThemesVisible } from "../../../lib/themes";
import { radius, sceneAccent, type, useMode, useTheme } from "../../../lib/theme";

const MODES = ["Automatic", "Light", "Dark"] as const;
// A few accents to pick from besides the theme's own (the website's swatches).
const ACCENTS = ["#007AFF", "#5856D6", "#AF52DE", "#FF2D55", "#FF3B30", "#FF9500", "#34C759", "#00A6A6"];

/**
 * Themes, light or dark, and the accent. Saved on your account, so the
 * website changes too. The pictures are the same files the website uses.
 */
export default function Appearance() {
  const t = useTheme();
  const mode = useMode();
  const { me, updateLook } = useStore();
  const look = me?.look ?? {};
  const scene = sceneId(look.scene);
  const modeIndex = !look.theme || look.auto ? 0 : look.theme === "dark" ? 2 : 1;

  const save = (patch: Parameters<typeof updateLook>[0]) => {
    Haptics.selectionAsync();
    updateLook(patch).catch((e: Error) => Alert.alert("Couldn't save", e.message));
  };

  const groups = [
    ...(seasonalThemesVisible() ? [{ name: "Seasonal", note: "For the holidays", themes: SEASONAL_THEMES.map((x) => ({ id: x.id, name: x.name })) }] : []),
    ...THEME_GROUPS.map((g) => ({ name: g.name as string, note: g.note, themes: THEMES.filter((x) => x.group === g.name).map((x) => ({ id: x.id, name: x.name })) })),
  ];

  return (
    <Backdrop>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Card>
          <Text style={[type.footnote, { color: t.secondary, fontWeight: "600", marginBottom: 10 }]}>Appearance</Text>
          <Segmented
            style={{ height: 34 }}
            values={[...MODES]}
            selectedIndex={modeIndex}
            onChange={(e) => {
              const i = e.nativeEvent.selectedSegmentIndex;
              save(i === 0 ? { auto: true } : { auto: false, theme: i === 1 ? "light" : "dark" });
            }}
          />
        </Card>

        <View style={styles.section}>
          <SectionHeader title="Accent" />
          <Card>
            <View style={styles.swatches}>
              <Swatch color={sceneAccent(scene, mode)} on={!look.accent} label="Theme colour" onPress={() => save({ accent: null })} auto />
              {ACCENTS.map((c) => (
                <Swatch key={c} color={c} on={look.accent?.toLowerCase() === c.toLowerCase()} label={c} onPress={() => save({ accent: c })} />
              ))}
            </View>
          </Card>
        </View>

        {groups.map((g) => (
          <View key={g.name} style={styles.section}>
            <SectionHeader title={g.name} />
            <Text style={[type.footnote, { color: t.secondary, marginTop: -6, marginBottom: 10, marginHorizontal: 4 }]}>{g.note}</Text>
            <View style={styles.grid}>
              {g.themes.map((th) => {
                const on = th.id === scene;
                const url = thumbUrl(th.id, mode);
                return (
                  <Pressable key={th.id} onPress={() => save({ scene: th.id })} style={styles.tile} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${th.name} theme`}>
                    <View style={[styles.thumbWrap, { borderColor: on ? t.accent : "transparent" }]}>
                      <Image source={url ? { uri: url } : undefined} style={styles.thumb} contentFit="cover" cachePolicy="disk" transition={150} recyclingKey={th.id} />
                      {on ? (
                        <View style={[styles.check, { backgroundColor: t.accent }]}>
                          <Icon name="checkmark" size={11} weight="bold" tintColor={t.onAccent} />
                        </View>
                      ) : null}
                    </View>
                    <Text style={[type.footnote, { color: on ? t.accent : t.label, fontWeight: on ? "700" : "500", textAlign: "center" }]}>{th.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
        <Text style={[type.footnote, { color: t.secondary, marginTop: 18, marginHorizontal: 6 }]}>Your look is saved to your account, so docketplanner.me matches.</Text>
      </ScrollView>
    </Backdrop>
  );
}

function Swatch({ color, on, label, onPress, auto }: { color: string; on: boolean; label: string; onPress: () => void; auto?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={auto ? "Theme colour" : `Accent ${label}`} hitSlop={4}>
      <View style={[styles.swatchRing, { borderColor: on ? color : "transparent" }]}>
        <View style={[styles.swatch, { backgroundColor: color }]}>{auto ? <Icon name="sparkles" size={13} tintColor="#fff" weight="semibold" /> : on ? <Icon name="checkmark" size={12} tintColor="#fff" weight="bold" /> : null}</View>
      </View>
      {auto ? <Text style={[type.caption2, { color: t.secondary, textAlign: "center", marginTop: 2 }]}>Theme</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  section: { marginTop: 24 },
  swatches: { flexDirection: "row", flexWrap: "wrap", gap: 10, alignItems: "flex-start" },
  swatchRing: { width: 40, height: 40, borderRadius: 20, borderWidth: 2.5, alignItems: "center", justifyContent: "center" },
  swatch: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 14 },
  tile: { width: "31.5%", gap: 6 },
  thumbWrap: { borderRadius: radius.md + 3, borderWidth: 2.5, padding: 2, borderCurve: "continuous" },
  thumb: { width: "100%", aspectRatio: 0.72, borderRadius: radius.md, borderCurve: "continuous" },
  check: { position: "absolute", right: 8, bottom: 8, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
});
