import { Children, Fragment, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { type, useTheme } from "../lib/theme";

/** An inset grouped list section, like Settings or Reminders. */
export function Section({ title, footer, children, trailing }: { title?: string; footer?: string; children: ReactNode; trailing?: ReactNode }) {
  const t = useTheme();
  const items = Children.toArray(children).filter(Boolean);
  if (items.length === 0) return null;
  return (
    <View style={styles.wrap}>
      {title ? (
        <View style={styles.header}>
          <Text style={[type.headline, { color: t.label, fontSize: 20, fontWeight: "700" }]}>{title}</Text>
          {trailing}
        </View>
      ) : null}
      <View style={[styles.card, { backgroundColor: t.card, borderColor: t.cardBorder }]}>
        {items.map((child, i) => (
          <Fragment key={i}>
            {i > 0 ? <View style={[styles.sep, { backgroundColor: t.separator }]} /> : null}
            {child}
          </Fragment>
        ))}
      </View>
      {footer ? <Text style={[type.footnote, styles.footer, { color: t.secondary }]}>{footer}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 22, marginHorizontal: 16 },
  header: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 4, marginBottom: 8 },
  card: { borderRadius: 26, borderCurve: "continuous", overflow: "hidden", borderWidth: StyleSheet.hairlineWidth },
  // Separators start under the text, not under the check circle.
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 56 },
  footer: { paddingHorizontal: 20, marginTop: 8 },
});
