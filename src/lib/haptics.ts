"use client";
/*
 * A small tap the hand feels. Android: the vibration API. iPhone (iOS 18+):
 * Safari has no vibration API, but toggling a native switch input plays the
 * system's selection haptic, so a hidden one is clicked. Only works inside a
 * tap (user gesture) on iOS; elsewhere it quietly does nothing.
 */
export type Haptic = "tap" | "capture" | "success" | "warn";

let label: HTMLLabelElement | null = null;

function iosTick() {
  if (!label) {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.id = "docket-haptic";
    input.tabIndex = -1;
    input.setAttribute("aria-hidden", "true");
    input.style.display = "none";
    label = document.createElement("label");
    label.htmlFor = input.id;
    label.setAttribute("aria-hidden", "true");
    label.style.display = "none";
    document.body.append(input, label);
  }
  label.click();
}

export function haptic(kind: Haptic = "tap") {
  if (typeof window === "undefined") return;
  try {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(kind === "capture" ? 14 : kind === "success" ? [10, 50, 12] : kind === "warn" ? [20, 60, 20] : 8);
      return;
    }
    if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
      iosTick();
      if (kind === "success" || kind === "warn") window.setTimeout(iosTick, 90);
    }
  } catch {
    // never let a haptic break a tap
  }
}
