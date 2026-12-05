import { Platform } from "react-native";

/** The Docket server. Until the app's server routes (in-app Google sign-in)
 * reach production, builds talk to the test site, which shares production's
 * data. Override with EXPO_PUBLIC_DOCKET_URL, e.g. http://<your-mac>.local:3000 */
export const DOCKET_URL = (process.env.EXPO_PUBLIC_DOCKET_URL ?? "https://test.docketplanner.me").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Calls Docket's API. Sign-in sets Docket's usual session cookie, which the
 * phone's networking stack keeps and sends with every request, exactly like
 * a browser. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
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
