import { ScrollView, StyleSheet } from "react-native";
import { Stack, router } from "expo-router";
import { Backdrop } from "../../../components/wallpaper";
import { EmptyState, ListCard, Row } from "../../../components/ui";
import { useStore } from "../../../lib/store";
import { className } from "../../../lib/work";

/** Files, class by class: each opens that class's Canvas files. */
export default function Files() {
  const { courses } = useStore();
  const classes = courses.filter((c) => c.isActive && !c.archived).sort((a, b) => className(a).localeCompare(className(b)));
  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Files" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        {classes.length === 0 ? (
          <EmptyState symbol="folder" title="No class files" body="Connect Canvas to browse your classes' files." action="Connect Canvas" onAction={() => router.push("/connect-canvas")} />
        ) : (
          <ListCard inset={58}>
            {classes.map((c) => (
              <Row key={c.id} symbol="folder.fill" tile={c.color || "#5AC8FA"} title={className(c)} onPress={() => router.push({ pathname: "/classes/[id]", params: { id: c.id, section: "files" } })} />
            ))}
          </ListCard>
        )}
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({ content: { paddingHorizontal: 16, paddingBottom: 60 } });
