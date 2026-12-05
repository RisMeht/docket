import { StyleSheet, Text, View } from "react-native";
import type { Course } from "../lib/types";

export function badgeText(c: Course): string {
  const raw = c.badgeLabel || c.courseCode || c.name;
  const words = raw.replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** A class's colour squircle with its initials, like an app icon. */
export function ClassBadge({ course, size = 36 }: { course: Course; size?: number }) {
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size * 0.28, backgroundColor: course.color }]}>
      <Text style={[styles.text, { fontSize: size * 0.38 }]} allowFontScaling={false}>
        {badgeText(course)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: "center", justifyContent: "center", borderCurve: "continuous" },
  text: { color: "#fff", fontWeight: "700", letterSpacing: -0.3 },
});
