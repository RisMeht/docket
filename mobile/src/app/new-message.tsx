import { useEffect, useMemo, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { Card, Chip, GlassButton, IconButton, Skeleton, T } from "../components/ui";
import { Icon } from "../components/icon";
import { AttachmentTray, pickAttachment } from "../components/attachments";
import { api } from "../lib/api";
import { useInbox } from "../lib/inbox";
import { useStore } from "../lib/store";
import { uploadUserFile, type PickedFile } from "../lib/submit";
import { className } from "../lib/work";
import { inkOn, type, useTheme } from "../lib/theme";

type Person = { id: string; name: string; role: string | null };
const ROLE: Record<string, string> = { teacher: "Teacher", ta: "TA", designer: "Designer", observer: "Observer", student: "Student" };

/** Write a new Canvas message to people in one of your classes, with files. */
export default function NewMessage() {
  const t = useTheme();
  const params = useLocalSearchParams<{ courseId?: string }>();
  const { courses } = useStore();
  const { send } = useInbox();
  const active = useMemo(() => courses.filter((c) => c.isActive && !c.archived), [courses]);
  const [courseId, setCourseId] = useState(params.courseId ?? active[0]?.id ?? "");
  const [people, setPeople] = useState<Person[] | null>(null);
  const [to, setTo] = useState<string[]>([]);
  const [filter, setFilter] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [busy, setBusy] = useState(false);

  const pickCourse = (id: string) => {
    if (id === courseId) return;
    setPeople(null);
    setTo([]);
    setCourseId(id);
  };
  useEffect(() => {
    if (!courseId) return;
    api<{ people: Person[] }>(`/api/courses/${courseId}/people`)
      .then((r) => setPeople(r.people))
      .catch(() => setPeople([]));
  }, [courseId]);

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = (people ?? []).filter((p) => !q || p.name.toLowerCase().includes(q));
    // Teachers first, the people you're most likely writing to.
    return list.sort((a, b) => Number(b.role === "teacher" || b.role === "ta") - Number(a.role === "teacher" || a.role === "ta"));
  }, [people, filter]);

  const ready = !!courseId && to.length > 0 && !!body.trim() && !busy;
  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      const attachmentIds: string[] = [];
      for (const f of files) attachmentIds.push(await uploadUserFile(f));
      await send({ courseId, personIds: to, subject: subject.trim(), body: body.trim(), attachmentIds });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (e) {
      Alert.alert("Not sent", e instanceof Error ? e.message : "Try again in a moment.");
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <View style={styles.bar}>
        <IconButton symbol="xmark" label="Cancel" onPress={() => router.back()} size={40} />
        <T v="headline" style={{ flex: 1, textAlign: "center" }}>
          New message
        </T>
        <GlassButton small prominent title="Send" busy={busy} disabled={!ready} onPress={submit} />
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {active.length === 0 ? (
          <T v="body" c="secondary" style={{ marginTop: 20 }}>
            Connect Canvas to message your teachers and classmates.
          </T>
        ) : (
          <>
            <T v="footnote" c="secondary" style={styles.label}>
              CLASS
            </T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {active.map((c) => (
                <Chip key={c.id} label={className(c)} color={c.color} on={c.id === courseId} onPress={() => pickCourse(c.id)} />
              ))}
            </ScrollView>

            <T v="footnote" c="secondary" style={styles.label}>
              {to.length ? `TO (${to.length})` : "TO"}
            </T>
            <Card pad={0}>
              <View style={[styles.line, { borderBottomColor: t.separator, borderBottomWidth: StyleSheet.hairlineWidth }]}>
                <Icon name="magnifyingglass" size={15} tintColor={t.tertiary} />
                <TextInput value={filter} onChangeText={setFilter} placeholder="Find someone" placeholderTextColor={t.tertiary} style={[type.body, { flex: 1, color: t.label }]} />
              </View>
              <ScrollView style={{ maxHeight: 260 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                {people === null ? (
                  <View style={{ padding: 16, gap: 12 }}>
                    <Skeleton width="60%" />
                    <Skeleton width="45%" />
                  </View>
                ) : shown.length === 0 ? (
                  <T v="subhead" c="secondary" style={{ padding: 16 }}>
                    {filter ? "No one by that name." : "No people synced for this class yet."}
                  </T>
                ) : (
                  shown.map((p) => {
                    const on = to.includes(p.id);
                    return (
                      <Pressable key={p.id} onPress={() => setTo(on ? to.filter((x) => x !== p.id) : [...to, p.id])} style={({ pressed }) => [styles.person, pressed && { backgroundColor: t.cardPressed }]} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                        <View style={[styles.check, on ? { backgroundColor: t.accent, borderColor: t.accent } : { borderColor: t.tertiary }]}>
                          {on ? <Icon name="checkmark" size={12} weight="bold" tintColor={inkOn(t.accent)} /> : null}
                        </View>
                        <T v="body" style={{ flex: 1 }} numberOfLines={1}>
                          {p.name}
                        </T>
                        {p.role && p.role !== "student" ? (
                          <T v="caption" c="accent" style={{ fontWeight: "700" }}>
                            {ROLE[p.role] ?? p.role}
                          </T>
                        ) : null}
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </Card>

            <Card pad={0} style={{ marginTop: 16 }}>
              <TextInput value={subject} onChangeText={setSubject} placeholder="Subject" placeholderTextColor={t.tertiary} maxLength={255} style={[type.headline, styles.subject, { color: t.label, borderBottomColor: t.separator }]} />
              <TextInput value={body} onChangeText={setBody} placeholder="Message" placeholderTextColor={t.tertiary} multiline maxLength={10000} style={[type.body, styles.body, { color: t.label }]} />
            </Card>
            <View style={{ marginTop: 12, marginHorizontal: -12 }}>
              <AttachmentTray files={files} onRemove={(i) => setFiles((f) => f.filter((_, j) => j !== i))} />
            </View>
            <GlassButton symbol="paperclip" title="Attach files" onPress={async () => setFiles([...files, ...(await pickAttachment())].slice(0, 10))} style={{ alignSelf: "flex-start" }} small />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 8 },
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  label: { fontWeight: "700", letterSpacing: 0.5, marginTop: 18, marginBottom: 8, marginHorizontal: 4 },
  line: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, minHeight: 46 },
  person: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, minHeight: 48 },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  subject: { paddingHorizontal: 14, minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth },
  body: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, minHeight: 160, textAlignVertical: "top" },
});
