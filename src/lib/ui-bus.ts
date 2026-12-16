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
export type UiTarget = "customize-today" | "sidebar" | "new-task" | "search" | "themes" | "effects" | "plan-tomorrow" | "plan-tonight" | "assistant" | "tour" | "messages" | "bug-report" | "feature-request" | "rewards-tour" | "shortcuts" | "sync" | "planner-workload" | "planner-time" | "planner-study" | "planner-break" | "focus" | "week-recap" | "glitch-report" | "sunday-reset";

export const UI_EVENT = "docket:ui";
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

export const ASK_EVENT = "docket:ask";
/** What the question is about, so the assistant can read that assignment's
 * files instead of guessing which one is meant. */
export type AskContext = { assignmentId?: string };
type Ask = { text: string; context?: AskContext };
let pendingAsk: (Ask & { at: number }) | null = null;

/** Open the assistant and send it this question (search's "Ask Docket"). */
export function askDocket(text: string, context?: AskContext) {
  pendingAsk = { text, context, at: Date.now() };
  window.dispatchEvent(new CustomEvent<Ask>(ASK_EVENT, { detail: { text, context } }));
}

export function useAskEvent(handler: (text: string, context?: AskContext) => void) {
  const fire = useEffectEvent(handler);
  useEffect(() => {
    if (pendingAsk && Date.now() - pendingAsk.at < 6000) {
      const { text, context } = pendingAsk;
      pendingAsk = null;
      setTimeout(() => fire(text, context), 120);
    }
    const on = (e: Event) => { pendingAsk = null; const d = (e as CustomEvent<Ask>).detail; fire(d.text, d.context); };
    window.addEventListener(ASK_EVENT, on);
    return () => window.removeEventListener(ASK_EVENT, on);
  }, []);
}
