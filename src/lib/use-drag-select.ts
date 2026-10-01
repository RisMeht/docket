"use client";

import { useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

/**
 * Apple-style draggable segmented control: press anywhere on the track
 * and slide — the glass pill follows the finger (and swells a little, like
 * a lens), then snaps to the nearest option on release. A plain tap still
 * behaves like a normal click.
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
  const state = useRef<{ id: number; x0: number; pill0: number; w0: number; dragging: boolean } | null>(null);
  const swallowClick = useRef(false);

  const items = () => [...(box.current?.querySelectorAll<HTMLElement>(itemSelector) ?? [])];

  function onPointerDown(e: ReactPointerEvent) {
    state.current = null;
    if (e.button !== 0 || !pill.current) return;
    // Like iOS: only the selected option (the one under the pill) can be
    // dragged. Pressing any other option is always a plain tap — a quick
    // trackpad click that wobbles a few pixels must never turn into a drag.
    const item = (e.target as Element).closest<HTMLElement>(itemSelector);
    if (!item || !box.current?.contains(item)) return;
    const m = new DOMMatrixReadOnly(getComputedStyle(pill.current).transform);
    const pillCenter = m.m41 + pill.current.offsetWidth / 2;
    if (pillCenter < item.offsetLeft || pillCenter > item.offsetLeft + item.offsetWidth) return;
    state.current = { id: e.pointerId, x0: e.clientX, pill0: m.m41, w0: pill.current.offsetWidth, dragging: false };
  }

  function onPointerMove(e: ReactPointerEvent) {
    const s = state.current;
    const b = box.current;
    const p = pill.current;
    if (!s || !b || !p || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x0;
    if (!s.dragging) {
      if (Math.abs(dx) < 8) return;
      s.dragging = true;
      b.setPointerCapture(e.pointerId);
      p.classList.add("is-dragging");
      p.style.setProperty("transition", "scale 220ms cubic-bezier(0.32,0.72,0,1), width 180ms cubic-bezier(0.32,0.72,0,1)");
    }
    const list = items();
    const first = list[0];
    const last = list[list.length - 1];
    if (!first || !last) return;
    // Follow the pointer by the pill's centre, and take on the width of the
    // option underneath — the pill is always exactly one option wide and
    // can never slide past either end of the track.
    const center0 = s.pill0 + s.w0 / 2 + dx;
    const over = list.reduce((best, el) =>
      Math.abs(el.offsetLeft + el.offsetWidth / 2 - center0) < Math.abs(best.offsetLeft + best.offsetWidth / 2 - center0) ? el : best
    );
    const w = over.offsetWidth;
    const x = Math.min(last.offsetLeft + last.offsetWidth - w, Math.max(first.offsetLeft, center0 - w / 2));
    p.style.setProperty("width", `${w}px`);
    p.style.setProperty("transform", `translateX(${x}px)`);
    // The option under the pill lights up as you slide, like iOS.
    for (const el of list) el.toggleAttribute("data-drag-over", el === over);
  }

  function finish(e: ReactPointerEvent) {
    const s = state.current;
    state.current = null;
    const p = pill.current;
    if (!s || !s.dragging || !p) return;
    swallowClick.current = true;
    const m = new DOMMatrixReadOnly(getComputedStyle(p).transform);
    const center = m.m41 + p.offsetWidth / 2;
    const target = items().reduce<{ el: HTMLElement | null; d: number }>(
      (best, el) => {
        const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - center);
        return d < best.d ? { el, d } : best;
      },
      { el: null, d: Infinity }
    ).el;
    p.classList.remove("is-dragging");
    for (const el of items()) el.removeAttribute("data-drag-over");
    p.style.setProperty("transition", "");
    if (target) {
      // Snap there ourselves too, in case the selection didn't change.
      p.style.setProperty("transform", `translateX(${target.offsetLeft}px)`);
      p.style.setProperty("width", `${target.offsetWidth}px`);
      onSelect(target);
    }
    if (box.current?.hasPointerCapture(e.pointerId)) box.current.releasePointerCapture(e.pointerId);
  }

  function onClickCapture(e: ReactMouseEvent) {
    if (swallowClick.current) {
      swallowClick.current = false;
      e.stopPropagation();
      e.preventDefault();
    }
  }

  // Losing the pointer (it left the window, the OS took it) still snaps
  // the pill to an option — it can never be left stranded between two.
  return { onPointerDown, onPointerMove, onPointerUp: finish, onPointerCancel: finish, onLostPointerCapture: finish, onClickCapture };
}
