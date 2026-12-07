import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { DOCKET_URL, api, ApiError } from "./api";

const CALLBACK = "docket://auth";

function base64url(bytes: Uint8Array): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += chars[(n >> 18) & 63] + chars[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += chars[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += chars[n & 63];
  }
  return out;
}

/** Signs in with Google in Apple's secure sign-in sheet. Google blocks
 * sign-in inside embedded web views, and the sheet shares Safari's Google
 * sign-in, so most students just tap Continue. Resolves false if the
 * student closed the sheet. */
export async function signInWithGoogle(): Promise<{ isNew: boolean } | false> {
  const verifier = base64url(Crypto.getRandomBytes(32));
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, { encoding: Crypto.CryptoEncoding.BASE64 });
  const challenge = digest.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const result = await WebBrowser.openAuthSessionAsync(
    `${DOCKET_URL}/api/auth/google?app_challenge=${challenge}&tz=${encodeURIComponent(tz)}`,
    CALLBACK,
  );
  if (result.type !== "success") return false;

  const params = new URL(result.url).searchParams;
  const error = params.get("error");
  if (error) throw new ApiError(error, 400);
  const code = params.get("code");
  if (!code) throw new ApiError("Google sign-in didn't finish. Try again.", 400);

  const res = await api<{ isNew: boolean }>("/api/auth/app-exchange", { method: "POST", json: { code, verifier } });
  return { isNew: res.isNew };
}
