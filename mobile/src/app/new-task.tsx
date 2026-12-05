import { useLocalSearchParams } from "expo-router";
import { TaskForm } from "../components/task-form";

export default function NewTask() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  return <TaskForm date={date} />;
}
