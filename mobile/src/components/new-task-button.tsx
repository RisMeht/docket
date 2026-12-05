import { Stack, router } from "expo-router";

/** The + in the navigation bar that opens New task. */
export function NewTaskButton() {
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button icon="plus" accessibilityLabel="New task" onPress={() => router.push("/new-task")} />
    </Stack.Toolbar>
  );
}
