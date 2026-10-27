"use client";

import { useEffect, useEffectEvent } from "react";

/**
 * A tiny app-wide switchboard so anything (the assistant, the tour) can
 * pop open a piece of UI that lives somewhere else — the New task window,
 * Search, Themes, Plan tomorrow, the assistant itself.
 *
 * If the piece isn't on screen yet (Plan tomorrow lives on Today), the
 * request waits a few seconds for it to mount and then opens it.
 */
export type UiTarget = "customize-today" | "sidebar" | "new-task" | "search" | "themes" | "plan-tomorrow" | "plan-tonight" | "assistant" | "tour" | "messages" | "bug-report" | "rewards-tour";

const UI_EVENT = "docket:ui";
const SIGNAL_EVENT = "docket:signal";
let pending: { target: UiTarget; at: number } | null = null;

export function openUi(target: UiTarget) {
  pending = { target, at: Date.now() };
  window.dispatchEvent(new CustomEvent(UI_EVENT, { detail: target }));
}

/** Run `handler` whenever something asks for `target` to open. */
export function useUiEvent(target: UiTarget, handler: () => void) {
  const fire = useEffectEvent(handler);
  useEffect(() => {
    if (pending?.target === target && Date.now() - pending.at < 6000) {
      pending = null;
      // Let the mounting component settle before opening over it.
      setTimeout(fire, 120);
    }
    const on = (e: Event) => {
      if ((e as CustomEvent<UiTarget>).detail !== target) return;
      pending = null;
      fire();
    };
    window.addEventListener(UI_EVENT, on);
    return () => window.removeEventListener(UI_EVENT, on);
  }, [target]);
}

/** Small "this just happened" notes (a task was added…) the tour listens for. */
export type Signal = { name: "task-created"; id: string };

export function signal(s: Signal) {
  window.dispatchEvent(new CustomEvent(SIGNAL_EVENT, { detail: s }));
}

export function onSignal(cb: (s: Signal) => void) {
  const on = (e: Event) => cb((e as CustomEvent<Signal>).detail);
  window.addEventListener(SIGNAL_EVENT, on);
  return () => window.removeEventListener(SIGNAL_EVENT, on);
}
