import { describe, expect, it } from "vitest";
import { browserModuleItemUrl, parseCanvasLink } from "@/lib/canvas/links";

const base = "https://nuevaschool.instructure.com";
const docket = "https://docketplanner.me";
const p = (href: string) => parseCanvasLink(href, base, docket);

describe("parseCanvasLink", () => {
  it("course file links", () => {
    expect(p(`${base}/courses/123/files/456`)).toEqual({ type: "file", courseId: "123", fileId: "456" });
    expect(p(`${base}/courses/123/files/456/download?wrap=1`)).toEqual({ type: "file", courseId: "123", fileId: "456" });
    expect(p(`${base}/courses/123/files/456/preview`)).toEqual({ type: "file", courseId: "123", fileId: "456" });
  });
  it("bare and attachment file links", () => {
    expect(p(`${base}/files/789/download?download_frd=1&verifier=abc`)).toEqual({ type: "file", fileId: "789" });
    expect(p(`${base}/users/5/files/789/download`)).toEqual({ type: "file", fileId: "789" });
    expect(p(`${base}/api/v1/courses/1/files/2`)).toEqual({ type: "file", courseId: "1", fileId: "2" });
  });
  it("relative links in teachers' HTML", () => {
    expect(p("/courses/123/files/456/download")).toEqual({ type: "file", courseId: "123", fileId: "456" });
    expect(p("/courses/123/pages/unit-2-notes")).toEqual({ type: "page", courseId: "123", slug: "unit-2-notes" });
  });
  it("assignments, pages, topics, module items, courses", () => {
    expect(p(`${base}/courses/1/assignments/99`)).toEqual({ type: "assignment", courseId: "1", id: "99" });
    expect(p(`${base}/courses/1/pages/week%201`)).toEqual({ type: "page", courseId: "1", slug: "week 1" });
    expect(p(`${base}/courses/1/announcements/7`)).toEqual({ type: "topic", courseId: "1", id: "7" });
    expect(p(`${base}/courses/1/discussion_topics/7`)).toEqual({ type: "topic", courseId: "1", id: "7" });
    expect(p(`${base}/courses/1/modules/items/55`)).toEqual({ type: "moduleItem", courseId: "1", id: "55" });
    expect(p(`${base}/courses/1/modules`)).toEqual({ type: "course", courseId: "1" });
  });
  it("leaves Docket's own pages and other sites alone", () => {
    expect(p("/courses/cmurw6bwh000c0q7d0breyg13")).toBeNull();
    expect(p(`${docket}/today`)).toBeNull();
    expect(p("https://docs.google.com/document/d/abc")).toBeNull();
    expect(p(`${base}/courses/1/quizzes/3`)).toBeNull();
    expect(p("mailto:teacher@school.org")).toBeNull();
  });
  it("any instructure host counts when the base is unknown", () => {
    expect(parseCanvasLink("https://other.instructure.com/files/1/download", null, docket)).toEqual({ type: "file", fileId: "1" });
  });
});

describe("browserModuleItemUrl", () => {
  it("turns Canvas's API module item redirect into the browser address", () => {
    expect(browserModuleItemUrl("https://school.instructure.com/api/v1/courses/7205/module_item_redirect/382990")).toBe(
      "https://school.instructure.com/courses/7205/modules/items/382990",
    );
  });
  it("leaves other links alone", () => {
    expect(browserModuleItemUrl("https://school.instructure.com/courses/1/assignments/2")).toBe("https://school.instructure.com/courses/1/assignments/2");
    expect(browserModuleItemUrl("https://calendly.com/teacher")).toBe("https://calendly.com/teacher");
    expect(browserModuleItemUrl(null)).toBeNull();
  });
});
