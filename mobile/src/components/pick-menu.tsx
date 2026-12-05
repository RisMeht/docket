import { Platform, Pressable, Text } from "react-native";
import { rowMenu } from "./rows";
import { type, useTheme } from "../lib/theme";

export type PickOption = { label: string; selected?: boolean; onPress: () => void; icon?: string };

/** A native pull-down menu showing the current choice (SwiftUI Menu on iOS,
 * so it's the system's Liquid Glass popover), an action sheet elsewhere. */
export function PickMenu({ value, options, title }: { value: string; options: PickOption[]; title: string }) {
  const t = useTheme();
  if (Platform.OS === "ios") {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Host, Menu, Button } = require("@expo/ui/swift-ui") as typeof import("@expo/ui/swift-ui");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { tint } = require("@expo/ui/swift-ui/modifiers") as typeof import("@expo/ui/swift-ui/modifiers");
    return (
      <Host matchContents colorScheme={t.mode}>
        <Menu label={value} modifiers={[tint(t.secondary)]}>
          {options.map((o) => (
            <Button key={o.label} label={o.label} systemImage={(o.selected ? "checkmark" : o.icon) as never} onPress={o.onPress} />
          ))}
        </Menu>
      </Host>
    );
  }
  return (
    <Pressable onPress={() => rowMenu(title, options.map((o) => ({ label: o.label, run: o.onPress })))} hitSlop={10} accessibilityRole="button">
      <Text style={[type.body, { color: t.secondary }]}>{value}</Text>
    </Pressable>
  );
}
