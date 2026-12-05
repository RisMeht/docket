import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Card, Chip, GlassButton, IconButton, T } from "./ui";
import { Icon } from "./icon";
import { CheckCircle } from "./check-circle";
import { DateField } from "./date-field";
import { openLink } from "./rich-text";
import { Segmented } from "./segmented";
import { useStore } from "../lib/store";
import { api } from "../lib/api";
import { className } from "../lib/work";
import { radius, type, useTheme } from "../lib/theme";
import type { Repeat, Subtask, Task, TaskInput, TaskLink } from "../lib/types";

/*
 * New task and task details share this editor, with every field the
 * website's task panel has: name, notes, status, due date and time, class,
 * priority, star, list, repeat, time it takes, reminder, steps (with
 * minutes, and "Break it into steps"), links, focus time, done and delete.
 * An existing task saves as you go, like the web; a new one saves on Add.
 */

const REPEATS: { id: Repeat | null; label: string }[] = [
  { id: null, label: "Never" },
  { id: "daily", label: "Daily" },
  { id: "weekdays", label: "Weekdays" },
  { id: "weekly", label: "Weekly" },
  { id: "biweekly", label: "Every 2 weeks" },
  { id: "monthly", label: "Monthly" },
];
const ESTIMATES = [15, 30, 45, 60, 90, 120, 180];
const REMINDERS: { id: string; label: string; before: number | null }[] = [
  { id: "none", label: "None", before: null },
  { id: "due", label: "At due time", before: 0 },
  { id: "1h", label: "1 hour before", before: 60 },
  { id: "1d", label: "1 day before", before: 24 * 60 },
];
const newId = () => Math.random().toString(36).slice(2, 10);

function endOfDay(offset: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(23, 59, 0, 0);
  return d;
}

