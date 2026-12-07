"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { ASK_EVENT, UI_EVENT, type UiTarget } from "@/lib/ui-bus";

const AgentLauncher = dynamic(() => import("@/components/agent/agent-drawer").then((m) => m.AgentLauncher), { ssr: false });

/**
 * Ask Docket (the corner orb and its chat) is the biggest piece of the app
 * shell, and nobody uses it in the first second. It loads once the first
 * screen is up and the browser is idle, or straight away when something asks
 * for it first (the Ask button, search's "Ask Docket", a shortcut). Those
 * requests aren't lost: ui-bus replays them for a few seconds, and the chat
 * picks them up when it mounts.
 */
export function LazyAgentLauncher() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (mounted) return;
    const go = () => setMounted(true);
    const onUi = (e: Event) => {
      if ((e as CustomEvent<UiTarget>).detail === "assistant") go();
    };
    window.addEventListener(UI_EVENT, onUi);
    window.addEventListener(ASK_EVENT, go);
    const idle = typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(go, { timeout: 2500 }) : window.setTimeout(go, 1500);
    return () => {
      window.removeEventListener(UI_EVENT, onUi);
      window.removeEventListener(ASK_EVENT, go);
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, [mounted]);
  return mounted ? <AgentLauncher /> : null;
}
