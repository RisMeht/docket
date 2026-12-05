import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Chip, Glass, GlassButton, IconButton, T } from "./ui";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { ArtCover } from "./art-cover";
import { PickMenu } from "./pick-menu";
import { Icon } from "./icon";
import { CheckCircle } from "./check-circle";
import { DateField } from "./date-field";
import { openLink } from "./rich-text";
import { Segmented } from "./segmented";
import { useStore } from "../lib/store";
import { api } from "../lib/api";
import { className } from "../lib/work";
import { type, useTheme } from "../lib/theme";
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

/** A soft edge in the sheet colour: rising to solid (bottom bar) or fading
 * out downward from solid (top edge). */
function Fade({ color, style, down }: { color: string; style: object; down?: boolean }) {
  const id = down ? "tf-down" : "tf-up";
  return (
    <View style={style} pointerEvents="none">
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={down ? 1 : 0} />
            <Stop offset="0.35" stopColor={color} stopOpacity={down ? 0.6 : 1} />
            <Stop offset="1" stopColor={color} stopOpacity={down ? 0 : 1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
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
  const list = lists.find((l) => l.id === listId);
  const minutesLabel = (m: number) => (m < 60 ? `${m} min` : `${m / 60} hr`);
  const reminderLabel = reminderPreset === "custom" ? "Custom time" : (REMINDERS.find((r) => r.id === reminderPreset)?.label ?? "None");
  const dueChip = (label: string, d: Date | null, on: boolean) => <Chip key={label} label={label} on={on} onPress={() => setDueAndSave(d)} />;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <View style={styles.bar}>
        <IconButton symbol="xmark" label="Close" onPress={() => router.back()} size={44} />
        <View style={{ flex: 1 }} />
        {editing ? <IconButton symbol={starred ? "star.fill" : "star"} color={starred ? t.gold : undefined} label={starred ? "Unstar" : "Star"} onPress={() => { setStarred(!starred); save({ starred: !starred }); }} size={44} /> : null}
      </View>
      <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        {!editing ? (
          <T v="largeTitle" accessibilityRole="header" style={styles.screenTitle}>
            New task
          </T>
        ) : null}

        {/* The title first and big, with notes in the same panel. */}
        <Glass style={styles.panel}>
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
              maxFontSizeMultiplier={1.5}
              style={[styles.title, { color: t.label }, editing && task!.completed && { textDecorationLine: "line-through", color: t.secondary }]}
              accessibilityLabel="Task name"
            />
          </View>
          <View style={[styles.sep, { backgroundColor: t.separator }]} />
          <TextInput value={notes} onChangeText={setNotes} placeholder="Notes" placeholderTextColor={t.tertiary} multiline maxLength={10000} style={[type.body, styles.notes, { color: t.label }]} accessibilityLabel="Notes" />
        </Glass>

        {/* Quick picks: when, and which class. */}
        <T v="title2" style={styles.section}>When</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hscrollOuter} contentContainerStyle={styles.hscroll}>
          {dueChip("Today", endOfDay(0), !!due && sameDay(due, endOfDay(0)))}
          {dueChip("Tomorrow", endOfDay(1), !!due && sameDay(due, endOfDay(1)))}
          {dueChip("Next week", endOfDay(7), !!due && sameDay(due, endOfDay(7)))}
          {dueChip("No date", null, !due)}
        </ScrollView>
        {due ? (
          <Glass style={[styles.panel, { marginTop: 12 }]}>
            <View style={styles.optRow}>
              <Icon name="calendar" size={18} tintColor={t.secondary} />
              <T v="body" style={{ flex: 1 }}>Due</T>
              <DateField value={due} onChange={setDueAndSave} />
            </View>
          </Glass>
        ) : null}

        <T v="title2" style={styles.section}>Class</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hscrollOuter} contentContainerStyle={styles.hscroll}>
          <Chip label="No class" on={!courseId} onPress={() => { setCourseId(null); save({ courseId: null }); }} />
          {[...active].sort((a, b) => Number(b.id === initialCourse) - Number(a.id === initialCourse)).map((c) => (
            <ClassChip key={c.id} label={className(c)} color={c.color || t.accent} seed={c.id} on={courseId === c.id} onPress={() => { setCourseId(c.id); save({ courseId: c.id }); }} />
          ))}
        </ScrollView>

        {/* Everything else, grouped in one panel of native controls. */}
        <T v="title2" style={styles.section}>Details</T>
        <Glass style={styles.panel}>
          <View style={styles.optRow}>
            <Icon name="circle.dashed" size={18} tintColor={t.secondary} />
            <T v="body" style={{ flex: 1 }}>Status</T>
            <Segmented values={["To do", "Doing"]} selectedIndex={status === "doing" ? 1 : 0} onChange={(e) => { const v = e.nativeEvent.selectedSegmentIndex === 1 ? "doing" : null; setStatus(v); save({ status: v }); }} appearance={t.dark ? "dark" : "light"} style={{ width: 150, height: 32 }} />
          </View>
          <Sep />
          <View style={styles.optRow}>
            <Icon name="flag" size={18} tintColor={priority === "high" ? t.red : priority === "medium" ? t.orange : t.secondary} />
            <T v="body" style={{ flex: 1 }}>Priority</T>
            <PickMenu title="Priority" value={priority ? priority[0].toUpperCase() + priority.slice(1) : "None"} options={([null, "high", "medium", "low"] as const).map((p) => ({ label: p ? p[0].toUpperCase() + p.slice(1) : "None", selected: priority === p, onPress: () => { setPriority(p); save({ priority: p }); } }))} />
          </View>
          <Sep />
          <View style={styles.optRow}>
            <Icon name="star" size={18} tintColor={starred ? t.gold : t.secondary} />
            <T v="body" style={{ flex: 1 }}>Star</T>
            <Switch value={starred} onValueChange={(v) => { Haptics.selectionAsync(); setStarred(v); save({ starred: v }); }} trackColor={{ true: t.accent }} />
          </View>
          <Sep />
          <View style={styles.optRow}>
            <Icon name="list.bullet" size={18} tintColor={t.secondary} />
            <T v="body" style={{ flex: 1 }}>List</T>
            <PickMenu title="List" value={list?.name ?? "None"} options={[{ label: "None", selected: !listId, onPress: () => { setListId(null); save({ listId: null }); } }, ...lists.map((l) => ({ label: l.name, selected: listId === l.id, onPress: () => { setListId(l.id); save({ listId: l.id }); } })), { label: "New list…", icon: "plus", onPress: newList }]} />
          </View>
          {due ? (
            <>
              <Sep />
              <View style={styles.optRow}>
                <Icon name="repeat" size={18} tintColor={t.secondary} />
                <T v="body" style={{ flex: 1 }}>Repeat</T>
                <PickMenu title="Repeat" value={REPEATS.find((r) => r.id === repeat)?.label ?? "Never"} options={REPEATS.map((r) => ({ label: r.label, selected: repeat === r.id, onPress: () => { setRepeat(r.id); save({ repeat: r.id }); } }))} />
              </View>
            </>
          ) : null}
          <Sep />
          <View style={styles.optRow}>
            <Icon name="hourglass" size={18} tintColor={t.secondary} />
            <T v="body" style={{ flex: 1 }}>Time it takes</T>
            <PickMenu title="Time it takes" value={estimate ? minutesLabel(estimate) : "None"} options={[{ label: "None", selected: !estimate, onPress: () => { setEstimate(null); save({ estimateMinutes: null }); } }, ...ESTIMATES.map((m) => ({ label: minutesLabel(m), selected: estimate === m, onPress: () => { setEstimate(m); save({ estimateMinutes: m }); } }))]} />
          </View>
          <Sep />
          <View style={styles.optRow}>
            <Icon name="bell" size={18} tintColor={t.secondary} />
            <T v="body" style={{ flex: 1 }}>Reminder</T>
            <PickMenu
              title="Reminder"
              value={reminderLabel}
              options={[
                ...REMINDERS.filter((r) => r.before == null || due).map((r) => ({ label: r.label, selected: reminderPreset === r.id, onPress: () => { const v = reminderFor(r.id, due); setReminder(v); save({ reminderAt: v ? v.toISOString() : null }); } })),
                { label: "Pick a time", selected: reminderPreset === "custom", onPress: () => { const v = reminder ?? new Date(Date.now() + 3_600_000); setReminder(v); save({ reminderAt: v.toISOString() }); } },
              ]}
            />
          </View>
          {reminderPreset === "custom" && reminder ? (
            <>
              <Sep />
              <View style={styles.optRow}>
                <Icon name="clock" size={18} tintColor={t.secondary} />
                <T v="body" style={{ flex: 1 }}>Remind me</T>
                <DateField value={reminder} onChange={(d) => { setReminder(d); save({ reminderAt: d.toISOString() }); }} />
              </View>
            </>
          ) : null}
        </Glass>

        <View style={styles.sectionHead}>
          <T v="title2" style={{ flexShrink: 1 }}>{steps.length ? `Steps ${stepsDone}/${steps.length}` : "Steps"}</T>
          {editing ? (
            <Pressable onPress={suggestSteps} disabled={aiBusy} hitSlop={8} style={styles.ai} accessibilityRole="button">
              {aiBusy ? <ActivityIndicator size="small" /> : <Icon name="sparkles" size={15} tintColor={t.accent} />}
              <T v="subhead" c="accent" style={{ fontWeight: "600" }}>
                {steps.length ? "Suggest more" : "Break it into steps"}
              </T>
            </Pressable>
          ) : null}
        </View>
        <Glass style={styles.panel}>
          {steps.map((s, i) => (
            <View key={s.id}>
              {i > 0 ? <Sep inset={52} /> : null}
              <View style={styles.step}>
                <CheckCircle done={s.done} color={t.accent} size={24} label={s.done ? `Mark ${s.title} not done` : `Mark ${s.title} done`} onToggle={() => commitSteps(steps.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))} />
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
            </View>
          ))}
          {steps.length ? <Sep inset={52} /> : null}
          <View style={styles.step}>
            <View style={styles.plusDot}>
              <Icon name="plus" size={16} weight="semibold" tintColor={t.accent} />
            </View>
            <TextInput value={stepDraft} onChangeText={setStepDraft} onSubmitEditing={addStep} submitBehavior="submit" returnKeyType="done" placeholder="Add a step" placeholderTextColor={t.tertiary} style={[type.body, { flex: 1, color: t.label }]} />
          </View>
        </Glass>

        <T v="title2" style={styles.section}>{links.length ? `Links ${links.length}` : "Links"}</T>
        <Glass style={styles.panel}>
          {links.map((l, i) => (
            <View key={l.id}>
              {i > 0 ? <Sep inset={52} /> : null}
              <View style={styles.step}>
                <View style={styles.plusDot}>
                  <Icon name="link" size={16} tintColor={t.accent} />
                </View>
                <Pressable style={{ flex: 1, minHeight: 44, justifyContent: "center" }} onPress={() => openLink(l.url)} accessibilityRole="link">
                  <Text numberOfLines={1} style={[type.body, { color: t.accent }]}>
                    {l.title || l.url.replace(/^https?:\/\/(www\.)?/, "")}
                  </Text>
                </Pressable>
                <Pressable hitSlop={6} onPress={() => { const next = links.filter((x) => x.id !== l.id); setLinks(next); save({ links: next }); }} accessibilityLabel="Remove link" style={styles.remove}>
                  <Icon name="minus.circle" size={18} tintColor={t.tertiary} />
                </Pressable>
              </View>
            </View>
          ))}
          {links.length ? <Sep inset={52} /> : null}
          <View style={styles.step}>
            <View style={styles.plusDot}>
              <Icon name="plus" size={16} weight="semibold" tintColor={t.accent} />
            </View>
            <TextInput value={linkDraft} onChangeText={setLinkDraft} onSubmitEditing={addLink} placeholder="Paste a link" placeholderTextColor={t.tertiary} autoCapitalize="none" autoCorrect={false} keyboardType="url" returnKeyType="done" style={[type.body, { flex: 1, color: t.label }]} />
          </View>
        </Glass>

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
      {/* Rows soften as they pass under the close button instead of being cut. */}
      <Fade color={t.background} style={styles.topFade} down />
      </View>
      {!editing ? (
        <View style={styles.addBar}>
          {/* Content scrolls under a fade, never visible through the button. */}
          <Fade color={t.background} style={StyleSheet.absoluteFill} />
          {/* A solid backing, so a dimmed (empty title) button never shows rows through it. */}
          <View style={[styles.addBacking, { backgroundColor: t.background }]}>
            <GlassButton prominent title="Add task" busy={busy} disabled={!title.trim()} onPress={add} />
          </View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

function Sep({ inset = 50 }: { inset?: number }) {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, marginLeft: inset, backgroundColor: t.separator }} />;
}

