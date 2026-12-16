"use client";

import { useEffect, useRef } from "react";
import { resolveScene, useTheme } from "@/components/theme-provider";
import { setAccent, setStill } from "@/lib/appearance-prefs";
import { DISPLAY_KEY } from "@/lib/display-prefs";
import { hasLocalLook, saveLookSoon } from "@/lib/look-client";
import { useMe } from "@/lib/hooks";
import { LOOK_OWNER_KEY, PERSONAL_KEYS, lookOwnerAction } from "@/lib/look-owner";

/**
 * Brings the student's look back in a browser that has none saved (a new
 * one, or one that wiped Docket's data), from the copy on their account.
 * A browser that has a look but an account without one (everyone before
 * this) saves it once, so it's backed up from now on. Choices left by a
 * different account on a shared browser are cleared first (lib/look-owner.ts).
 */
export function LookSync() {
  const { data } = useMe();
  const { setTheme, setAppearance, setScene } = useTheme();
  const done = useRef(false);
  const user = data?.user;
  useEffect(() => {
    if (!user || done.current || user.sharedViewer) return;
    done.current = true;
    const look = user.look;
    try {
      const owner = localStorage.getItem(LOOK_OWNER_KEY);
      const mine = user.lookOwners?.length ? user.lookOwners : [user.id];
      const me = mine[0];
      if (lookOwnerAction({ owner, mine, hasLocal: hasLocalLook(), accountHasLook: !!look, createdAt: user.createdAt }) === "reset") {
        for (const key of PERSONAL_KEYS) localStorage.removeItem(key);
        localStorage.setItem(LOOK_OWNER_KEY, me);
        // Start over with this account's own look (or the defaults).
        location.reload();
        return;
      }
      if (owner !== me) localStorage.setItem(LOOK_OWNER_KEY, me);
    } catch {}
    if (hasLocalLook()) {
      if (!look) saveLookSoon();
      return;
    }
    if (!look) return;
    if (look.display) {
      try {
        localStorage.setItem(DISPLAY_KEY, look.display);
        window.dispatchEvent(new StorageEvent("storage", { key: DISPLAY_KEY }));
      } catch {}
    }
    if (look.accent !== undefined) setAccent(look.accent);
    if (look.still !== undefined) setStill(look.still);
    if (look.auto) setAppearance("auto");
    else if (look.theme) setTheme(look.theme);
    if (look.scene) {
      const scene = resolveScene(look.scene);
      if (scene !== "custom") setScene(scene);
    }
  }, [user, setTheme, setAppearance, setScene]);
  return null;
}
