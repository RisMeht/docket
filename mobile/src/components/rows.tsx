import { memo } from "react";
import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { CheckCircle, StrikeText, useCheckOff } from "./check-circle";
import { celebrateIfDayDone } from "./celebration";
import { Icon } from "./icon";
import { Pill } from "./ui";
import { useStore, isDone } from "../lib/store";
import { formatTime, dueLabel, dayDiff, dayLabel } from "../lib/dates";
import { className, statusOf } from "../lib/work";
import { readable, type, useTheme, type Theme } from "../lib/theme";
import type { Assignment, Task } from "../lib/types";

function flagColor(p: Assignment["priority"], t: Theme) {
  return p === "high" ? t.red : p === "medium" ? t.orange : p === "low" ? t.accent : null;
}

/** A native action sheet (iOS) or alert (Android) of row actions. */
export function rowMenu(title: string, actions: { label: string; destructive?: boolean; run: () => void }[]) {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  if (Platform.OS === "ios") {
    const options = [...actions.map((a) => a.label), "Cancel"];
    ActionSheetIOS.showActionSheetWithOptions(
      { title, options, cancelButtonIndex: options.length - 1, destructiveButtonIndex: actions.map((a, i) => (a.destructive ? i : -1)).filter((i) => i >= 0) },
      (i) => actions[i]?.run(),
    );
  } else {
    Alert.alert(title, undefined, [...actions.map((a) => ({ text: a.label, style: a.destructive ? ("destructive" as const) : ("default" as const), onPress: a.run })), { text: "Cancel", style: "cancel" as const }]);
  }
}

const fail = (e: Error) => Alert.alert("Couldn't update", e.message);

/** An assignment in a list: check it off, tap for details, hold for more. */
export const AssignmentRow = memo(function AssignmentRow({ a, showDay = false, hideClass = false }: { a: Assignment; showDay?: boolean; hideClass?: boolean }) {
  const t = useTheme();
  const { setAssignmentDone, updateAssignment } = useStore();
  const check = useCheckOff(isDone(a), (next) =>
    setAssignmentDone(a.id, next)
      .then(() => next && celebrateIfDayDone())
      .catch(fail),
  );
  const done = check.shown;
  const color = a.course?.color ?? t.accent;
  const flag = flagColor(a.priority, t);
  const status = statusOf(a, t);
  const when = !a.dueAt ? "No due date" : !showDay ? formatTime(a.dueAt) : dayDiff(a.dueAt) < 0 ? `${dayLabel(a.dueAt)}, ${formatTime(a.dueAt)}` : dueLabel(a.dueAt).replace(/^Due /, "");

  const menu = () =>
    rowMenu(a.name, [
      { label: done ? "Mark not done" : "Mark done", run: () => setAssignmentDone(a.id, !done).catch(fail) },
      { label: a.starred ? "Unstar" : "Star", run: () => updateAssignment(a.id, { starred: !a.starred }).catch(fail) },
      { label: "Set priority", run: () => priorityMenu(a.priority, (priority) => updateAssignment(a.id, { priority }).catch(fail)) },
      { label: a.hidden ? "Unhide" : "Hide", destructive: !a.hidden, run: () => updateAssignment(a.id, { hidden: !a.hidden }).catch(fail) },
    ]);

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/assignment/[id]", params: { id: a.id } })}
      onLongPress={menu}
      delayLongPress={350}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.platter }, a.hidden && { opacity: 0.5 }]}
      accessibilityRole="button"
      accessibilityLabel={`${a.name}, ${className(a.course)}, ${when}`}
      accessibilityHint="Opens the assignment. Hold for more actions."
    >
      <CheckCircle done={done} color={color} label={done ? `Mark ${a.name} not done` : `Mark ${a.name} done`} onToggle={check.toggle} />
      <View style={styles.text}>
        <View style={styles.titleLine}>
          <StrikeText done={done} color={t.label} style={[type.body, styles.title]}>
            {a.name}
          </StrikeText>
          {a.starred ? <Icon name="star.fill" size={13} tintColor={t.gold} /> : null}
          {flag ? <Icon name="flag.fill" size={12} tintColor={flag} /> : null}
        </View>
        <View style={styles.metaLine}>
          {!hideClass ? (
            <>
              <View style={[styles.dot, { backgroundColor: color }]} />
              <Text numberOfLines={1} style={[type.footnote, { color: readable(color, t), fontWeight: "600", flexShrink: 1 }]}>
                {className(a.course)}
              </Text>
              <Text style={[type.footnote, { color: t.tertiary }]}>·</Text>
            </>
          ) : null}
          <Text numberOfLines={1} style={[type.footnote, { color: t.secondary, flexShrink: 0 }]}>
            {when}
          </Text>
        </View>
      </View>
      {status ? <Pill label={status.label} color={status.color} symbol={status.symbol} /> : null}
    </Pressable>
  );
});

