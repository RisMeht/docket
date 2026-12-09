import { describe, expect, it } from "vitest";
import { extensionPushMode } from "@/lib/canvas/source";

const base = "https://nueva.instructure.com";
const conn = (connectionSource: string, encryptedToken: string | null = "enc", baseUrl = base) => ({ connectionSource, encryptedToken, baseUrl });

describe("extensionPushMode", () => {
  it("keeps a one-click key connection when the extension pushes", () => {
    expect(extensionPushMode(conn("token"), base)).toBe("keep");
    expect(extensionPushMode(conn("oauth"), base)).toBe("keep");
  });
  it("checks a key an old push left behind", () => {
    expect(extensionPushMode(conn("extension"), base)).toBe("probe");
  });
  it("is an extension connection with no key, a new user, or another school", () => {
    expect(extensionPushMode(null, base)).toBe("extension");
    expect(extensionPushMode(conn("extension", null), base)).toBe("extension");
    expect(extensionPushMode(conn("token", "enc", "https://other.instructure.com"), base)).toBe("extension");
    expect(extensionPushMode(conn("ical", null), base)).toBe("extension");
  });
});
