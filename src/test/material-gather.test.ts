import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const calls: { url: string; auth?: { origin: string; value: string } }[] = [];
const pdf = readFileSync(path.join(__dirname, "fixtures/material/lab-handout.pdf"));

vi.mock("@/lib/prisma", () => ({ prisma: { canvasConnection: { findUnique: vi.fn() } } }));
vi.mock("@/lib/canvas/token", () => ({ getFreshCanvasToken: vi.fn(async () => "canvas-token") }));
vi.mock("@/lib/material/safe-fetch", async (orig) => {
  const real = await orig<typeof import("@/lib/material/safe-fetch")>();
  return {
    ...real,
    safeFetch: vi.fn(async (raw: string | URL, opts: { auth?: { origin: string; value: string } } = {}) => {
      const url = raw.toString();
      calls.push({ url, auth: opts.auth });
      const reply = (bytes: Buffer, contentType: string) => ({ url, status: 200, contentType, disposition: "", bytes });
      if (url.endsWith("/api/v1/courses/12/files/345")) return reply(Buffer.from(JSON.stringify({ display_name: "Lab handout.pdf", size: pdf.length, "content-type": "application/pdf", url: "https://school.instructure.com/files/345/download?verifier=x" })), "application/json");
      if (url.startsWith("https://school.instructure.com/files/345/download")) return reply(pdf, "application/pdf");
      if (url.startsWith("https://slow.example.com")) throw new real.MaterialFetchError("timeout");
      if (url.startsWith("https://docs.google.com/document/d/1privatedocid")) return { ...reply(Buffer.from("<html>Sign in</html>"), "text/html"), url: "https://accounts.google.com/ServiceLogin" };
      throw new Error(`unexpected ${url}`);
    }),
  };
});

import { gatherAssignmentMaterial, clearMaterialCache } from "@/lib/material/gather";
import { materialLine } from "@/lib/material/summary-line";

const connection = { userId: "u1", baseUrl: "https://school.instructure.com", encryptedToken: "enc" } as never;
const assignment = (description: string) => ({ id: "a1", canvasId: "77", description, submissionTypes: '["online_upload"]', course: { canvasId: "12" } });

describe("gatherAssignmentMaterial", () => {
  beforeEach(() => {
    calls.length = 0;
    clearMaterialCache();
  });

  it("reads what it can and reports the rest, without stopping at a failure", async () => {
    const html = `<a href="https://school.instructure.com/courses/12/files/345?wrap=1">Lab handout.pdf</a>
      <a href="https://slow.example.com/page">Background reading</a>
      <a href="https://docs.google.com/document/d/1privatedocid/edit">Data table</a>
      <a href="https://youtu.be/xyz">Demo video</a>`;
    const out = await gatherAssignmentMaterial({ userId: "u1", assignment: assignment(html), connection });
    expect(out.pieces).toHaveLength(1);
    expect(out.pieces[0]).toMatchObject({ kind: "attachment", label: "Lab handout.pdf" });
    expect(out.pieces[0].text).toContain("d = m / V");
    expect(materialLine(out.report)).toBe("Read: Lab handout.pdf. Skipped: video, private Google Doc, Background reading (took too long)");
  });

  it("sends the Canvas token only to Canvas", async () => {
    const html = `<a href="https://school.instructure.com/courses/12/files/345">Lab handout.pdf</a> <a href="https://slow.example.com/x">x</a>`;
    await gatherAssignmentMaterial({ userId: "u1", assignment: assignment(html), connection });
    for (const c of calls) {
      if (c.url.startsWith("https://school.instructure.com")) expect(c.auth).toEqual({ origin: "https://school.instructure.com", value: "Bearer canvas-token" });
      else expect(c.auth).toBeUndefined();
    }
  });

  it("caches a request's result for a short while", async () => {
    const html = `<a href="https://school.instructure.com/courses/12/files/345">Lab handout.pdf</a>`;
    await gatherAssignmentMaterial({ userId: "u1", assignment: assignment(html), connection });
    const first = calls.length;
    await gatherAssignmentMaterial({ userId: "u1", assignment: assignment(html), connection });
    expect(calls.length).toBe(first);
  });

  it("explains Canvas files it can't open without a token", async () => {
    const out = await gatherAssignmentMaterial({ userId: "u1", assignment: assignment(`<a href="https://school.instructure.com/courses/12/files/345">Lab.pdf</a>`), connection: { ...(connection as object), encryptedToken: null } as never });
    expect(out.pieces).toHaveLength(0);
    expect(out.report.skipped[0].reason).toContain("connect Canvas with a token");
    expect(calls).toHaveLength(0);
  });
});
