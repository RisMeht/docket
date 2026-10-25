import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { makeCanvasOAuthState, STATE_COOKIE } from "@/lib/canvas/oauth-state";
const mocks = vi.hoisted(() => ({
  cookie: new Map<string, string>(),
  getCurrentUser: vi.fn(), getSession: vi.fn(),
  exchange: vi.fn(), validate: vi.fn(), link: vi.fn(), signin: vi.fn(),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (key: string) => ({ value: mocks.cookie.get(key) }), delete: (key: string) => mocks.cookie.delete(key) }) }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: mocks.getCurrentUser, getSession: mocks.getSession }));
vi.mock("@/lib/canvas/oauth", () => ({ exchangeCanvasCode: mocks.exchange, canvasOAuthBaseUrl: () => "https://school.instructure.com", isCanvasOAuthConfigured: () => true }));
vi.mock("@/lib/canvas/client", () => ({ validateCanvasConnection: mocks.validate }));
vi.mock("@/lib/canvas/connect", () => ({ linkCanvasAccount: mocks.link, connectCanvasAccount: mocks.signin }));
import { GET } from "@/app/api/auth/canvas/oauth/callback/route";

beforeEach(() => {
  vi.clearAllMocks(); mocks.cookie.clear(); vi.stubEnv("SESSION_SECRET", "oauth-callback-test-secret-0123456789");
  mocks.getCurrentUser.mockResolvedValue({ id: "student-a" });
  mocks.getSession.mockResolvedValue({ userId: "student-a", via: null });
  mocks.exchange.mockResolvedValue({ accessToken: "mock-access", refreshToken: "mock-refresh", expiresAt: new Date() });
  mocks.validate.mockResolvedValue({ id: 101, name: "Student A" });
  mocks.signin.mockResolvedValue({ isNew: true }); mocks.link.mockResolvedValue({ assignmentsFound: 10 });
});
afterEach(() => vi.unstubAllEnvs());
async function request(mode: "signin" | "connect", extra = "") {
  const { nonce, cookie } = await makeCanvasOAuthState({ mode, userId: mode === "connect" ? "student-a" : null, returnTo: "settings", timezone: "America/Los_Angeles" });
  mocks.cookie.set(STATE_COOKIE, cookie);
  return new NextRequest(`https://test.docketplanner.me/api/auth/canvas/oauth/callback?state=${nonce}&code=mock-code${extra}`);
}
describe("Canvas authorization callback", () => {
  it("connects to the existing account without signing into a new one", async () => {
    const res = await GET(await request("connect"));
    expect(mocks.link).toHaveBeenCalledWith("student-a", expect.objectContaining({ canvasUserId: "101", refreshToken: "mock-refresh" }));
    expect(mocks.signin).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe("https://test.docketplanner.me/settings?tab=connections&canvas_connected=1");
    expect(mocks.cookie.has(STATE_COOKIE)).toBe(false);
  });
  it("takes new Canvas sign-ins directly to their imported work", async () => {
    const res = await GET(await request("signin"));
    expect(mocks.signin).toHaveBeenCalledOnce(); expect(mocks.link).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe("https://test.docketplanner.me/today");
  });
  it.each([
    [{ id: "student-b" }, { userId: "student-b", via: null }],
    [{ id: "student-a" }, { userId: "student-a", via: "shared-reader" }],
    [null, null],
  ])("rejects an account switch, shared workspace or expired session", async (user, session) => {
    const req = await request("connect"); mocks.getCurrentUser.mockResolvedValue(user); mocks.getSession.mockResolvedValue(session);
    const res = await GET(req);
    expect(res.headers.get("location")).toContain("canvas_error=");
    expect(mocks.exchange).not.toHaveBeenCalled(); expect(mocks.link).not.toHaveBeenCalled(); expect(mocks.signin).not.toHaveBeenCalled();
  });
  it("cancellation consumes state and preserves the existing connection", async () => {
    const res = await GET(await request("connect", "&error=access_denied"));
    expect(res.headers.get("location")).toContain("canvas_error=");
    expect(mocks.cookie.has(STATE_COOKIE)).toBe(false); expect(mocks.exchange).not.toHaveBeenCalled(); expect(mocks.link).not.toHaveBeenCalled();
  });
  it("rejects forged state and a replay after the cookie is consumed", async () => {
    const req = await request("signin"); await GET(req); await GET(req);
    expect(mocks.signin).toHaveBeenCalledOnce();
    const invalid = await GET(new NextRequest("https://test.docketplanner.me/api/auth/canvas/oauth/callback?state=forged&code=code"));
    expect(invalid.headers.get("location")).toContain("/login?error=");
    expect(mocks.exchange).toHaveBeenCalledOnce();
  });
  it("explains when Canvas is already linked to a different Docket account", async () => {
    const req = await request("connect"); mocks.link.mockRejectedValueOnce(Object.assign(new Error("conflict"), { code: "CANVAS_ALREADY_LINKED" }));
    const res = await GET(req);
    expect(new URL(res.headers.get("location")!).searchParams.get("canvas_error")).toContain("Sign in with Canvas");
    expect(mocks.signin).not.toHaveBeenCalled();
  });
  it("doesn't connect when Canvas rejects the code", async () => {
    const req = await request("connect"); mocks.exchange.mockRejectedValueOnce(new Error("invalid grant"));
    const res = await GET(req); expect(res.headers.get("location")).toContain("canvas_error="); expect(mocks.link).not.toHaveBeenCalled();
  });
});
