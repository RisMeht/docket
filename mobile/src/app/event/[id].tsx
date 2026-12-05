import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { Card, Chip, GlassButton, IconButton, Row, ListCard, T } from "../../components/ui";
import { DateField } from "../../components/date-field";
import { RichText, openLink } from "../../components/rich-text";
import { Icon } from "../../components/icon";
import { api } from "../../lib/api";
import { currentEvents, invalidateEvents, useEvents } from "../../lib/calendar";
import { radius, type, useTheme } from "../../lib/theme";

const COLORS = ["#5856d6", "#007aff", "#34c759", "#ff9500", "#ff2d55", "#af52de", "#00c7be", "#8e8e93"];
const when = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
const whenDay = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

/**
 * One calendar event. Docket events (the ones you make) can be created,
 * edited and deleted here, same as the website's calendar; events from
 * Canvas, Google and linked calendars show their details and open where
 * they live.
 */
export default function EventSheet() {
  const t = useTheme();
  const { id, date } = useLocalSearchParams<{ id: string; date?: string }>();
  const { reload } = useEvents();
  const existing = id === "new" ? undefined : currentEvents().find((e) => e.id === id);
  const creating = id === "new";
  const editable = creating || !!existing?.editable;
  const [editing, setEditing] = useState(creating);
  const start0 = existing ? new Date(existing.start) : (() => {
    const d = date ? new Date(date) : new Date();
    const now = new Date();
    d.setHours(now.getHours() + 1, 0, 0, 0);
    return d;
  })();
  const [title, setTitle] = useState(existing?.title ?? "");
  const [start, setStart] = useState(start0);
  const [end, setEnd] = useState(existing?.end ? new Date(existing.end) : new Date(start0.getTime() + 3_600_000));
  const [allDay, setAllDay] = useState(!!existing?.allDay);
  const [location, setLocation] = useState(existing?.location ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [color, setColor] = useState(existing?.color ?? COLORS[0]);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!title.trim()) return;
    setBusy(true);
    const s = new Date(start);
    const e = new Date(Math.max(end.getTime(), start.getTime()));
    if (allDay) {
      s.setHours(0, 0, 0, 0);
      e.setHours(23, 59, 0, 0);
    }
    const body = { title: title.trim(), startAt: s.toISOString(), endAt: e.toISOString(), allDay, location: location.trim() || null, notes: notes.trim() || null, color };
    try {
      if (creating) await api("/api/events", { method: "POST", json: body });
      else await api(`/api/events/${id.replace(/^d:/, "")}`, { method: "PATCH", json: body });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      invalidateEvents();
      await reload();
      router.back();
    } catch (err) {
      Alert.alert("Couldn't save the event", err instanceof Error ? err.message : "Try again.");
      setBusy(false);
    }
  };

  const remove = () =>
    Alert.alert("Delete this event?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api(`/api/events/${id.replace(/^d:/, "")}`, { method: "DELETE" });
            invalidateEvents();
            await reload();
            router.back();
          } catch (err) {
            Alert.alert("Couldn't delete", err instanceof Error ? err.message : "Try again.");
          }
        },
      },
    ]);

  if (!creating && !existing) {
    return (
      <View style={{ padding: 24 }}>
        <T v="body" c="secondary">
          This event isn’t on your calendar anymore.
        </T>
      </View>
    );
  }

  if (!editing && existing) {
    const range = existing.allDay ? whenDay.format(new Date(existing.start)) : `${when.format(new Date(existing.start))}${existing.end ? ` – ${new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(existing.end))}` : ""}`;
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.bar}>
          <IconButton symbol="xmark" label="Close" onPress={() => router.back()} size={40} />
          <View style={{ flex: 1 }} />
          {editable ? <GlassButton small title="Edit" onPress={() => setEditing(true)} /> : null}
        </View>
        <View style={styles.head}>
          <View style={[styles.swatch, { backgroundColor: existing.color ?? t.accent }]} />
          <T v="title2" style={{ flex: 1 }} selectable>
            {existing.title}
          </T>
        </View>
        <T v="callout" c="secondary" style={{ marginTop: 6 }}>
          {range}
        </T>
        <ListCard style={{ marginTop: 18 }} inset={58}>
          {existing.location ? <Row symbol="mappin.and.ellipse" tile="#ff3b30" title={existing.location} accessory="none" /> : null}
          <Row symbol="calendar" tile="#007aff" title={existing.source} subtitle="Calendar" accessory="none" />
          {existing.url ? <Row symbol="arrow.up.right" tile="#8e8e93" title="Open in its calendar" accessory="external" onPress={() => openLink(existing.url!)} /> : null}
        </ListCard>
        {existing.notes ? (
          <Card style={{ marginTop: 14 }}>
            <RichText html={existing.notes.includes("<") ? existing.notes : existing.notes.replace(/\n/g, "<br>")} />
          </Card>
        ) : null}
        {editable ? <GlassButton destructive symbol="trash" title="Delete event" onPress={remove} style={{ marginTop: 20 }} /> : null}
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <View style={[styles.bar, { paddingHorizontal: 16 }]}>
        <IconButton symbol="xmark" label="Cancel" onPress={() => (creating ? router.back() : setEditing(false))} size={40} />
        <T v="headline" style={{ flex: 1, textAlign: "center" }}>
          {creating ? "New event" : "Edit event"}
        </T>
        <GlassButton small prominent title={creating ? "Add" : "Save"} busy={busy} disabled={!title.trim()} onPress={save} />
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TextInput value={title} onChangeText={setTitle} placeholder="Event name" placeholderTextColor={t.tertiary} autoFocus={creating} style={[styles.title, { color: t.label }]} maxLength={200} />
        <Card pad={0} style={{ marginTop: 8 }}>
          <View style={styles.line}>
            <T v="body" style={{ flex: 1 }}>
              All day
            </T>
            <Switch value={allDay} onValueChange={setAllDay} trackColor={{ true: t.accent }} />
          </View>
          <View style={[styles.line, styles.sep, { borderTopColor: t.separator }]}>
            <T v="body" style={{ flex: 1 }}>
              Starts
            </T>
            <DateField value={start} withTime={!allDay} onChange={(d) => { setStart(d); if (end < d) setEnd(new Date(d.getTime() + 3_600_000)); }} />
          </View>
          <View style={[styles.line, styles.sep, { borderTopColor: t.separator }]}>
            <T v="body" style={{ flex: 1 }}>
              Ends
            </T>
            <DateField value={end} withTime={!allDay} min={start} onChange={setEnd} />
          </View>
        </Card>
        <Card pad={0} style={{ marginTop: 14 }}>
          <View style={styles.line}>
            <Icon name="mappin.and.ellipse" size={16} tintColor={t.secondary} />
            <TextInput value={location} onChangeText={setLocation} placeholder="Location" placeholderTextColor={t.tertiary} style={[type.body, { flex: 1, color: t.label }]} />
          </View>
          <View style={[styles.sep, { borderTopColor: t.separator, padding: 14 }]}>
            <TextInput value={notes} onChangeText={setNotes} placeholder="Notes" placeholderTextColor={t.tertiary} multiline style={[type.callout, { minHeight: 70, color: t.label, textAlignVertical: "top" }]} />
          </View>
        </Card>
        <T v="footnote" c="secondary" style={styles.label}>
          COLOUR
        </T>
        <View style={styles.colors}>
          {COLORS.map((c) => (
            <Chip key={c} label={c === color ? "✓" : " "} on={c === color} color={c} onPress={() => setColor(c)} />
          ))}
        </View>
        {!creating ? <GlassButton destructive symbol="trash" title="Delete event" onPress={remove} style={{ marginTop: 24 }} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 18, paddingBottom: 8 },
  content: { paddingHorizontal: 16, paddingBottom: 50 },
  head: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 10 },
  swatch: { width: 14, height: 14, borderRadius: 7 },
  title: { fontSize: 24, fontWeight: "700", letterSpacing: -0.4, paddingVertical: 8 },
  line: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, minHeight: 52 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth },
  label: { fontWeight: "700", letterSpacing: 0.5, marginTop: 22, marginBottom: 8, marginHorizontal: 4 },
  colors: { flexDirection: "row", flexWrap: "wrap", gap: 8, borderRadius: radius.md },
});
