import { cookies, headers } from "next/headers";
import { BOOT_ENV_COOKIE, BOOT_KEYS, BOOT_PREFIX, envFromRequest, type Boot } from "@/lib/boot";

/** The boot values for this request (lib/boot.ts), from its cookies and headers. */
export async function readBoot(): Promise<Boot> {
  const [c, h] = await Promise.all([cookies(), headers()]);
  const values: Boot["values"] = {};
  for (const [key, code] of Object.entries(BOOT_KEYS)) {
    const v = c.get(BOOT_PREFIX + code)?.value;
    if (v == null || v === "") continue;
    try {
      values[key] = decodeURIComponent(v);
    } catch {
      // a broken cookie is just left out
    }
  }
  return { values, env: envFromRequest(h.get("user-agent") ?? "", h.get("sec-ch-ua-mobile"), h.get("host") ?? "", c.get(BOOT_ENV_COOKIE)?.value) };
}
