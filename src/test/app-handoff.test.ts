import { beforeAll, describe, expect, it } from "vitest";
import { challengeFor, createHandoffCode, isChallenge, isVerifier, redeemHandoffCode } from "@/lib/app-handoff";

beforeAll(() => {
  process.env.SESSION_SECRET = "test-secret-for-app-handoff-0123456789";
});

const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";

describe("app handoff", () => {
  it("matches the RFC 7636 S256 example", () => {
    expect(challengeFor(verifier)).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    expect(isChallenge(challengeFor(verifier))).toBe(true);
    expect(isVerifier(verifier)).toBe(true);
    expect(isVerifier("short")).toBe(false);
  });

  it("redeems only with the right verifier", async () => {
    const code = await createHandoffCode("user_1", challengeFor(verifier), true);
    expect(await redeemHandoffCode(code, verifier)).toEqual({ userId: "user_1", isNew: true });
    expect(await redeemHandoffCode(code, verifier.replace("d", "e"))).toBeNull();
    expect(await redeemHandoffCode(code + "x", verifier)).toBeNull();
  });
});
