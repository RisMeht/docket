import { memo } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { CheckCircle } from "./check-circle";
import { Icon } from "./icon";
import { Pill } from "./ui";
import { useStore } from "../lib/store";
import { formatTime, dayDiff, dayLabel } from "../lib/dates";
import { className, isDone, isLate, statusOf } from "../lib/work";
import { type, useTheme } from "../lib/theme";
import type { Assignment, Task } from "../lib/types";

/** When, in the fewest words: "11:59 PM" in a day's list, "Tomorrow, 11:59 PM" elsewhere. */
function when(iso: string | null, showDay: boolean): string | null {
  if (!iso) return null;
  if (!showDay) return formatTime(iso);
  const d = dayLabel(iso);
  return dayDiff(iso) < -1 ? d : `${d}, ${formatTime(iso)}`;
}

/**
 * One assignment: a check in its class colour, the name, then the class and
 * time; one status chip on the right when there's something to say. Tap
 * opens it; the check marks it done.
 */
export const AssignmentRow = memo(function AssignmentRow({ a, showDay = false, compact = false }: { a: Assignment; showDay?: boolean; compact?: boolean }) {
  const t = useTheme();
  const { setAssignmentDone } = useStore();
  const done = isDone(a);
  const color = a.course?.color ?? t.accent;
  const status = statusOf(a, t);
  const flagged = (a.priority === "high" || a.starred) && !done;
  const time = when(a.dueAt, showDay);

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/assignment/[id]", params: { id: a.id } })}
      style={({ pressed }) => [styles.row, compact && styles.compact, pressed && { backgroundColor: t.platter }]}
      accessibilityRole="button"
      accessibilityLabel={`${a.name}, ${className(a.course)}${time ? `, ${time}` : ""}${status ? `, ${status.label}` : ""}`}
      accessibilityHint="Opens the assignment"
    >
      <CheckCircle
        done={done}
        color={color}
        label={done ? `Mark ${a.name} not done` : `Mark ${a.name} done`}
        onToggle={() => setAssignmentDone(a.id, !done).catch((e: Error) => Alert.alert("Couldn't update", e.message))}
      />
      <View style={styles.text}>
        <Text numberOfLines={2} style={[type.body, { color: done ? t.secondary : t.label, textDecorationLine: done && !status ? "line-through" : "none" }]}>
          {a.name}
        </Text>
        <View style={styles.meta}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text numberOfLines={1} style={[type.footnote, { color: t.secondary, flexShrink: 1 }]}>
            {className(a.course)}
            {time ? <Text style={{ color: isLate(a) ? t.red : t.secondary }}>{`  ·  ${time}`}</Text> : null}
          </Text>
          {flagged ? <Icon name="flag.fill" size={11} tintColor={t.gold} style={{ marginLeft: 6 }} /> : null}
        </View>
      </View>
      {status ? <Pill label={status.label} color={status.color} /> : null}
    </Pressable>
  );
});

export const TaskRow = memo(function TaskRow({ task, showDay = false, compact = false }: { task: Task; showDay?: boolean; compact?: boolean }) {
  const t = useTheme();
  const { setTaskDone, courses } = useStore();
  const course = task.courseId ? courses.find((c) => c.id === task.courseId) : undefined;
  const overdue = !task.completed && !!task.dueAt && dayDiff(task.dueAt) < 0;
  const time = when(task.dueAt, showDay);
  const flagged = (task.priority === "high" || task.starred) && !task.completed;

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/task/[id]", params: { id: task.id } })}
      style={({ pressed }) => [styles.row, compact && styles.compact, pressed && { backgroundColor: t.platter }]}
      accessibilityRole="button"
      accessibilityHint="Edits the task"
    >
      <CheckCircle
        done={task.completed}
        color={course?.color ?? t.accent}
        label={task.completed ? `Mark ${task.title} not done` : `Mark ${task.title} done`}
        onToggle={() => setTaskDone(task.id, !task.completed).catch((e: Error) => Alert.alert("Couldn't update", e.message))}
      />
      <View style={styles.text}>
        <Text numberOfLines={2} style={[type.body, { color: task.completed ? t.secondary : t.label, textDecorationLine: task.completed ? "line-through" : "none" }]}>
          {task.title}
        </Text>
        <View style={styles.meta}>
          <Icon name="checklist" size={11} tintColor={course?.color ?? t.tertiary} style={{ marginRight: 5 }} />
          <Text numberOfLines={1} style={[type.footnote, { color: t.secondary, flexShrink: 1 }]}>
            {course ? className(course) : "Your task"}
            {time ? <Text style={{ color: overdue ? t.red : t.secondary }}>{`  ·  ${time}`}</Text> : null}
          </Text>
          {flagged ? <Icon name="flag.fill" size={11} tintColor={t.gold} style={{ marginLeft: 6 }} /> : null}
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingLeft: 16, paddingRight: 14, paddingVertical: 12, minHeight: 62 },
  compact: { paddingVertical: 10, minHeight: 54 },
  text: { flex: 1, gap: 3 },
  meta: { flexDirection: "row", alignItems: "center" },
  dot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
});
