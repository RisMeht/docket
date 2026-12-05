import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { TaskForm } from "../../components/task-form";
import { EmptyScreen } from "../../components/ui";
import { useStore } from "../../lib/store";

export default function EditTask() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const task = useStore().tasks.find((k) => k.id === id);
  return task ? (
    <TaskForm task={task} />
  ) : (
    <View style={{ padding: 24 }}>
      <EmptyScreen symbol="questionmark.folder" title="This task was deleted" />
    </View>
  );
}
