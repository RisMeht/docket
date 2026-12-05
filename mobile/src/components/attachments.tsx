import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { Icon } from "./icon";
import { T } from "./ui";
import type { PickedFile } from "../lib/submit";
import { radius, useTheme } from "../lib/theme";

/** Asks for a file or photo for a message. Shared with New message. */
export async function pickAttachment(): Promise<PickedFile[]> {
  const choice = await new Promise<"file" | "photo" | null>((resolve) => {
    const opts = ["Choose file", "Choose photo", "Cancel"];
    if (Platform.OS === "ios") ActionSheetIOS.showActionSheetWithOptions({ options: opts, cancelButtonIndex: 2 }, (i) => resolve(i === 0 ? "file" : i === 1 ? "photo" : null));
    else Alert.alert("Attach", undefined, [{ text: "File", onPress: () => resolve("file") }, { text: "Photo", onPress: () => resolve("photo") }, { text: "Cancel", style: "cancel", onPress: () => resolve(null) }]);
  });
  if (choice === "file") {
    const r = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
    if (r.canceled) return [];
    return r.assets.map((a) => ({ uri: a.uri, name: a.name, size: a.size ?? 0, mimeType: a.mimeType ?? "application/octet-stream" }));
  }
  if (choice === "photo") {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, quality: 0.85 });
    if (r.canceled) return [];
    return r.assets.map((a, i) => ({ uri: a.uri, name: a.fileName ?? `photo-${i + 1}.jpg`, size: a.fileSize ?? 0, mimeType: a.mimeType ?? "image/jpeg" }));
  }
  return [];
}

/** Attachments waiting to send, shown above the composer. */
export function AttachmentTray({ files, onRemove }: { files: PickedFile[]; onRemove: (i: number) => void }) {
  const t = useTheme();
  if (!files.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingBottom: 8 }}>
      {files.map((f, i) => (
        <View key={f.uri} style={[styles.chip, { backgroundColor: t.fill }]}>
          <Icon name={f.mimeType.startsWith("image/") ? "photo" : "doc.fill"} size={13} tintColor={t.secondary} />
          <T v="footnote" numberOfLines={1} style={{ maxWidth: 160 }}>
            {f.name}
          </T>
          <Pressable onPress={() => onRemove(i)} hitSlop={10} accessibilityLabel={`Remove ${f.name}`}>
            <Icon name="xmark.circle.fill" size={16} tintColor={t.tertiary} />
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.md },
});
