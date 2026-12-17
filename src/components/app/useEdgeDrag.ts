"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

/**
 * Lets a handle be dragged to open or close the sidebar. Dragging far enough in the right direction decides
 * it; a plain click still toggles, so it works from the keyboard and on a trackpad tap too.
 * `dx` follows the pointer while dragging so the sidebar can move with it.
 */
export function useEdgeDrag(direction: "close" | "open", onDecide: (open: boolean) => void) {
  const start = useRef<number | null>(null);
  const [dx, setDx] = useState(0);
  const sign = direction === "close" ? -1 : 1;
  const THRESHOLD = 48;

  const along = (x: number) => Math.max(0, (x - (start.current ?? x)) * sign);

  return {
    dx,
    handlers: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        start.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        if (start.current === null) return;
        setDx(Math.min(along(e.clientX), 256));
      },
      onPointerUp: (e: PointerEvent<HTMLElement>) => {
        if (start.current === null) return;
        const moved = along(e.clientX);
        const wasClick = Math.abs(e.clientX - start.current) < 4;
        start.current = null;
        setDx(0);
        if (moved >= THRESHOLD || wasClick) onDecide(direction === "open");
      },
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onDecide(direction === "open");
        }
      },
      onPointerCancel: () => {
        start.current = null;
        setDx(0);
      },
    },
  };
}
