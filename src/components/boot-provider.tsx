"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { EMPTY_BOOT, parseBoot, type Boot, type BootEnv } from "@/lib/boot";
import { mirrorStorageWrites, syncBootCookies, writeBootEnv } from "@/lib/boot-client";

const BootContext = createContext<Boot>(EMPTY_BOOT);

// From the first script run on, saved choices reach their cookies.
if (typeof window !== "undefined") {
  mirrorStorageWrites();
  window.addEventListener("beforeinstallprompt", () => writeBootEnv({ installable: true }));
}

/** Hands the server's boot values (lib/boot.ts) to every client component. */
export function BootProvider({ boot, children }: { boot: Boot; children: ReactNode }) {
  useEffect(() => {
    syncBootCookies();
    writeBootEnv();
    const onHide = () => { if (document.visibilityState === "hidden") syncBootCookies(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", syncBootCookies);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", syncBootCookies);
    };
  }, []);
  return <BootContext.Provider value={boot}>{children}</BootContext.Provider>;
}

/** The raw localStorage value the server rendered with (null = not set). */
export function useBootRaw(key: string): string | null {
  return useContext(BootContext).values[key] ?? null;
}

/** That value parsed, stable per raw string (fit for a store's server snapshot). */
export function useBootValue<T>(key: string, parse: (raw: string | null) => T): T {
  return parseBoot(key, useBootRaw(key), parse);
}

export function useBootEnv(): BootEnv {
  return useContext(BootContext).env;
}
