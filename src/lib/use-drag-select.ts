"use client";

import { slidePill } from "@/lib/slide-pill";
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

  function onPointerDown(e: ReactPointerEvent) {
    cleanup.current?.();
    const p = pill.current;
    const b = box.current;
    if (!e.isPrimary || e.button !== 0 || !p || !b) return;
    // Only the selected option (the one under the pill) can be dragged;
    // pressing any other option is always a plain tap.
    const item = (e.target as Element).closest<HTMLElement>(itemSelector);
    if (!item || !b.contains(item)) return;
    // Read geometry once at pointer-down. Pointer moves then only write the
    // pill transform, with no repeated layout measurement.
    const nodes = [...b.querySelectorAll<HTMLElement>(itemSelector)];
    const metrics = nodes.map((node) => ({ node, left: node.offsetLeft, width: node.offsetWidth, center: node.offsetLeft + node.offsetWidth / 2 }));
    const current = metrics.find((m) => m.node === item);
    if (!current) return;
    const pillTransform = getComputedStyle(p).transform;
    const pillLeft = pillTransform === "none" ? current.left : new DOMMatrixReadOnly(pillTransform).m41;
    const pillCenter = pillLeft + p.getBoundingClientRect().width / 2;
    if (pillCenter < current.left || pillCenter > current.left + current.width) return;

    const pointerId = e.pointerId;
    const x0 = e.clientX;
    let dragging = false;
    let over: HTMLElement = item;
    let latestX = x0;
    let frame = 0;

    const place = () => {
      frame = 0;
      const first = metrics[0];
      const last = metrics.at(-1);
      if (!first || !last) return;
      const center = pillCenter + (latestX - x0);
      over = metrics.reduce((best, candidate) => Math.abs(candidate.center - center) < Math.abs(best.center - center) ? candidate : best).node;
      const target = metrics.find((m) => m.node === over)!;
      const x = Math.min(last.left + last.width - target.width, Math.max(first.left, center - target.width / 2));
      p.style.setProperty("width", `${target.width}px`);
      p.style.setProperty("transform", `translateX(${x}px)`);
      for (const { node } of metrics) node.toggleAttribute("data-drag-over", node === over);
    };

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (!dragging) {
        if (Math.abs(ev.clientX - x0) < 8) return;
        dragging = true;
        // A glide still running would override the drag's inline transform.
        for (const a of p.getAnimations()) if (a.id === "pill-slide") a.cancel();
        p.classList.add("is-dragging");
        p.style.setProperty("transition", "scale 220ms cubic-bezier(0.32,0.72,0,1), width 160ms cubic-bezier(0.32,0.72,0,1)");
      }
      ev.preventDefault();
      latestX = ev.clientX;
      if (!frame) frame = requestAnimationFrame(place);
    };

    const finish = (ev?: Event) => {
      if (ev instanceof PointerEvent && ev.pointerId !== pointerId) return;
      if (dragging && frame) {
        cancelAnimationFrame(frame);
        place();
      }
      stop();
      if (!dragging) return;
      swallowClick.current = true;
      // A click may not follow (released off the control) — don't leave
      // the swallow armed for the next real tap.
      setTimeout(() => (swallowClick.current = false), 0);
      p.classList.remove("is-dragging");
      for (const { node } of metrics) node.removeAttribute("data-drag-over");
      p.style.setProperty("transition", "");
      // Snap to the option under the pill — always, wherever the pointer
      // is — gliding there from where it was let go.
      const target = metrics.find((m) => m.node === over);
      if (target) slidePill(p, target.left, target.width);
      onSelectRef.current(over);
    };

    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("blur", finish);
      if (frame) cancelAnimationFrame(frame);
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