export function priorityMenu(current: Task["priority"], pick: (p: Task["priority"]) => void) {
  rowMenu("Priority", [
    { label: `${current === "high" ? "✓ " : ""}High`, run: () => pick("high") },
    { label: `${current === "medium" ? "✓ " : ""}Medium`, run: () => pick("medium") },
    { label: `${current === "low" ? "✓ " : ""}Low`, run: () => pick("low") },
    { label: `${!current ? "✓ " : ""}None`, run: () => pick(null) },
  ]);
}

/** A task in a list. */
export const TaskRow = memo(function TaskRow({ task, showDay = false }: { task: Task; showDay?: boolean }) {
  const t = useTheme();
  const { courses, setTaskDone, updateTask, deleteTask } = useStore();
  const course = task.courseId ? courses.find((c) => c.id === task.courseId) : undefined;
  const color = course?.color ?? t.accent;
  const flag = flagColor(task.priority, t);
  const check = useCheckOff(task.completed, (next) =>
    setTaskDone(task.id, next)
      .then(() => next && celebrateIfDayDone())
      .catch(fail),
  );
  const steps = task.subtasks ?? [];
  const stepsDone = steps.filter((s) => s.done).length;
  const late = !task.completed && task.dueAt && new Date(task.dueAt).getTime() < Date.now();
  const when = task.dueAt ? (showDay || dayDiff(task.dueAt) !== 0 ? `${dayLabel(task.dueAt)}, ${formatTime(task.dueAt)}` : formatTime(task.dueAt)) : null;

  const menu = () =>
    rowMenu(task.title, [
      { label: task.completed ? "Mark not done" : "Mark done", run: () => setTaskDone(task.id, !task.completed).catch(fail) },
      { label: task.starred ? "Unstar" : "Star", run: () => updateTask(task.id, { starred: !task.starred }).catch(fail) },
      { label: task.status === "doing" ? "Mark not started" : "Mark in progress", run: () => updateTask(task.id, { status: task.status === "doing" ? null : "doing" }).catch(fail) },
      { label: "Set priority", run: () => priorityMenu(task.priority, (priority) => updateTask(task.id, { priority }).catch(fail)) },
      { label: "Delete", destructive: true, run: () => deleteTask(task.id).catch(fail) },
    ]);

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/task/[id]", params: { id: task.id } })}
      onLongPress={menu}
      delayLongPress={350}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.platter }]}
      accessibilityRole="button"
      accessibilityHint="Opens the task. Hold for more actions."
    >
      <CheckCircle done={check.shown} color={color} label={check.shown ? `Mark ${task.title} not done` : `Mark ${task.title} done`} onToggle={check.toggle} />
      <View style={styles.text}>
        <View style={styles.titleLine}>
          <StrikeText done={check.shown} color={t.label} style={[type.body, styles.title]}>
            {task.title}
          </StrikeText>
          {task.starred ? <Icon name="star.fill" size={13} tintColor={t.gold} /> : null}
          {flag ? <Icon name="flag.fill" size={12} tintColor={flag} /> : null}
        </View>
        <View style={styles.metaLine}>
          <Icon name="checklist" size={11} tintColor={t.tertiary} />
          <Text numberOfLines={1} style={[type.footnote, { color: course ? readable(color, t) : t.secondary, fontWeight: course ? "600" : "400", flexShrink: 1 }]}>
            {course ? className(course) : "Task"}
          </Text>
          {when ? (
            <>
              <Text style={[type.footnote, { color: t.tertiary }]}>·</Text>
              <Text numberOfLines={1} style={[type.footnote, { color: late ? t.red : t.secondary }]}>
                {when}
              </Text>
            </>
          ) : null}
          {steps.length ? (
            <>
              <Text style={[type.footnote, { color: t.tertiary }]}>·</Text>
              <Text style={[type.footnote, { color: t.secondary, fontVariant: ["tabular-nums"] }]}>{`${stepsDone}/${steps.length}`}</Text>
            </>
          ) : null}
        </View>
      </View>
      {task.status === "doing" && !task.completed ? <Pill label="In progress" color={t.purple} /> : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 6, paddingRight: 14, paddingVertical: 8, minHeight: 60 },
  text: { flex: 1, gap: 3 },
  titleLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  title: { flexShrink: 1, fontWeight: "500" },
  metaLine: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
});
