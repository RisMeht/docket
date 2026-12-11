import { describe, expect, it } from "vitest";
import { scanFileName, shrinkStep, withPdf } from "@/lib/scan/files";

describe("scan files", () => {
  it("names the PDF after the assignment, safe for any file system", () => {
    expect(scanFileName("Lab 3: Cells / Mitosis")).toBe("Lab 3 Cells Mitosis - scan.pdf");
    expect(scanFileName("   ")).toBe("Homework - scan.pdf");
    expect(scanFileName("x".repeat(200)).length).toBeLessThanOrEqual(80 + " - scan.pdf".length);
  });
  it("turns the rename box into a .pdf name", () => {
    expect(withPdf("My work", "Fallback")).toBe("My work.pdf");
    expect(withPdf("My work.PDF", "Fallback")).toBe("My work.pdf");
    expect(withPdf("", "HW 7 - scan")).toBe("HW 7 - scan.pdf");
    expect(withPdf("a/b:c", "x")).toBe("a b c.pdf");
  });
  it("shrinks pages and quality until a floor", () => {
    let s = { side: 2000, quality: 0.72 };
    for (let i = 0; i < 6; i++) s = shrinkStep(s);
    expect(s.side).toBeLessThan(400);
    expect(s.quality).toBe(0.5);
  });
});
