import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { Backdrop } from "../../../components/wallpaper";
import { RichText } from "../../../components/rich-text";
import { Card, EmptyState, Skeleton, T } from "../../../components/ui";
import { api } from "../../../lib/api";

/** A Canvas page from a class, as native rich text. */
export default function ClassPage() {
  const { courseId, pageId, title } = useLocalSearchParams<{ courseId: string; pageId: string; title?: string }>();
  const [page, setPage] = useState<{ title: string; body: string | null; htmlUrl: string | null } | null | false>(null);
  useEffect(() => {
    api<{ page: { title: string; body: string | null; htmlUrl: string | null } }>(`/api/courses/${courseId}/pages/${encodeURIComponent(pageId)}`)
      .then((r) => setPage(r.page))
      .catch(() => setPage(false));
  }, [courseId, pageId]);
  const base = page && page.htmlUrl ? page.htmlUrl.match(/^https?:\/\/[^/]+/)?.[0] : null;
  return (
    <Backdrop>
      <Stack.Screen options={{ title: title ?? "" , headerLargeTitle: false }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
        {page === null ? (
          <Card style={{ gap: 10 }}>
            <Skeleton width="60%" height={20} />
            <Skeleton />
            <Skeleton width="90%" />
          </Card>
        ) : page === false ? (
          <EmptyState symbol="exclamationmark.triangle.fill" title="Couldn't load this page" />
        ) : (
          <Card>
            <T v="title2" style={{ marginBottom: 12 }}>{page.title}</T>
            {page.body ? <RichText html={page.body} base={base} /> : <View><T c="secondary">This page is empty.</T></View>}
          </Card>
        )}
      </ScrollView>
    </Backdrop>
  );
}
