"use client";

import { useRouter } from "next/navigation";
import { useTheme, type Scene } from "@/components/theme-provider";
import { openUi, type UiTarget } from "@/lib/ui-bus";
import { setAccent, setStill } from "@/lib/appearance-prefs";
import { openDocketTarget } from "@/components/docket-viewer";
import { openFocusRoom } from "@/components/focus/focus-room";
import { mutate as globalMutate } from "swr";
import type { DocketTarget } from "@/lib/canvas/links";

/** Things the assistant does on the student's screen (the server can't). */
export type ClientAction =
  | { type: "navigate"; path: string }
  | { type: "appearance"; mode?: "light" | "dark" | "auto"; scene?: Scene; accent?: string | null; still?: boolean }
  | { type: "ui"; target: UiTarget; path?: string }
  | { type: "open_url"; url: string; title?: string }
  | { type: "open_target"; target: DocketTarget }
  /** Focus mode on one item, or the soonest one. */
  | { type: "focus"; kind?: "assignment" | "task"; id?: string }
  /** Something changed on the server: reload what's on screen. */
  | { type: "refresh" };

/** Carries out the assistant's on-screen actions. Opening an assignment
 * (`?assignment=`) is left to the caller, which decides how to show it. */
export function useApplyAgentActions() {
  const router = useRouter();
  const { setAppearance, setScene } = useTheme();
  return (actions: ClientAction[]) => {
    for (const action of actions) {
      if (action.type === "navigate" && !action.path.startsWith("?assignment=")) router.push(action.path);
      if (action.type === "appearance") {
        if (action.scene) setScene(action.scene);
        // One crossfade at a time: let the scene land before the mode flips.
        if (action.mode) setTimeout(() => setAppearance(action.mode!), action.scene ? 450 : 0);
        if (action.accent !== undefined) setAccent(action.accent);
        if (action.still !== undefined) setStill(action.still);
      }
      // Opens in a new tab when the browser allows it (it can block a tab
      // opened after a network wait); the chat also shows an Open button.
      if (action.type === "open_url") window.open(action.url, "_blank", "noopener,noreferrer");
      // Canvas files, pages and posts: shown inside Docket.
      if (action.type === "open_target") openDocketTarget(action.target);
      if (action.type === "ui") {
        if (action.path && window.location.pathname !== action.path) router.push(action.path);
        setTimeout(() => openUi(action.target), 250);
      }
      if (action.type === "focus") {
        if (action.kind && action.id) openFocusRoom(action.kind, action.id);
        else openUi("focus");
      }
      // Reload everything on screen (rewards, plans, goals) after a change.
      if (action.type === "refresh") void globalMutate(() => true);
    }
  };
}