/** A class choice; the picked one wears the class's textured artwork. */
function ClassChip({ label, color, seed, on, onPress }: { label: string; color: string; seed: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={({ pressed }) => [styles.classChip, { backgroundColor: on ? "transparent" : t.fill, opacity: pressed ? 0.8 : 1 }]}
    >
      {on ? <ArtCover color={color} seed={seed} width={240} height={60} style={StyleSheet.absoluteFill} /> : <View style={[styles.classDot, { backgroundColor: color }]} />}
      <Text numberOfLines={1} style={[type.subhead, { color: on ? "#fff" : t.label, fontWeight: "600", maxWidth: 200 }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function sameDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString();
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  content: { paddingHorizontal: 16, paddingBottom: 120 },
  screenTitle: { marginTop: 4, marginBottom: 16, marginHorizontal: 4 },
  panel: { overflow: "hidden" },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 4, paddingHorizontal: 12, paddingTop: 8 },
  title: { flex: 1, fontSize: 28, lineHeight: 34, fontWeight: "700", letterSpacing: -0.5, paddingVertical: 10, paddingHorizontal: 4, minHeight: 56 },
  sep: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },
  notes: { minHeight: 72, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, textAlignVertical: "top" },
  section: { marginTop: 24, marginBottom: 12, marginHorizontal: 4 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 24, marginBottom: 12, marginHorizontal: 4 },
  ai: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  hscrollOuter: { marginHorizontal: -16, flexGrow: 0 },
  hscroll: { gap: 8, paddingHorizontal: 16 },
  optRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, minHeight: 52 },
  step: { flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 4, paddingRight: 8, minHeight: 52 },
  plusDot: { width: 44, alignItems: "center" },
  remove: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  footer: { flexDirection: "row", gap: 10, marginTop: 24 },
  addBacking: { borderRadius: 999, borderCurve: "continuous" },
  topFade: { position: "absolute", top: 0, left: 0, right: 0, height: 20 },
  addBar: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 28, paddingBottom: 28 },
  classChip: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, overflow: "hidden" },
  classDot: { width: 10, height: 10, borderRadius: 5 },
});
