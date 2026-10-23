import { describe, expect, it, beforeAll } from "vitest";
import { makeResetToken, readResetToken, resetTokenMatches } from "@/lib/password-reset";
import { assertPublicUrlShape } from "@/lib/net-guard";

beforeAll(() => {
  process.env.SESSION_SECRET ??= "test-secret-for-reset-links-0123456789";
});

describe("password reset links", () => {
  it("works for the current password only", () => {
    const token = makeResetToken("user1", "$2b$hash-one");
    const t = readResetToken(token)!;
    expect(t.userId).toBe("user1");
    expect(resetTokenMatches(t, "$2b$hash-one")).toBe(true);
    // After the password changes, the same link is dead.
    expect(resetTokenMatches(t, "$2b$hash-two")).toBe(false);
  });

  it("rejects tampered or malformed tokens", () => {
    const token = makeResetToken("user1", "h");
    const [payload, sig] = token.split(".");
    const forged = Buffer.from(`user2.${Date.now() + 3_600_000}`).toString("base64url");
    expect(resetTokenMatches(readResetToken(`${forged}.${sig}`)!, "h")).toBe(false);
    expect(readResetToken("nonsense")).toBeNull();
    expect(readResetToken(`${payload}`)).toBeNull();
  });

  it("expires", () => {
    const old = Buffer.from(`user1.${Date.now() - 1000}`).toString("base64url");
    expect(readResetToken(`${old}.sig`)).toBeNull();
  });
});

describe("public URL guard", () => {
  it.each(["https://canvas.instructure.com", "https://school.edu/path"])("allows %s", (u) => {
    expect(() => assertPublicUrlShape(u)).not.toThrow();
  });
  it.each([
    "http://school.edu",
    "https://localhost",
    "https://127.0.0.1",
    "https://10.1.2.3",
    "https://169.254.169.254",
    "https://192.168.0.1",
    "https://[::1]",
    "https://metadata.google.internal",
    "https://user:pw@school.edu",
    "https://school.edu:8080",
    "file:///etc/passwd",
  ])("blocks %s", (u) => {
    expect(() => assertPublicUrlShape(u)).toThrow();
  });
  it("allows http only when asked", () => {
    expect(() => assertPublicUrlShape("http://school.edu", { allowHttp: true })).not.toThrow();
  });
});
