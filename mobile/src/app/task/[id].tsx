import { useLocalSearchParams } from "expo-router";
import { TaskForm } from "../../components/task-form";
import { Empty } from "../../components/empty";
import { useStore } from "../../lib/store";

export default function EditTask() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const task = useStore().tasks.find((k) => k.id === id);
  return task ? <TaskForm task={task} /> : <Empty symbol="questionmark.folder" title="This task was deleted" />;
}
