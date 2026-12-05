import { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Segmented as SegmentedControl } from "../../components/segmented";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { Icon, type IconName } from "../../components/icon";
import { GlassButton } from "../../components/glass-button";
import { useStore } from "../../lib/store";
import {
  SUBMIT_KINDS,
  submit,
  uploadToCanvas,
  type PickedFile,
  type SubmitKind,
} from "../../lib/submit";
import { type, useTheme } from "../../lib/theme";

const KIND_LABEL: Record<SubmitKind, string> = {
  online_upload: "File",
  online_text_entry: "Text",
  online_url: "Link",
};

function sizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function TurnIn() {
  const t = useTheme();
  const { id, kind: asked } = useLocalSearchParams<{
    id: string;
    kind?: string;
  }>();
  const { assignments, replaceAssignment } = useStore();
  const a = assignments.find((x) => x.id === id);
  const kinds = SUBMIT_KINDS.filter((k) => a?.submissionTypes.includes(k));
  const [kind, setKind] = useState<SubmitKind>(
    kinds.find((k) => k === asked) ?? kinds[0] ?? "online_upload",
  );
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (!a) return null;

  const add = (picked: PickedFile[]) => {
    Haptics.selectionAsync();
    setFiles((cur) => [
      ...cur,
      ...picked.filter((p) => !cur.some((c) => c.uri === p.uri)),
    ]);
  };

  const fromFiles = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (res.canceled) return;
    add(
      res.assets.map((f) => ({
        uri: f.uri,
        name: f.name,
        size: f.size ?? 0,
        mimeType: f.mimeType ?? "application/octet-stream",
      })),
    );
  };

  const fromImages = async (camera: boolean) => {
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: camera ? ["images"] : ["images", "videos"],
      allowsMultipleSelection: !camera,
      quality: 0.9,
      // Teachers can't open HEIC: hand Canvas a JPEG.
      preferredAssetRepresentationMode:
        ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    };
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          "Camera is off for Docket",
          "Turn it on in Settings > Docket to take photos of your work.",
        );
        return;
      }
    }
    const res = camera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (res.canceled) return;
    add(
      res.assets.map((p, i) => {
        const ext = p.mimeType?.split("/")[1]?.replace("jpeg", "jpg") ?? "jpg";
        const fallback = `${
          a.name
            .replace(/[^\w ]+/g, "")
            .trim()
            .slice(0, 40) || "Photo"
        } ${files.length + i + 1}.${ext}`;
        return {
          uri: p.uri,
          name: p.fileName ?? fallback,
          size: p.fileSize ?? 0,
          mimeType: p.mimeType ?? "image/jpeg",
        };
      }),
    );
  };

  const ready =
    kind === "online_upload"
      ? files.length > 0
      : kind === "online_text_entry"
        ? text.trim().length > 0
        : /^https?:\/\/\S+\.\S+/i.test(url.trim());

  const turnIn = async () => {
    setBusy(true);
    try {
      let payload: Parameters<typeof submit>[2] = {};
      if (kind === "online_upload") {
        const ids: number[] = [];
        for (const f of files)
          ids.push(
            await uploadToCanvas(a.id, f, (sent) =>
              setProgress((p) => ({
                ...p,
                [f.uri]: f.size ? sent / f.size : 1,
              })),
            ),
          );
        payload = { fileIds: ids };
      } else if (kind === "online_text_entry") payload = { body: text };
      else payload = { url: url.trim() };

      const updated = await submit(a.id, kind, payload);
      replaceAssignment({
        id: a.id,
        submissionStatus: updated.submissionStatus ?? "submitted",
        submittedAt: updated.submittedAt ?? new Date().toISOString(),
        completedOverride: true,
        status: "completed",
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDone(true);
      setTimeout(() => router.dismissTo("/today"), 900);
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        "Not turned in",
        e instanceof Error ? e.message : "Try again in a moment.",
      );
      setProgress({});
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[type.title2, { color: t.label }]}>Turn in</Text>
          <Text
            numberOfLines={1}
            style={[type.subhead, { color: t.secondary }]}
          >
            {a.name}
          </Text>
        </View>
        <Pressable
          hitSlop={12}
          onPress={() => router.back()}
          accessibilityLabel="Close"
          style={[styles.close, { backgroundColor: t.fill }]}
        >
          <Icon name="xmark" size={14} weight="bold" tintColor={t.secondary} />
        </Pressable>
      </View>

      {kinds.length > 1 ? (
        <SegmentedControl
          style={styles.segment}
          values={kinds.map((k) => KIND_LABEL[k])}
          selectedIndex={kinds.indexOf(kind)}
          onChange={(e) => setKind(kinds[e.nativeEvent.selectedSegmentIndex])}
          enabled={!busy}
        />
      ) : null}

      {kind === "online_upload" ? (
        <>
          <View style={styles.sources}>
            <Source
              symbol="folder.fill"
              label="Files"
              onPress={fromFiles}
              disabled={busy}
            />
            <Source
              symbol="photo.on.rectangle"
              label="Photos"
              onPress={() => fromImages(false)}
              disabled={busy}
            />
            <Source
              symbol="camera.fill"
              label="Camera"
              onPress={() => fromImages(true)}
              disabled={busy}
            />
          </View>
          {files.length > 0 ? (
            <View style={[styles.card, { backgroundColor: t.card }]}>
              {files.map((f, i) => {
                const p = progress[f.uri];
                return (
                  <View key={f.uri}>
                    {i > 0 ? (
                      <View
                        style={[styles.sep, { backgroundColor: t.separator }]}
                      />
                    ) : null}
                    <View style={styles.file}>
                      <Icon
                        name={
                          f.mimeType.startsWith("image/") ? "photo" : "doc.fill"
                        }
                        size={20}
                        tintColor={t.accent}
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text
                          numberOfLines={1}
                          style={[type.body, { color: t.label }]}
                        >
                          {f.name}
                        </Text>
                        {p != null ? (
                          <View
                            style={[styles.track, { backgroundColor: t.fill }]}
                          >
                            <View
                              style={[
                                styles.bar,
                                {
                                  backgroundColor: t.accent,
                                  width: `${Math.round(Math.min(1, p) * 100)}%`,
                                },
                              ]}
                            />
                          </View>
                        ) : (
                          <Text style={[type.footnote, { color: t.secondary }]}>
                            {f.size ? sizeLabel(f.size) : " "}
                          </Text>
                        )}
                      </View>
                      {!busy ? (
                        <Pressable
                          hitSlop={10}
                          accessibilityLabel={`Remove ${f.name}`}
                          onPress={() =>
                            setFiles((cur) =>
                              cur.filter((c) => c.uri !== f.uri),
                            )
                          }
                        >
                          <Icon
                            name="xmark.circle.fill"
                            size={22}
                            tintColor={t.tertiary}
                          />
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={[type.footnote, styles.hint, { color: t.secondary }]}>
              Pick a document, choose photos, or take a picture of paper work.
            </Text>
          )}
        </>
      ) : kind === "online_text_entry" ? (
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Write your answer"
          placeholderTextColor={t.tertiary}
          multiline
          editable={!busy}
          style={[
            type.body,
            styles.input,
            styles.textArea,
            { backgroundColor: t.card, color: t.label },
          ]}
        />
      ) : (
        <TextInput
          value={url}
          onChangeText={setUrl}
          placeholder="https://"
          placeholderTextColor={t.tertiary}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
          style={[
            type.body,
            styles.input,
            { backgroundColor: t.card, color: t.label },
          ]}
        />
      )}

      <GlassButton
        prominent
        symbol={done ? "checkmark.circle.fill" : "paperplane.fill"}
        title={done ? "Turned in" : "Turn in to Canvas"}
        onPress={turnIn}
        disabled={!ready || done}
        busy={busy}
        style={{ marginTop: 24 }}
      />
      <Text
        style={[
          type.footnote,
          styles.hint,
          { color: t.secondary, textAlign: "center" },
        ]}
      >
        Goes straight to {a.course.name} on Canvas.
      </Text>
    </ScrollView>
  );
}

function Source({
  symbol,
  label,
  onPress,
  disabled,
}: {
  symbol: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.source,
        {
          backgroundColor: pressed ? t.cardPressed : t.card,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <Icon name={symbol} size={24} tintColor={t.accent} />
      <Text style={[type.subhead, { color: t.label, fontWeight: "600" }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 40 },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  close: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  segment: { marginTop: 20, height: 34 },
  sources: { flexDirection: "row", gap: 10, marginTop: 20 },
  source: {
    flex: 1,
    alignItems: "center",
    gap: 6,
    paddingVertical: 16,
    borderRadius: 22,
    borderCurve: "continuous",
  },
  card: {
    marginTop: 16,
    borderRadius: 22,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  file: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 46 },
  track: { height: 4, borderRadius: 2, overflow: "hidden", marginTop: 4 },
  bar: { height: 4, borderRadius: 2 },
  hint: { marginTop: 12, paddingHorizontal: 4 },
  input: {
    marginTop: 20,
    borderRadius: 18,
    borderCurve: "continuous",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  textArea: { minHeight: 200, textAlignVertical: "top" },
});
