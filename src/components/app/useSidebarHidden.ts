"use client";

import { useSyncExternalStore } from "react";

/** Whether the desktop sidebar is hidden. Remembered in this browser only. */
const KEY = "whscomply-sidebar-hidden";
const listeners = new Set<() => void>();

const read = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

export function setSidebarHidden(v: boolean) {
  try {
    localStorage.setItem(KEY, v ? "1" : "0");
  } catch {
    // not saved: the sidebar still hides for this visit through the listeners below
  }
  listeners.forEach((l) => l());
}

export function useSidebarHidden(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    read,
    () => false,
  );
}
