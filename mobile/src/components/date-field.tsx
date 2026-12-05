import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { type, useTheme } from "../lib/theme";

/*
 * A native date (and time) field: SwiftUI's compact DatePicker on iOS
 * (the system popover calendar, Liquid Glass on iOS 26), and Material 3's
 * date then time dialogs on Android, both through Expo UI.
 */

const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" });
const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

export function DateField({ value, onChange, withTime = true, min }: { value: Date; onChange: (d: Date) => void; withTime?: boolean; min?: Date }) {
  const t = useTheme();
  if (Platform.OS === "ios") {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Host, DatePicker } = require("@expo/ui/swift-ui") as typeof import("@expo/ui/swift-ui");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { datePickerStyle, tint, labelsHidden } = require("@expo/ui/swift-ui/modifiers") as typeof import("@expo/ui/swift-ui/modifiers");
    return (
      <Host matchContents colorScheme={t.mode}>
        <DatePicker
          selection={value}
          range={min ? { start: min } : undefined}
          displayedComponents={withTime ? ["date", "hourAndMinute"] : ["date"]}
          onDateChange={onChange}
          modifiers={[datePickerStyle("compact"), tint(t.accent), labelsHidden()]}
        />
      </Host>
    );
  }
  return <AndroidDateField value={value} onChange={onChange} withTime={withTime} />;
}

function AndroidDateField({ value, onChange, withTime }: { value: Date; onChange: (d: Date) => void; withTime: boolean }) {
  const t = useTheme();
  const [step, setStep] = useState<"none" | "date" | "time">("none");
  const [picked, setPicked] = useState<Date>(value);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Host, DatePickerDialog, TimePickerDialog } = require("@expo/ui/jetpack-compose") as typeof import("@expo/ui/jetpack-compose");
  return (
    <View style={styles.row}>
      <Pressable onPress={() => setStep("date")} style={[styles.chip, { backgroundColor: t.fill }]} accessibilityRole="button">
        <Text style={[type.subhead, { color: t.label }]}>{dayFmt.format(value)}</Text>
      </Pressable>
      {withTime ? (
        <Pressable onPress={() => setStep("time")} style={[styles.chip, { backgroundColor: t.fill }]} accessibilityRole="button">
          <Text style={[type.subhead, { color: t.label }]}>{timeFmt.format(value)}</Text>
        </Pressable>
      ) : null}
      {step !== "none" ? (
        <Host style={{ position: "absolute", width: 1, height: 1 }}>
          {step === "date" ? (
            <DatePickerDialog
              initialDate={value.toISOString()}
              color={t.accent}
              onDismissRequest={() => setStep("none")}
              onDateSelected={(d) => {
                const next = new Date(value);
                next.setFullYear(d.getFullYear(), d.getMonth(), d.getDate());
                setPicked(next);
                if (withTime) setStep("time");
                else {
                  setStep("none");
                  onChange(next);
                }
              }}
            />
          ) : (
            <TimePickerDialog
              initialDate={picked.toISOString()}
              color={t.accent}
              onDismissRequest={() => setStep("none")}
              onDateSelected={(d) => {
                const next = new Date(picked);
                next.setHours(d.getHours(), d.getMinutes(), 0, 0);
                setStep("none");
                onChange(next);
              }}
            />
          )}
        </Host>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  chip: { height: 34, paddingHorizontal: 12, borderRadius: 10, justifyContent: "center" },
});
