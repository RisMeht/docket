import { Stack, router } from "expo-router";

/** Every tab's bar: You on the left (account, theme, rewards, settings),
 * New task on the right. */
export function TabToolbar() {
  return (
    <>
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button icon="person.crop.circle" accessibilityLabel="You" onPress={() => router.push("/you")} />
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="plus" accessibilityLabel="New task" onPress={() => router.push("/new-task")} />
      </Stack.Toolbar>
    </>
  );
}
