import { describe, expect, it } from "vitest";
import { cleanProps, utmFrom } from "./marketing-analytics";

describe("marketing analytics privacy", () => {
  it("keeps only whitelisted short labels", () => {
    expect(cleanProps({ placement: "hero", page: "/resources/final-grade-calculator", grade: "94%", course: "AP Biology" })).toEqual({ placement: "hero", page: "/resources/final-grade-calculator" });
  });
  it("drops emails, long ids and free text", () => {
    expect(cleanProps({ source: "student@school.edu", campaign: "user-1234567", medium: "has spaces in it" })).toEqual({});
  });
  it("reads UTM tags and ignores everything else", () => {
    expect(utmFrom("?utm_source=TikTok&utm_medium=creator&utm_campaign=nya-dec&ref=ABCD&school=nueva.instructure.com")).toEqual({ source: "tiktok", medium: "creator", campaign: "nya-dec" });
  });
});
