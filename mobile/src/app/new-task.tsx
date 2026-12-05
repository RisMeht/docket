import { useLocalSearchParams } from "expo-router";
import { TaskForm } from "../components/task-form";

/** New task, optionally for a day (Today's day picker, Calendar) or a class. */
export default function NewTask() {
  const { day, date, courseId, listId } = useLocalSearchParams<{ day?: string; date?: string; courseId?: string; listId?: string }>();
  let due: Date | null = null;
  if (date) {
    due = new Date(date);
    due.setHours(23, 59, 0, 0);
  } else if (day && Number(day) >= 0) {
    due = new Date();
    due.setDate(due.getDate() + Number(day));
    due.setHours(23, 59, 0, 0);
  }
  return <TaskForm initialDue={due} initialCourse={courseId ?? null} initialList={listId ?? null} />;
}
