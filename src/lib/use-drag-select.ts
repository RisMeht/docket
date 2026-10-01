"use client";

import { useEffect, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

/**
 * Apple-style draggable segmented control: grab the selected pill and
 * slide — it follows the pointer (swelling a little, like a lens), is
 * always exactly one option wide, can't leave the track, and snaps to the
 * nearest option on release. Tapping an option is a plain click.
 *
 * Once a press starts on the pill, the move/release listeners live on the
 * window, not the control: letting go *anywhere* — past either end, off
 * the control entirely, outside the window — still finishes the drag.
 * (Relying on pointer capture alone let a release beyond the track get
 * lost, stranding the pill wherever it was dragged.)
 */
export function useDragSelect({
  box,
  pill,
  itemSelector,
  onSelect,
}: {
  box: RefObject<HTMLElement | null>;
  pill: RefObject<HTMLElement | null>;
  itemSelector: string;
  onSelect: (item: HTMLElement) => void;
}) {
  const swallowClick = useRef(false);
  const cleanup = useRef<(() => void) | null>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });
  useEffect(() => () => cleanup.current?.(), []);

  const items = () => [...(box.current?.querySelectorAll<HTMLElement>(itemSelector) ?? [])];

  function onPointerDown(e: ReactPointerEvent) {
    cleanup.current?.();
    const p = pill.current;
    const b = box.current;
    if (e.button !== 0 || !p || !b) return;
    // Only the selected option (the one under the pill) can be dragged;
    // pressing any other option is always a plain tap.
    const item = (e.target as Element).closest<HTMLElement>(itemSelector);
    if (!item || !b.contains(item)) return;
    const pill0 = new DOMMatrixReadOnly(getComputedStyle(p).transform).m41;
    const w0 = p.offsetWidth;
    const center = pill0 + w0 / 2;
    if (center < item.offsetLeft || center > item.offsetLeft + item.offsetWidth) return;

    const pointerId = e.pointerId;
    const x0 = e.clientX;
    let dragging = false;
    let over: HTMLElement = item;

    const place = (clientX: number) => {
      const list = items();
      const first = list[0];
      const last = list[list.length - 1];
      if (!first || !last) return;
      const c = center + (clientX - x0);
      over = list.reduce((best, el) =>
        Math.abs(el.offsetLeft + el.offsetWidth / 2 - c) < Math.abs(best.offsetLeft + best.offsetWidth / 2 - c) ? el : best
      );
      const w = over.offsetWidth;
      const x = Math.min(last.offsetLeft + last.offsetWidth - w, Math.max(first.offsetLeft, c - w / 2));
      p.style.setProperty("width", `${w}px`);
      p.style.setProperty("transform", `translateX(${x}px)`);
      for (const el of list) el.toggleAttribute("data-drag-over", el === over);
    };

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (!dragging) {
        if (Math.abs(ev.clientX - x0) < 8) return;
        dragging = true;
        p.classList.add("is-dragging");
        p.style.setProperty("transition", "scale 220ms cubic-bezier(0.32,0.72,0,1), width 180ms cubic-bezier(0.32,0.72,0,1)");
      }
      ev.preventDefault();
      place(ev.clientX);
    };

    const finish = (ev?: Event) => {
      if (ev instanceof PointerEvent && ev.pointerId !== pointerId) return;
      stop();
      if (!dragging) return;
      swallowClick.current = true;
      // A click may not follow (released off the control) — don't leave
      // the swallow armed for the next real tap.
      setTimeout(() => (swallowClick.current = false), 0);
      p.classList.remove("is-dragging");
      for (const el of items()) el.removeAttribute("data-drag-over");
      p.style.setProperty("transition", "");
      // Snap to the option under the pill — always, wherever the pointer is.
      p.style.setProperty("transform", `translateX(${over.offsetLeft}px)`);
      p.style.setProperty("width", `${over.offsetWidth}px`);
      onSelectRef.current(over);
    };

    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("blur", finish);
      cleanup.current = null;
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    window.addEventListener("blur", finish);
    cleanup.current = stop;
  }

  function onClickCapture(e: ReactMouseEvent) {
    if (swallowClick.current) {
      swallowClick.current = false;
      e.stopPropagation();
      e.preventDefault();
    }
  }

  return { onPointerDown, onClickCapture };
}
