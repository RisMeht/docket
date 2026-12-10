import { Preloaded } from "@/components/preloaded";
import CourseDetailPage from "./page-client";

export default async function Page({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const id = courseId;
  return (
    <Preloaded urls={[`/api/courses/${id}/people`, `/api/courses/${id}/files`, `/api/courses/${id}/modules`, `/api/courses/${id}/pages`, "/api/canvas/events", `/api/inbox?courseId=${id}`]}>
      <CourseDetailPage />
    </Preloaded>
  );
}
