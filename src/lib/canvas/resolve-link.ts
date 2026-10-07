import { prisma } from "@/lib/prisma";
import { parseCanvasLink, type CanvasLink, type DocketTarget } from "@/lib/canvas/links";

type ModuleItem = { moduleItemId?: number | string; title?: string; type?: string; contentId?: number | string | null; htmlUrl?: string | null };

/** Where a Canvas link should go inside Docket, for this student. Anything
 * Docket can't show itself (quizzes, outside tools) comes back as "none"
 * and the caller opens the original link. */
export async function resolveCanvasLink(userId: string, href: string, docketOrigin?: string): Promise<DocketTarget> {
  const connection = await prisma.canvasConnection.findUnique({ where: { userId }, select: { baseUrl: true } });
  const link = parseCanvasLink(href, connection?.baseUrl, docketOrigin);
  return link ? resolveParsed(userId, link) : { kind: "none" };
}

async function courseFor(userId: string, canvasCourseId: string) {
  return prisma.course.findUnique({ where: { userId_canvasId: { userId, canvasId: canvasCourseId } }, select: { id: true } });
}

export async function resolveParsed(userId: string, link: CanvasLink): Promise<DocketTarget> {
  switch (link.type) {
    case "file": {
      const f = await prisma.courseFile.findUnique({ where: { userId_canvasId: { userId, canvasId: link.fileId } }, select: { displayName: true } });
      return { kind: "file", fileId: link.fileId, name: f?.displayName };
    }
    case "assignment": {
      const a = await prisma.assignment.findUnique({ where: { userId_canvasId: { userId, canvasId: link.id } }, select: { id: true } });
      return a ? { kind: "path", path: `?assignment=${a.id}` } : { kind: "none" };
    }
    case "topic": {
      const t = await prisma.discussionTopic.findUnique({ where: { userId_canvasId: { userId, canvasId: link.id } }, select: { id: true } });
      return t ? { kind: "path", path: `/inbox?item=${t.id}` } : { kind: "none" };
    }
    case "page": {
      const course = await courseFor(userId, link.courseId);
      if (!course) return { kind: "none" };
      const page = await prisma.coursePage.findUnique({ where: { userId_courseId_canvasId: { userId, courseId: course.id, canvasId: link.slug } }, select: { id: true, title: true } });
      return page ? { kind: "page", courseId: course.id, pageId: page.id, title: page.title } : { kind: "none" };
    }
    case "course": {
      const course = await courseFor(userId, link.courseId);
      return course ? { kind: "path", path: `/courses/${course.id}` } : { kind: "none" };
    }
    case "moduleItem": {
      const course = await courseFor(userId, link.courseId);
      if (!course) return { kind: "none" };
      const modules = await prisma.courseModule.findMany({ where: { userId, courseId: course.id }, select: { itemsJson: true } });
      let item: ModuleItem | undefined;
      for (const m of modules) {
        try {
          item = (JSON.parse(m.itemsJson) as ModuleItem[]).find((i) => String(i.moduleItemId) === link.id);
        } catch {
          // a malformed row: skip it
        }
        if (item) break;
      }
      if (!item) return { kind: "none" };
      const contentId = item.contentId != null ? String(item.contentId) : null;
      if (item.type === "File" && contentId) return resolveParsed(userId, { type: "file", fileId: contentId });
      if (item.type === "Assignment" && contentId) return resolveParsed(userId, { type: "assignment", courseId: link.courseId, id: contentId });
      if (item.type === "Discussion" && contentId) return resolveParsed(userId, { type: "topic", courseId: link.courseId, id: contentId });
      if (item.type === "Page" && item.title) {
        // Pages are keyed by slug, which module items don't carry; titles
        // are unique enough within one class.
        const page = await prisma.coursePage.findFirst({ where: { userId, courseId: course.id, title: item.title }, select: { id: true, title: true } });
        if (page) return { kind: "page", courseId: course.id, pageId: page.id, title: page.title };
      }
      return { kind: "none" };
    }
  }
}
