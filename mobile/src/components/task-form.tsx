import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Chip, GlassButton, IconButton, T } from "./ui";
import { Icon, type IconName } from "./icon";
import { CheckCircle } from "./check-circle";
import { DateField } from "./date-field";
import { openLink } from "./rich-text";
import { Segmented } from "./segmented";
import { useStore } from "../lib/store";
import { api } from "../lib/api";
import { className } from "../lib/work";
import { inkOn, mix, type, useTheme } from "../lib/theme";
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

  const stepsDone = steps.filter((s) => s.done).length;
  const sep = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator };
  /** A row of the grouped details panel: a plain label, then its controls. */
  const field = (name: string, symbol: IconName, body: React.ReactNode, first = false) => (
    <View style={[styles.field, !first && sep]}>
      <View style={styles.fieldHead}>
        <Icon name={symbol} size={17} tintColor={t.secondary} />
        <T v="body" style={{ fontWeight: "600" }}>{name}</T>
      </View>
      {body}
    </View>
  );
  const addBg = title.trim() ? t.accent : mix(t.accent, t.solid, 0.55);
  const pickDate = () => setDueAndSave(due ?? endOfDay(2));

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <View style={styles.bar}>
        <IconButton symbol="xmark" label="Close" onPress={() => router.back()} size={44} />
        <T v="headline" style={{ flex: 1, textAlign: "center" }}>
          {editing ? "Task" : "New task"}
        </T>
        {editing ? (
          <IconButton symbol={starred ? "star.fill" : "star"} color={starred ? t.gold : undefined} label={starred ? "Unstar" : "Star"} onPress={() => { setStarred(!starred); save({ starred: !starred }); }} size={44} />
        ) : (
          <IconButton symbol={starred ? "star.fill" : "star"} color={starred ? t.gold : undefined} label={starred ? "Unstar" : "Star"} onPress={() => setStarred(!starred)} size={44} />
        )}
      </View>
      <ScrollView contentContainerStyle={[styles.content, !editing && { paddingBottom: 24 }]} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <View style={styles.titleRow}>
          {editing ? (
            <View style={{ paddingTop: 6 }}>
              <CheckCircle
                done={task!.completed}
                color={t.accent}
                label={task!.completed ? "Mark not done" : "Mark done"}
                onToggle={() => setTaskDone(task!.id, !task!.completed).catch((e: Error) => Alert.alert("Couldn't update", e.message))}
                size={28}
              />
            </View>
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

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quick} contentContainerStyle={styles.hscroll}>
          <Chip symbol="calendar" label="Today" on={!!due && sameDay(due, endOfDay(0))} onPress={() => setDueAndSave(endOfDay(0))} />
          <Chip label="Tomorrow" on={!!due && sameDay(due, endOfDay(1))} onPress={() => setDueAndSave(endOfDay(1))} />
          <Chip label="Next week" on={!!due && sameDay(due, endOfDay(7))} onPress={() => setDueAndSave(endOfDay(7))} />
          <Chip label="Pick a date" on={!!due && ![0, 1, 7].some((n) => sameDay(due, endOfDay(n)))} onPress={pickDate} />
          <Chip label="No date" on={!due} onPress={() => setDueAndSave(null)} />
        </ScrollView>
        {due ? (
          <View style={[styles.inline, { backgroundColor: t.fill }]}>
            <T v="body" c="secondary" style={{ flex: 1 }}>Due</T>
            <DateField value={due} onChange={setDueAndSave} />
          </View>
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quick} contentContainerStyle={styles.hscroll}>
          <Chip symbol="books.vertical" label="No class" on={!courseId} onPress={() => { setCourseId(null); save({ courseId: null }); }} />
          {active.map((c) => (
            <Chip key={c.id} label={className(c)} on={courseId === c.id} color={c.color} onPress={() => { setCourseId(c.id); save({ courseId: c.id }); }} />
          ))}
        </ScrollView>

        <View style={[styles.group, { backgroundColor: t.fill }]}>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Add notes"
            placeholderTextColor={t.tertiary}
            multiline
            maxLength={10000}
            style={[type.body, styles.notes, { color: t.label }]}
            accessibilityLabel="Notes"
          />
          {field("Status", "circle.lefthalf.filled", (
            <Segmented
              values={["Not started", "In progress"]}
              selectedIndex={status === "doing" ? 1 : 0}
              onChange={(e) => {
                const v = e.nativeEvent.selectedSegmentIndex === 1 ? "doing" : null;
                setStatus(v);
                save({ status: v });
              }}
              appearance={t.dark ? "dark" : "light"}
              style={{ height: 36 }}
            />
          ))}
          {field("Priority", "flag", (
            <View style={styles.chips}>
              {(["high", "medium", "low"] as const).map((p) => (
                <Chip key={p} symbol="flag.fill" label={p[0].toUpperCase() + p.slice(1)} on={priority === p} color={p === "high" ? t.red : p === "medium" ? t.gold : t.accent} onPress={() => { const v = priority === p ? null : p; setPriority(v); save({ priority: v }); }} />
              ))}
            </View>
          ))}
          {field("List", "list.bullet", (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hscroll}>
              <Chip label="No list" on={!listId} onPress={() => { setListId(null); save({ listId: null }); }} />
              {lists.map((l) => (
                <Chip key={l.id} label={l.name} on={listId === l.id} color={l.color} onPress={() => { setListId(l.id); save({ listId: l.id }); }} />
              ))}
              <Chip symbol="plus" label="New list" onPress={newList} />
            </ScrollView>
          ))}
          {due
            ? field("Repeat", "repeat", (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hscroll}>
                  {REPEATS.map((r) => (
                    <Chip key={r.label} label={r.label} on={repeat === r.id} onPress={() => { setRepeat(r.id); save({ repeat: r.id }); }} />
                  ))}
                </ScrollView>
              ))
            : null}
          {field("Time it takes", "clock", (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hscroll}>
              <Chip label="No estimate" on={!estimate} onPress={() => { setEstimate(null); save({ estimateMinutes: null }); }} />
              {ESTIMATES.map((m) => (
                <Chip key={m} label={m < 60 ? `${m} min` : `${m / 60} hr`} on={estimate === m} onPress={() => { setEstimate(m); save({ estimateMinutes: m }); }} />
              ))}
            </ScrollView>
          ))}
          {field("Reminder", "bell", (
            <>
              <View style={styles.chips}>
                {REMINDERS.filter((r) => r.before == null || due).map((r) => (
                  <Chip
                    key={r.id}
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
                <View style={[styles.inline, { marginTop: 8, paddingHorizontal: 0 }]}>
                  <T v="body" c="secondary" style={{ flex: 1 }}>Remind me</T>
                  <DateField value={reminder} onChange={(d) => { setReminder(d); save({ reminderAt: d.toISOString() }); }} />
                </View>
              ) : null}
            </>
          ))}
        </View>

        <View style={styles.sectionHead}>
          <T v="title3" style={{ fontWeight: "700" }}>{steps.length ? `Steps  ${stepsDone}/${steps.length}` : "Steps"}</T>
          {editing ? (
            <Pressable onPress={suggestSteps} disabled={aiBusy} hitSlop={8} style={styles.ai} accessibilityRole="button">
              {aiBusy ? <ActivityIndicator size="small" /> : <Icon name="list.bullet.indent" size={15} tintColor={t.accent} />}
              <T v="subhead" c="accent" style={{ fontWeight: "600" }}>
                {steps.length ? "Suggest more" : "Break it into steps"}
              </T>
            </Pressable>
          ) : null}
        </View>
        <View style={[styles.group, { backgroundColor: t.fill, paddingVertical: 0 }]}>
          {steps.map((s, i) => (
            <View key={s.id} style={[styles.step, i > 0 && sep]}>
              <CheckCircle done={s.done} color={t.accent} size={22} label={s.done ? `Mark ${s.title} not done` : `Mark ${s.title} done`} onToggle={() => commitSteps(steps.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))} />
              <TextInput
                value={s.title}
                onChangeText={(v) => setSteps(steps.map((x) => (x.id === s.id ? { ...x, title: v } : x)))}
                onEndEditing={() => commitSteps(steps)}
                style={[type.body, { flex: 1, color: s.done ? t.secondary : t.label, textDecorationLine: s.done ? "line-through" : "none" }]}
                placeholder="Step"
                placeholderTextColor={t.tertiary}
              />
              {s.minutes ? <T v="footnote" c="secondary">{`${s.minutes}m`}</T> : null}
              <Pressable hitSlop={6} onPress={() => commitSteps(steps.filter((x) => x.id !== s.id))} accessibilityLabel="Remove step" style={styles.remove}>
                <Icon name="minus.circle" size={18} tintColor={t.tertiary} />
              </Pressable>
            </View>
          ))}
          <View style={[styles.step, steps.length > 0 && sep]}>
            <View style={styles.plusDot}>
              <Icon name="plus" size={16} weight="bold" tintColor={t.accent} />
            </View>
            <TextInput value={stepDraft} onChangeText={setStepDraft} onSubmitEditing={addStep} submitBehavior="submit" returnKeyType="done" placeholder="Add a step" placeholderTextColor={t.tertiary} style={[type.body, { flex: 1, color: t.label }]} />
          </View>
        </View>

        <View style={styles.sectionHead}>
          <T v="title3" style={{ fontWeight: "700" }}>{links.length ? `Links  ${links.length}` : "Links"}</T>
        </View>
        <View style={[styles.group, { backgroundColor: t.fill, paddingVertical: 0 }]}>
          {links.map((l, i) => (
            <View key={l.id} style={[styles.step, i > 0 && sep]}>
              <View style={styles.plusDot}>
                <Icon name="link" size={16} tintColor={t.accent} />
              </View>
              <Pressable style={{ flex: 1 }} onPress={() => openLink(l.url)} accessibilityRole="link">
                <Text numberOfLines={1} style={[type.body, { color: t.accent, fontWeight: "500" }]}>
                  {l.title || l.url.replace(/^https?:\/\/(www\.)?/, "")}
                </Text>
              </Pressable>
              <Pressable hitSlop={6} onPress={() => { const next = links.filter((x) => x.id !== l.id); setLinks(next); save({ links: next }); }} accessibilityLabel="Remove link" style={styles.remove}>
                <Icon name="minus.circle" size={18} tintColor={t.tertiary} />
              </Pressable>
            </View>
          ))}
          <View style={[styles.step, links.length > 0 && sep]}>
            <View style={styles.plusDot}>
              <Icon name="plus" size={16} weight="bold" tintColor={t.accent} />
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
              style={[type.body, { flex: 1, color: t.label }]}
            />
          </View>
        </View>

        {editing ? (
          <>
            {task!.focusMinutes ? <T v="subhead" c="secondary" style={{ marginTop: 16, marginHorizontal: 4 }}>{`You've focused on this for ${task!.focusMinutes} minutes.`}</T> : null}
            <View style={styles.footer}>
              <GlassButton symbol="timer" title="Focus" onPress={() => router.push({ pathname: "/more/focus", params: { taskId: task!.id } } as never)} style={{ flex: 1 }} />
              <GlassButton symbol="trash" title="Delete" destructive onPress={remove} style={{ flex: 1 }} />
            </View>
          </>
        ) : null}
      </ScrollView>
      {!editing ? (
        <View style={styles.addWrap}>
          <Pressable
            onPress={add}
            disabled={!title.trim() || busy}
            accessibilityRole="button"
            accessibilityLabel="Add task"
            accessibilityState={{ disabled: !title.trim() || busy }}
            style={({ pressed }) => [styles.addBtn, { backgroundColor: addBg, opacity: pressed ? 0.85 : 1 }]}
          >
            {busy ? <ActivityIndicator color={inkOn(t.accent)} /> : <Text style={[type.headline, { color: inkOn(addBg) }]}>Add task</Text>}
          </Pressable>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

function sameDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString();
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 4, marginTop: 8 },
  title: { flex: 1, fontSize: 28, lineHeight: 34, fontWeight: "700", letterSpacing: 0.2, paddingVertical: 8 },
  quick: { marginHorizontal: -16, marginTop: 16 },
  hscroll: { gap: 8, paddingHorizontal: 16 },
  inline: { flexDirection: "row", alignItems: "center", marginTop: 8, borderRadius: 16, paddingHorizontal: 16, minHeight: 52, borderCurve: "continuous" },
  group: { marginTop: 24, borderRadius: 24, borderCurve: "continuous", paddingVertical: 4, overflow: "hidden" },
  notes: { minHeight: 88, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, textAlignVertical: "top" },
  field: { paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  fieldHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 24, marginHorizontal: 4, marginBottom: -12 },
  ai: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  step: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, minHeight: 52 },
  plusDot: { width: 32, alignItems: "center" },
  remove: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  footer: { flexDirection: "row", gap: 12, marginTop: 24 },
  addWrap: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24 },
  addBtn: { height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", borderCurve: "continuous" },
});
