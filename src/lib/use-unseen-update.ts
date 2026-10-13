"use client";

import { useSyncExternalStore } from "react";
import { VERSION } from "@/lib/changelog";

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
    () => VERSION
  );
  return seen !== VERSION;
}

export function markUpdatesSeen() {
  try {
    localStorage.setItem(KEY, VERSION);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}
