/** iOS only raises the keyboard for focus() inside the tap itself. A sheet
 * that opens on the next render is too late, so the tap focuses this
 * hidden field first; the sheet's own autofocused field then takes the
 * focus over and the keyboard stays up. */
export function primeKeyboard(): void {
  if (typeof document === "undefined" || !matchMedia("(pointer: coarse)").matches) return;
  const el = document.createElement("input");
  el.setAttribute("aria-hidden", "true");
  el.tabIndex = -1;
  el.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0;pointer-events:none";
  document.body.appendChild(el);
  el.focus({ preventScroll: true });
  setTimeout(() => el.remove(), 1200);
}
