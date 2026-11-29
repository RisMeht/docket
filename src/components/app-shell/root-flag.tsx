"use client";

import { useLayoutEffect } from "react";

/**
 * Marks <html> while a page of this kind is showing (html[data-app] or
 * html[data-landing] in globals.css). Replaces html:has(.app-frame): a
 * :has() on the root is re-checked on every DOM insertion and restyled the
 * whole page each time a pop-up or menu opened. The inline script sets it
 * before the first paint; the effect covers client navigation.
 */
export function RootFlag({ name }: { name: "app" | "landing" }) {
  useLayoutEffect(() => {
    document.documentElement.setAttribute(`data-${name}`, "");
    return () => document.documentElement.removeAttribute(`data-${name}`);
  }, [name]);
  return <script dangerouslySetInnerHTML={{ __html: `document.documentElement.setAttribute("data-${name}","")` }} />;
}
