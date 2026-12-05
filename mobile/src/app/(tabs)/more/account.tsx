import { useState } from "react";
import { Alert, Platform, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Stack } from "expo-router";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../../components/wallpaper";
import { Card, GlassButton, SectionHeader, T } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useStore } from "../../../lib/store";
import { type, useTheme } from "../../../lib/theme";

/** Account: name, time zone, where emails go, and deleting the account. */
export default function Account() {
  const t = useTheme();
  const { me, refresh, signOut } = useStore();
  const [name, setName] = useState(me?.name ?? "");
  const [mail, setMail] = useState(me?.notificationEmail ?? "");
  const [busy, setBusy] = useState(false);
  const device = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const save = async (patch: Record<string, unknown>) => {
    setBusy(true);
    try {
      await api("/api/user", { method: "PATCH", json: patch });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refresh();
    } catch (e) {
      Alert.alert("Couldn't save", e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    const phrase = me?.email.endsWith("@docket.local") ? "delete my account" : me?.email ?? "";
    const go = async (typed?: string) => {
      try {
        await api("/api/user", { method: "DELETE", json: { confirm: typed ?? "" } });
        await signOut();
      } catch (e) {
        Alert.alert("Not deleted", e instanceof Error ? e.message : "Try again.");
      }
    };
    if (Platform.OS === "ios") Alert.prompt("Delete your account?", `This erases your tasks, notes and rewards for good. Type ${phrase} to confirm.`, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: go }]);
    else Alert.alert("Delete your account", "Delete it from Settings on docketplanner.me.");
  };

  const field = [type.body, styles.input, { color: t.label, backgroundColor: t.fill }];

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Account" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionHeader title="Profile" />
        <Card style={{ gap: 10 }}>
          <T v="footnote" c="secondary">Name</T>
          <TextInput value={name} onChangeText={setName} style={field} maxLength={100} autoComplete="name" />
          <T v="footnote" c="secondary">Signed in as</T>
          <T v="body" selectable>{me?.email}</T>
          <GlassButton small prominent title="Save name" busy={busy} disabled={!name.trim() || name.trim() === me?.name} onPress={() => save({ name: name.trim() })} style={{ alignSelf: "flex-start", marginTop: 4 }} />
        </Card>

        <SectionHeader title="Time zone" style={{ marginTop: 22 }} />
        <Card style={{ gap: 8 }}>
          <T v="body">{me?.timezone}</T>
          {device && device !== me?.timezone ? (
            <>
              <T v="footnote" c="secondary">{`This phone is set to ${device}.`}</T>
              <GlassButton small title={`Use ${device}`} onPress={() => save({ timezone: device })} style={{ alignSelf: "flex-start" }} />
            </>
          ) : <T v="footnote" c="secondary">Matches this phone.</T>}
        </Card>

        <SectionHeader title="Email for notifications" style={{ marginTop: 22 }} />
        <Card style={{ gap: 10 }}>
          <TextInput value={mail} onChangeText={setMail} placeholder={me?.email} placeholderTextColor={t.tertiary} keyboardType="email-address" autoCapitalize="none" style={field} />
          <T v="caption" c="secondary">Leave empty to use your sign-in email.</T>
          <GlassButton small title="Save email" disabled={mail.trim() === (me?.notificationEmail ?? "")} onPress={() => save({ notificationEmail: mail.trim() })} style={{ alignSelf: "flex-start" }} />
        </Card>

        <View style={{ marginTop: 30, gap: 10 }}>
          <GlassButton title="Sign out" symbol="rectangle.portrait.and.arrow.right" onPress={() => signOut()} />
          <GlassButton destructive title="Delete account" symbol="trash" onPress={remove} />
        </View>
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  input: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
});
