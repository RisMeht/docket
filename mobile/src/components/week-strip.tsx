import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useTheme } from "../lib/theme";

export type StripDay = { key: number; weekday: string; day: string; count: number; today: boolean };

/** The next seven days as one quiet row, like the website's week strip and
 * Apple Calendar: today filled in the accent, the chosen day ringed, and a
 * dot under any day with work. */
export function WeekStrip({ days, selected, onPick }: { days: StripDay[]; selected: number; onPick: (key: number) => void }) {
  const t = useTheme();
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {days.map((d) => {
        const on = d.key === selected;
        const fill = on ? (d.today ? t.accent : t.label) : "transparent";
        const fg = on ? (d.today ? t.onAccent : t.dark ? "#000" : "#fff") : d.count === 0 ? t.tertiary : t.label;
        return (
          <Pressable
            key={d.key}
            onPress={() => {
              Haptics.selectionAsync();
              onPick(d.key);
            }}
            style={styles.cell}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${d.today ? "Today" : d.weekday} ${d.day}: ${d.count ? `${d.count} due` : "nothing due"}`}
          >
            <Text style={[styles.weekday, { color: d.today ? t.accent : t.secondary }]}>{d.weekday.slice(0, 3).toUpperCase()}</Text>
            <View style={[styles.circle, { backgroundColor: fill }]}>
              <Text style={[styles.day, { color: !on && d.today ? t.accent : fg }]}>{d.day}</Text>
            </View>
            <View style={[styles.dot, { backgroundColor: d.count === 0 ? "transparent" : d.count >= 3 ? t.accent : t.tertiary }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  cell: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 2 },
  weekday: { fontSize: 11, fontWeight: "600", letterSpacing: 0.3 },
  circle: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  day: { fontSize: 17, fontWeight: "600", fontVariant: ["tabular-nums"] },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
