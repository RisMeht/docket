import { Alert, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import Constants from "expo-constants";
import { Section } from "../../../components/section";
import { ListRow } from "../../../components/list-row";
import { useStore } from "../../../lib/store";
import { DOCKET_URL } from "../../../lib/api";
import { type, useTheme } from "../../../lib/theme";
import { Backdrop } from "../../../components/wallpaper";

export default function You() {
  const t = useTheme();
  const { me, courses, signOut } = useStore();
  const open = (path: string) => WebBrowser.openBrowserAsync(`${DOCKET_URL}${path}`, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });

  return (
    <Backdrop>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={[styles.profile, { backgroundColor: t.card }]}>
          <View style={[styles.avatar, { backgroundColor: t.accent }]}>
            <Text style={styles.initial}>{(me?.name || me?.email || "?").slice(0, 1).toUpperCase()}</Text>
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

        <Section title="Docket" footer="Themes, rewards, friends and settings open on the web for now. You may need to sign in there once.">
          <ListRow symbol="books.vertical.fill" tile="#5856D6" label="Classes" detail={String(courses.filter((c) => c.isActive && !c.archived).length)} />
          <ListRow symbol="paintpalette.fill" tile="#FF9500" label="Themes and rewards" onPress={() => open("/rewards")} accessory="external" />
          <ListRow symbol="gearshape.fill" tile="#8E8E93" label="Settings" onPress={() => open("/settings")} accessory="external" />
          <ListRow symbol="megaphone.fill" tile="#FF2D55" label="What's new" onPress={() => open("/settings?tab=whatsnew")} accessory="external" />
        </Section>

        <Section footer={`Docket for ${Platform.OS === "ios" ? "iPhone" : "Android"} ${Constants.expoConfig?.version ?? ""}`}>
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
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: "row", alignItems: "center", gap: 14, marginHorizontal: 16, marginTop: 8, padding: 14, borderRadius: 26, borderCurve: "continuous" },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  initial: { color: "#fff", fontSize: 24, fontWeight: "700" },
});
