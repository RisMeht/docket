"use client";

import { useSyncExternalStore } from "react";
import { VERSION } from "@/lib/version";
import { useBootRaw } from "@/components/boot-provider";

const KEY = "docket-seen-version";
const EVENT = "docket:seen-version";

function read() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return VERSION;
  }
}

/** True until the student has opened What's new on this version. */
export function useUnseenUpdate() {
  // As last saved in this browser (cookie, lib/boot.ts), so the dot is in
  // the first paint or not at all.
  const boot = useBootRaw(KEY);
  const seen = useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVENT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    read,
    () => boot
  );
  return seen !== VERSION;
}

export function markUpdatesSeen() {
  try {
    localStorage.setItem(KEY, VERSION);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}
