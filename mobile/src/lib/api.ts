import { Platform } from "react-native";

/** The Docket server (production; Google sign-in is set up there). Point a
 * dev build elsewhere with EXPO_PUBLIC_DOCKET_URL=http://<your-mac>.local:3000 */
export const DOCKET_URL = (process.env.EXPO_PUBLIC_DOCKET_URL ?? "https://docketplanner.me").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Calls Docket's API. Sign-in sets Docket's usual session cookie, which the
 * phone's networking stack keeps and sends with every request, exactly like
 * a browser. */
/** Simulator-only demo data (see demo.ts), switched on only by building
 * with EXPO_PUBLIC_DEMO=1. Builds for phones never set it. */
export const DEMO = process.env.EXPO_PUBLIC_DEMO === "1";

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  if (DEMO) {
    const { demoApi } = require("./demo") as typeof import("./demo");
    await new Promise((r) => setTimeout(r, 150));
    return demoApi(path, init.method) as T;
  }
  let res: Response;
  try {
    res = await fetch(`${DOCKET_URL}${path}`, {
      credentials: "include",
      ...rest,
      headers: {
        Accept: "application/json",
        "X-Docket-Client": `app-${Platform.OS}`,
        ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError("You're offline. Check your connection and try again.", 0);
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(data?.error ?? "Something went wrong. Try again in a moment.", res.status);
  return data;
}
