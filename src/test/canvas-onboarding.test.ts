import { afterEach, describe, expect, it, vi } from "vitest";
import { canvasHost } from "@/lib/canvas/host";
import { makeCanvasOAuthState, readCanvasOAuthState, validTimezone } from "@/lib/canvas/oauth-state";
import { isCanvasOAuthConfigured, canvasOAuthBaseUrl, exchangeCanvasCode, refreshCanvasToken, encodeCanvasRefreshCredential, decodeCanvasRefreshCredential } from "@/lib/canvas/oauth";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("Canvas address entry", () => {
  it.each([
    ["nuevaschool.instructure.com", "nuevaschool.instructure.com"],
    [" https://NUEVASCHOOL.instructure.com/courses/123/assignments/456?x=1#foo ", "nuevaschool.instructure.com"],
    ["canvas.school.edu/courses/10", "canvas.school.edu"],
  ])("extracts the school from %s", (raw, host) => expect(canvasHost(raw)).toBe(host));
  it.each(["Nueva", "Nueva School", "https://user:pass@school.edu", "https://school.edu:8080", "https://127.0.0.1", "javascript:alert(1)", "https://school.internal", "https://bad_host.edu", "https://school..edu", "https://-school.edu"])("rejects %s", (raw) => expect(canvasHost(raw)).toBe(""));
});

describe("Canvas OAuth intent binding", () => {
  it("binds the nonce, account, destination and mode in a signed cookie", async () => {
    vi.stubEnv("SESSION_SECRET", "test-secret-only-for-canvas-oauth-0123456789");
    const context = { mode: "connect" as const, userId: "student-a", returnTo: "settings" as const, timezone: "America/Los_Angeles" };
    const { nonce, cookie } = await makeCanvasOAuthState(context);
    expect(await readCanvasOAuthState(cookie, nonce)).toEqual({ ...context, nonce });
    expect(await readCanvasOAuthState(cookie, "other-nonce")).toBeNull();
    const [header, payload, signature] = cookie.split(".");
    const changed = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload, "base64url").toString()), userId: "student-b" })).toString("base64url");
    expect(await readCanvasOAuthState(`${header}.${changed}.${signature}`, nonce)).toBeNull();
  });
  it("expires after ten minutes and rejects absent state", async () => {
    vi.stubEnv("SESSION_SECRET", "test-secret-only-for-canvas-oauth-0123456789");
    vi.useFakeTimers();
    const { nonce, cookie } = await makeCanvasOAuthState({ mode: "signin", userId: null, returnTo: "today", timezone: "UTC" });
    vi.advanceTimersByTime(601_000);
    expect(await readCanvasOAuthState(cookie, nonce)).toBeNull();
    expect(await readCanvasOAuthState(undefined, nonce)).toBeNull();
    expect(await readCanvasOAuthState(cookie, null)).toBeNull();
  });
  it("validates the timezone", () => {
    expect(validTimezone("Europe/London")).toBe("Europe/London");
    expect(validTimezone("invalid-timezone")).toBe("America/Los_Angeles");
  });
});

describe("Canvas OAuth availability and token exchange", () => {
  function config() {
    vi.stubEnv("CANVAS_OAUTH_BASE_URL", "https://school.instructure.com/");
    vi.stubEnv("CANVAS_OAUTH_CLIENT_ID", "test-client");
    vi.stubEnv("CANVAS_OAUTH_CLIENT_SECRET", "test-secret");
  }
  it("requires all server credentials and normalizes the school", () => {
    config();
    expect(isCanvasOAuthConfigured()).toBe(true);
    expect(canvasOAuthBaseUrl()).toBe("https://school.instructure.com");
    vi.stubEnv("CANVAS_OAUTH_CLIENT_SECRET", "");
    expect(isCanvasOAuthConfigured()).toBe(false);
    vi.stubEnv("CANVAS_OAUTH_BASE_URL", "https://user:password@school.edu");
    expect(canvasOAuthBaseUrl()).toBeNull();
  });
  it("exchanges the code server-side and retains refresh tokens on renewal", async () => {
    config();
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ access_token: "access", refresh_token: "refresh", expires_in: 3600 })).mockResolvedValueOnce(Response.json({ access_token: "renewed", expires_in: 3600 }));
    vi.stubGlobal("fetch", fetch);
    const redirect = "https://docketplanner.me/api/auth/canvas/oauth/callback";
    expect(await exchangeCanvasCode("test-code", redirect)).toMatchObject({ accessToken: "access", refreshToken: "refresh", expiresAt: expect.any(Date) });
    expect(fetch.mock.calls[0][1].body.get("redirect_uri")).toBe(redirect);
    expect(fetch.mock.calls[0][1].redirect).toBe("error");
    expect(await refreshCanvasToken("https://school.instructure.com", "refresh", redirect)).toMatchObject({ accessToken: "renewed", refreshToken: "refresh" });
    expect(fetch.mock.calls[1][1].body.get("redirect_uri")).toBe(redirect);
  });
  it("keeps the original callback with refresh credentials and accepts legacy tokens", () => {
    const uri = "https://test.docketplanner.me/api/auth/canvas/oauth/callback";
    expect(decodeCanvasRefreshCredential(encodeCanvasRefreshCredential("refresh", uri))).toEqual({ token: "refresh", redirectUri: uri });
    expect(decodeCanvasRefreshCredential("legacy-refresh")).toEqual({ token: "legacy-refresh", redirectUri: null });
  });
  it("doesn't store an empty or invalid token response", async () => {
    config();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ access_token: null })));
    await expect(exchangeCanvasCode("code", "https://docketplanner.me/callback")).rejects.toThrow("access token");
  });
});
