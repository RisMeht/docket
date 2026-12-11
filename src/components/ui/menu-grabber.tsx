"use client";

import * as React from "react";
import { useSheetDrag } from "./use-sheet-drag";

/** On a phone, menus, pickers and popovers are bottom sheets
 * (styles/mobile.css). This is their grabber, and it lets the whole sheet
 * follow a finger down to close, like the windows do. Hidden and inert on
 * wider screens and on popovers that stay beside their button. */
export function MenuGrabber() {
  const ref = React.useRef<HTMLSpanElement>(null);
  useSheetDrag(ref, true, "menu");
  return <span ref={ref} data-sheet-grabber="" aria-hidden="true" />;
}