export function TaskForm({ task, initialDue, initialCourse, initialList }: { task?: Task; initialDue?: Date | null; initialCourse?: string | null; initialList?: string | null }) {
  const t = useTheme();
  const { addTask, updateTask, deleteTask, setTaskDone, courses, lists, addList } = useStore();
  const editing = !!task;
  const [title, setTitle] = useState(task?.title ?? "");
  const [notes, setNotes] = useState(task?.description ?? "");
  const [due, setDue] = useState<Date | null>(task?.dueAt ? new Date(task.dueAt) : (initialDue ?? null));
  const [courseId, setCourseId] = useState<string | null>(task?.courseId ?? initialCourse ?? null);
  const [priority, setPriority] = useState<Task["priority"]>(task?.priority ?? null);
  const [starred, setStarred] = useState(!!task?.starred);
  const [listId, setListId] = useState<string | null>(task?.listId ?? initialList ?? null);
  const [repeat, setRepeat] = useState<Repeat | null>(task?.repeat ?? null);
  const [estimate, setEstimate] = useState<number | null>(task?.estimateMinutes ?? null);
  const [reminder, setReminder] = useState<Date | null>(task?.reminderAt ? new Date(task.reminderAt) : null);
  const [status, setStatus] = useState<"doing" | null>(task?.status ?? null);
  const [steps, setSteps] = useState<Subtask[]>(task?.subtasks ?? []);
  const [links, setLinks] = useState<TaskLink[]>(task?.links ?? []);
  const [linkDraft, setLinkDraft] = useState("");
  const [stepDraft, setStepDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const textTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const active = courses.filter((c) => c.isActive && !c.archived).sort((x, y) => className(x).localeCompare(className(y)));

  /** Existing tasks save each change right away (the website's autosave). */
  const save = (patch: TaskInput) => {
    if (!task) return;
    updateTask(task.id, patch).catch((e: Error) => Alert.alert("Couldn't save", e.message));
  };

  // Typing saves a moment after you stop.
  useEffect(() => {
    if (!task) return;
    if (textTimer.current) clearTimeout(textTimer.current);
    textTimer.current = setTimeout(() => {
      const patch: TaskInput = {};
      if (title.trim() && title.trim() !== task.title) patch.title = title.trim();
      if ((notes.trim() || null) !== (task.description || null)) patch.description = notes.trim() || null;
      if (Object.keys(patch).length) save(patch);
    }, 700);
    return () => {
      if (textTimer.current) clearTimeout(textTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, notes]);

  const reminderFor = (id: string, d: Date | null): Date | null => {
    const r = REMINDERS.find((x) => x.id === id);
    if (!r || r.before == null || !d) return null;
    return new Date(d.getTime() - r.before * 60_000);
  };
  const reminderPreset = (() => {
    if (!reminder) return "none";
    if (!due) return "custom";
    const diff = Math.round((due.getTime() - reminder.getTime()) / 60_000);
    return REMINDERS.find((r) => r.before === diff)?.id ?? "custom";
  })();

  const setDueAndSave = (d: Date | null) => {
    setDue(d);
    // Reminders tied to the due date move with it.
    const r = reminderPreset !== "none" && reminderPreset !== "custom" ? reminderFor(reminderPreset, d) : reminder;
    if (!d && repeat) setRepeat(null);
    setReminder(r);
    save({ dueAt: d ? d.toISOString() : null, ...(reminderPreset !== "custom" ? { reminderAt: r ? r.toISOString() : null } : {}), ...(!d && repeat ? { repeat: null } : {}) });
  };

  const commitSteps = (next: Subtask[]) => {
    setSteps(next);
    save({ subtasks: next.filter((s) => s.title.trim()) });
  };

  const addStep = () => {
    const v = stepDraft.trim();
    if (!v) return;
    commitSteps([...steps, { id: newId(), title: v, done: false, minutes: null }]);
    setStepDraft("");
  };

  const addLink = () => {
    let v = linkDraft.trim();
    if (!v) return;
    if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
    try {
      new URL(v);
    } catch {
      Alert.alert("That doesn't look like a link", "Paste a web address that starts with https://");
      return;
    }
    const next = [...links, { id: newId(), url: v, title: null }];
    setLinks(next);
    setLinkDraft("");
    save({ links: next });
  };

  const suggestSteps = async () => {
    if (!task) return;
    setAiBusy(true);
    try {
      const r = await api<{ steps: { title: string; minutes: number | null }[] }>("/api/ai/task-steps", { method: "POST", json: { taskId: task.id, title: title.trim(), notes } });
      if (!r.steps?.length) throw new Error("No steps came back. Try adding a few notes first.");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      commitSteps([...steps, ...r.steps.map((s) => ({ id: newId(), title: s.title, done: false, minutes: s.minutes ?? null }))]);
    } catch (e) {
      Alert.alert("Couldn't come up with steps", e instanceof Error ? e.message : "Try again in a moment.");
    } finally {
      setAiBusy(false);
    }
  };

  const newList = () => {
    const create = (name?: string) => {
      if (!name?.trim()) return;
      addList(name.trim())
        .then((l) => {
          setListId(l.id);
          save({ listId: l.id });
        })
        .catch((e: Error) => Alert.alert("Couldn't add the list", e.message));
    };
    if (Platform.OS === "ios") Alert.prompt("New list", "Group tasks and assignments however you like.", create);
    else create(`List ${lists.length + 1}`);
  };

  const add = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      await addTask({
        title: title.trim(),
        description: notes.trim() || null,
        dueAt: due ? due.toISOString() : null,
        courseId,
        priority,
        starred,
        listId,
        repeat: due ? repeat : null,
        estimateMinutes: estimate,
        reminderAt: reminder ? reminder.toISOString() : null,
        status,
        subtasks: steps.filter((s) => s.title.trim()),
        links,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (e) {
      Alert.alert("Couldn't add the task", e instanceof Error ? e.message : "Try again.");
      setBusy(false);
    }
  };

  const remove = () =>
    Alert.alert("Delete this task?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          router.back();
          deleteTask(task!.id).catch((e: Error) => Alert.alert("Couldn't delete", e.message));
        },
      },
    ]);

  const label = (s: string) => <T v="footnote" c="secondary" style={styles.label}>{s.toUpperCase()}</T>;
  const stepsDone = steps.filter((s) => s.done).length;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <View style={styles.bar}>
        <IconButton symbol="xmark" label="Close" onPress={() => router.back()} size={40} />
        <T v="headline" style={{ flex: 1, textAlign: "center" }}>
          {editing ? "Task" : "New task"}
        </T>
        {editing ? (
          <IconButton symbol={starred ? "star.fill" : "star"} color={starred ? t.gold : undefined} label={starred ? "Unstar" : "Star"} onPress={() => { setStarred(!starred); save({ starred: !starred }); }} size={40} />
        ) : (
          <GlassButton small prominent title="Add" busy={busy} disabled={!title.trim()} onPress={add} />
        )}
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <View style={styles.titleRow}>
          {editing ? (
            <CheckCircle
              done={task!.completed}
              color={t.accent}
              label={task!.completed ? "Mark not done" : "Mark done"}
              onToggle={() => setTaskDone(task!.id, !task!.completed).catch((e: Error) => Alert.alert("Couldn't update", e.message))}
              size={28}
            />
          ) : null}
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="What do you need to do?"
            placeholderTextColor={t.tertiary}
            autoFocus={!editing}
            multiline
            maxLength={300}
            style={[styles.title, { color: t.label }, editing && task!.completed && { textDecorationLine: "line-through", color: t.secondary }]}
            accessibilityLabel="Task name"
          />
        </View>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Notes"
          placeholderTextColor={t.tertiary}
          multiline
          maxLength={10000}
          style={[type.callout, styles.notes, { color: t.label, backgroundColor: t.fill }]}
        />

        {label("Status")}
        <Segmented
          values={["Not started", "In progress"]}
          selectedIndex={status === "doing" ? 1 : 0}
          onChange={(e) => {
            const s = e.nativeEvent.selectedSegmentIndex === 1 ? "doing" : null;
            setStatus(s);
            save({ status: s });
          }}
          appearance={t.dark ? "dark" : "light"}
          style={{ height: 34 }}
        />

        {label("Due")}
        <Card pad={14}>
          <View style={styles.chips}>
            <Chip label="Today" on={!!due && sameDay(due, endOfDay(0))} onPress={() => setDueAndSave(endOfDay(0))} />
            <Chip label="Tomorrow" on={!!due && sameDay(due, endOfDay(1))} onPress={() => setDueAndSave(endOfDay(1))} />
            <Chip label="Next week" on={!!due && sameDay(due, endOfDay(7))} onPress={() => setDueAndSave(endOfDay(7))} />
            <Chip label="No date" on={!due} onPress={() => setDueAndSave(null)} />
          </View>
          {due ? (
            <View style={styles.inline}>
              <T v="subhead" c="secondary" style={{ flex: 1 }}>
                Date and time
              </T>
              <DateField value={due} onChange={setDueAndSave} />
            </View>
          ) : null}
        </Card>

        {label("Class")}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hscroll}>
          <Chip label="No class" on={!courseId} onPress={() => { setCourseId(null); save({ courseId: null }); }} />
          {active.map((c) => (
            <Chip key={c.id} label={className(c)} on={courseId === c.id} color={c.color} onPress={() => { setCourseId(c.id); save({ courseId: c.id }); }} />
          ))}
        </ScrollView>

        {label("Priority")}
        <View style={styles.chips}>
          {(["high", "medium", "low"] as const).map((p) => (
            <Chip key={p} symbol="flag.fill" label={p[0].toUpperCase() + p.slice(1)} on={priority === p} color={p === "high" ? t.red : p === "medium" ? t.orange : t.accent} onPress={() => { const v = priority === p ? null : p; setPriority(v); save({ priority: v }); }} />
          ))}
          {!editing ? <Chip symbol={starred ? "star.fill" : "star"} label="Star" on={starred} color={t.gold} onPress={() => setStarred(!starred)} /> : null}
        </View>

        {label("List")}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hscroll}>
          <Chip label="No list" on={!listId} onPress={() => { setListId(null); save({ listId: null }); }} />
          {lists.map((l) => (
            <Chip key={l.id} label={l.name} on={listId === l.id} color={l.color} onPress={() => { setListId(l.id); save({ listId: l.id }); }} />
          ))}
          <Chip symbol="plus" label="New list" onPress={newList} />
        </ScrollView>

        {due ? (
          <>
            {label("Repeat")}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hscroll}>
              {REPEATS.map((r) => (
                <Chip key={r.label} symbol={r.id ? "repeat" : undefined} label={r.label} on={repeat === r.id} onPress={() => { setRepeat(r.id); save({ repeat: r.id }); }} />
              ))}
            </ScrollView>
          </>
        ) : null}

        {label("Time it takes")}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hscroll}>
          <Chip label="No estimate" on={!estimate} onPress={() => { setEstimate(null); save({ estimateMinutes: null }); }} />
          {ESTIMATES.map((m) => (
            <Chip key={m} label={m < 60 ? `${m} min` : `${m / 60} hr`} on={estimate === m} onPress={() => { setEstimate(m); save({ estimateMinutes: m }); }} />
          ))}
        </ScrollView>

        {label("Reminder")}
        <Card pad={14}>
          <View style={styles.chips}>
            {REMINDERS.filter((r) => r.before == null || due).map((r) => (
              <Chip
                key={r.id}
                symbol={r.id === "none" ? undefined : "bell.fill"}
                label={r.label}
                on={reminderPreset === r.id}
                onPress={() => {
                  const v = reminderFor(r.id, due);
                  setReminder(v);
                  save({ reminderAt: v ? v.toISOString() : null });
                }}
              />
            ))}
            <Chip
              label="Pick a time"
              on={reminderPreset === "custom"}
              onPress={() => {
                const v = reminder ?? new Date(Date.now() + 3_600_000);
                setReminder(v);
                save({ reminderAt: v.toISOString() });
              }}
            />
          </View>
          {reminderPreset === "custom" && reminder ? (
            <View style={styles.inline}>
              <T v="subhead" c="secondary" style={{ flex: 1 }}>
                Remind me
              </T>
              <DateField value={reminder} onChange={(d) => { setReminder(d); save({ reminderAt: d.toISOString() }); }} />
            </View>
          ) : null}
        </Card>

        <View style={styles.sectionHead}>
          <T v="footnote" c="secondary" style={styles.labelInline}>
            {`STEPS${steps.length ? `  ${stepsDone}/${steps.length}` : ""}`}
          </T>
          {editing ? (
            <Pressable onPress={suggestSteps} disabled={aiBusy} hitSlop={8} style={styles.ai} accessibilityRole="button">
              {aiBusy ? <ActivityIndicator size="small" /> : <Icon name="sparkles" size={13} tintColor={t.accent} />}
              <T v="footnote" c="accent" style={{ fontWeight: "600" }}>
                {steps.length ? "Suggest more steps" : "Break it into steps"}
              </T>
            </Pressable>
          ) : null}
        </View>
        <Card pad={0}>
          {steps.map((s, i) => (
            <View key={s.id} style={[styles.step, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator }]}>
              <CheckCircle done={s.done} color={t.accent} size={22} label={s.done ? `Mark ${s.title} not done` : `Mark ${s.title} done`} onToggle={() => commitSteps(steps.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))} />
              <TextInput
                value={s.title}
                onChangeText={(v) => setSteps(steps.map((x) => (x.id === s.id ? { ...x, title: v } : x)))}
                onEndEditing={() => commitSteps(steps)}
                style={[type.callout, { flex: 1, color: s.done ? t.secondary : t.label, textDecorationLine: s.done ? "line-through" : "none" }]}
                placeholder="Step"
                placeholderTextColor={t.tertiary}
              />
              {s.minutes ? <T v="caption" c="secondary">{`${s.minutes}m`}</T> : null}
              <Pressable hitSlop={10} onPress={() => commitSteps(steps.filter((x) => x.id !== s.id))} accessibilityLabel="Remove step" style={styles.remove}>
                <Icon name="minus" size={14} weight="bold" tintColor={t.tertiary} />
              </Pressable>
            </View>
          ))}
          <View style={[styles.step, steps.length > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator }]}>
            <View style={styles.plusDot}>
              <Icon name="plus" size={14} weight="bold" tintColor={t.accent} />
            </View>
            <TextInput value={stepDraft} onChangeText={setStepDraft} onSubmitEditing={addStep} submitBehavior="submit" returnKeyType="done" placeholder="Add a step" placeholderTextColor={t.tertiary} style={[type.callout, { flex: 1, color: t.label }]} />
          </View>
        </Card>

        {label(`Links${links.length ? `  ${links.length}` : ""}`)}
        <Card pad={0}>
          {links.map((l, i) => (
            <View key={l.id} style={[styles.step, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator }]}>
              <Icon name="link" size={15} tintColor={t.accent} />
              <Pressable style={{ flex: 1 }} onPress={() => openLink(l.url)} accessibilityRole="link">
                <Text numberOfLines={1} style={[type.callout, { color: t.accent, fontWeight: "500" }]}>
                  {l.title || l.url.replace(/^https?:\/\/(www\.)?/, "")}
                </Text>
              </Pressable>
              <Pressable hitSlop={10} onPress={() => { const next = links.filter((x) => x.id !== l.id); setLinks(next); save({ links: next }); }} accessibilityLabel="Remove link" style={styles.remove}>
                <Icon name="minus" size={14} weight="bold" tintColor={t.tertiary} />
              </Pressable>
            </View>
          ))}
          <View style={[styles.step, links.length > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator }]}>
            <View style={styles.plusDot}>
              <Icon name="plus" size={14} weight="bold" tintColor={t.accent} />
            </View>
            <TextInput
              value={linkDraft}
              onChangeText={setLinkDraft}
              onSubmitEditing={addLink}
              placeholder="Paste a link"
              placeholderTextColor={t.tertiary}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="done"
              style={[type.callout, { flex: 1, color: t.label }]}
            />
          </View>
        </Card>

        {editing ? (
          <>
            {task!.focusMinutes ? <T v="footnote" c="secondary" style={{ marginTop: 14, marginHorizontal: 4 }}>{`You've focused on this for ${task!.focusMinutes} minutes.`}</T> : null}
            <View style={styles.footer}>
              <GlassButton symbol="timer" title="Focus" onPress={() => router.push({ pathname: "/more/focus", params: { taskId: task!.id } } as never)} style={{ flex: 1 }} />
              <GlassButton symbol="trash" title="Delete" destructive onPress={remove} style={{ flex: 1 }} />
            </View>
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function sameDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString();
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 8 },
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 4, marginTop: 6 },
  title: { flex: 1, fontSize: 24, fontWeight: "700", letterSpacing: -0.4, paddingVertical: 8 },
  notes: { minHeight: 80, borderRadius: radius.md, borderCurve: "continuous", padding: 12, marginTop: 8, textAlignVertical: "top" },
  label: { fontWeight: "700", letterSpacing: 0.5, marginTop: 22, marginBottom: 8, marginHorizontal: 4 },
  labelInline: { fontWeight: "700", letterSpacing: 0.5 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 22, marginBottom: 8, marginHorizontal: 4 },
  ai: { flexDirection: "row", alignItems: "center", gap: 5 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hscroll: { gap: 8, paddingRight: 16 },
  inline: { flexDirection: "row", alignItems: "center", marginTop: 12 },
  step: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, minHeight: 50 },
  plusDot: { width: 44, alignItems: "center" },
  remove: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  footer: { flexDirection: "row", gap: 10, marginTop: 22 },
});
