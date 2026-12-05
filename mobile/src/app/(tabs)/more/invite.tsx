import { useEffect, useState } from "react";
import { ScrollView, Share, StyleSheet, View } from "react-native";
import { Stack } from "expo-router";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../../components/wallpaper";
import { Icon } from "../../../components/icon";
import { Card, EmptyState, GlassButton, ListCard, SectionHeader, Skeleton, T } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useTheme } from "../../../lib/theme";

type Ref = { code: string; link: string; gems: number; multiplier: number; paid: number; earned: number; friends: { name: string; paid: boolean; gems: number }[]; ladder: { at: number; gems: number; label?: string }[] };

/** Invite classmates (the website's referrals): your link and code, what
 * you've earned, and who joined. */
export default function Invite() {
  const t = useTheme();
  const [r, setR] = useState<Ref | null | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    api<Ref>("/api/referrals").then(setR).catch(() => setR(null));
  }, []);

  const copy = async () => {
    if (!r) return;
    await Clipboard.setStringAsync(r.code);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Invite classmates" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        {r === undefined ? (
          <Card style={{ gap: 10 }}><Skeleton width="40%" /><Skeleton width="70%" /></Card>
        ) : r === null ? (
          <EmptyState symbol="gift" title="Couldn't load your invite" body="Try again in a moment." />
        ) : (
          <>
            <Card>
              <View style={{ alignItems: "center", gap: 6 }}>
                <View style={[styles.gift, { backgroundColor: t.accentSoft }]}>
                  <Icon name="gift.fill" size={28} tintColor={t.accent} />
                </View>
                <T v="title2" style={{ textAlign: "center" }}>{`Get ${r.gems * (r.multiplier || 1)} gems for each friend`}</T>
                <T v="subhead" c="secondary" style={{ textAlign: "center" }}>When a classmate joins with your link and keeps using Docket, you both earn gems.</T>
                <T v="caption" c="tertiary" style={{ marginTop: 10, fontWeight: "700", letterSpacing: 0.6 }}>YOUR CODE</T>
                <T v="largeTitle" style={{ letterSpacing: 4, fontWeight: "800" }} selectable>{r.code}</T>
              </View>
              <View style={styles.buttons}>
                <GlassButton title={copied ? "Copied" : "Copy code"} symbol={copied ? "checkmark" : "doc.on.doc"} onPress={copy} style={{ flex: 1 }} />
                <GlassButton prominent title="Share link" symbol="square.and.arrow.up" onPress={() => Share.share({ message: `I use Docket to keep track of Canvas work. Join with my link: ${r.link}`, url: r.link })} style={{ flex: 1 }} />
              </View>
            </Card>
            <View style={styles.stats}>
              <Card style={{ flex: 1 }}><T v="title2" style={{ fontWeight: "800" }}>{String(r.paid)}</T><T v="footnote" c="secondary">joined</T></Card>
              <Card style={{ flex: 1 }}><T v="title2" style={{ fontWeight: "800" }}>{String(r.earned)}</T><T v="footnote" c="secondary">gems earned</T></Card>
            </View>
            {r.friends.length ? (
              <>
                <SectionHeader title="Who joined" style={{ marginTop: 22 }} />
                <ListCard inset={16}>
                  {r.friends.map((f, i) => (
                    <View key={i} style={styles.row}>
                      <T v="body" style={{ flex: 1 }} numberOfLines={1}>{f.name}</T>
                      <T v="subhead" c={f.paid ? "green" : "tertiary"} style={{ fontWeight: "700" }}>{f.paid ? `+${f.gems} gems` : "Getting started"}</T>
                    </View>
                  ))}
                </ListCard>
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  gift: { width: 60, height: 60, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 18 },
  stats: { flexDirection: "row", gap: 10, marginTop: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, minHeight: 50 },
});
