import { memo } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { CheckCircle } from "./check-circle";
import { useStore, isDone } from "../lib/store";
import { formatTime, dueLabel, dayDiff, dayLabel } from "../lib/dates";
import { type, useTheme, type Theme } from "../lib/theme";
import type { Assignment, Task } from "../lib/types";

function priorityMark(p: Assignment["priority"], t: Theme) {
  if (p === "high") return { text: "!!! ", color: t.red };
  if (p === "medium") return { text: "!! ", color: t.gold };
  if (p === "low") return { text: "! ", color: t.secondary };
  return null;
}

/** What the second line says: the class, then when, then trouble. */
function meta(a: Assignment, showDay: boolean, hideClass: boolean) {
  const when = !a.dueAt ? null : !showDay ? formatTime(a.dueAt) : dayDiff(a.dueAt) < 0 ? dayLabel(a.dueAt) : dueLabel(a.dueAt);
  return [hideClass ? null : a.course?.name, when].filter(Boolean).join(" · ") || "No due date";
}

export const AssignmentRow = memo(function AssignmentRow({ a, showDay = false, hideClass = false }: { a: Assignment; showDay?: boolean; hideClass?: boolean }) {
  const t = useTheme();
  const { setAssignmentDone } = useStore();
  const done = isDone(a);
  const mark = priorityMark(a.priority, t);
  const late = a.status === "missing" || a.status === "overdue";
  const color = a.course?.color ?? t.accent;

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/assignment/[id]", params: { id: a.id } })}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.cardPressed }]}
      accessibilityRole="button"
      accessibilityHint="Opens the assignment"
    >
      <CheckCircle
        done={done}
        color={color}
        label={done ? `Mark ${a.name} not done` : `Mark ${a.name} done`}
        onToggle={() => setAssignmentDone(a.id, !done).catch((e: Error) => Alert.alert("Couldn't update", e.message))}
      />
      <View style={styles.text}>
        <Text numberOfLines={2} style={[type.body, { color: done ? t.secondary : t.label }]}>
          {mark ? <Text style={{ color: mark.color, fontWeight: "600" }}>{mark.text}</Text> : null}
          {a.name}
        </Text>
        <View style={styles.metaLine}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text numberOfLines={1} style={[type.subhead, { color: t.secondary, flexShrink: 1 }]}>
            {late && !done ? <Text style={{ color: t.red, fontWeight: "600" }}>{a.status === "missing" ? "Missing · " : "Late · "}</Text> : null}
            {meta(a, showDay, hideClass)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

export const TaskRow = memo(function TaskRow({ task }: { task: Task }) {
  const t = useTheme();
  const { setTaskDone, courses } = useStore();
  const course = task.courseId ? courses.find((c) => c.id === task.courseId) : undefined;
  const mark = priorityMark(task.priority, t);
  const overdue = !task.completed && task.dueAt && dayDiff(task.dueAt) < 0;
  const sub = [course?.name ?? "Personal", task.dueAt ? formatTime(task.dueAt) : null].filter(Boolean).join(" · ");

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/task/[id]", params: { id: task.id } })}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.cardPressed }]}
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
        <Text numberOfLines={2} style={[type.body, { color: task.completed ? t.secondary : t.label }]}>
          {mark ? <Text style={{ color: mark.color, fontWeight: "600" }}>{mark.text}</Text> : null}
          {task.title}
        </Text>
        <View style={styles.metaLine}>
          <View style={[styles.dot, { backgroundColor: course?.color ?? t.tertiary }]} />
          <Text numberOfLines={1} style={[type.subhead, { color: overdue ? t.red : t.secondary }]}>
            {sub}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: 16, paddingLeft: 16, paddingRight: 18, paddingVertical: 12, minHeight: 60 },
  text: { flex: 1, gap: 3, paddingTop: 1 },
  metaLine: { flexDirection: "row", alignItems: "center" },
  dot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
});
