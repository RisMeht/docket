import { StyleSheet, Text, View } from "react-native";
import { Icon, type IconName } from "./icon";
import { type, useTheme } from "../lib/theme";

export function Empty({ symbol, title, body }: { symbol: IconName; title: string; body?: string }) {
  const t = useTheme();
  return (
    <View style={styles.wrap}>
      <Icon name={symbol} size={40} tintColor={t.tertiary} weight="regular" />
      <Text style={[type.title3, { color: t.label, textAlign: "center" }]}>{title}</Text>
      {body ? <Text style={[type.subhead, { color: t.secondary, textAlign: "center" }]}>{body}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", gap: 8, paddingHorizontal: 40, paddingVertical: 56 },
});
