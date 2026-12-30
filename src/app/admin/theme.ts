"use client";

import { useEffect, useSyncExternalStore } from "react";

/** The admin pages have their own light or dark choice, dark unless light was picked. app/layout.tsx reads it before the first paint. */
const KEY = "whscomply-admin-theme";
const listeners = new Set<() => void>();
const read = () => {
  try {
    return localStorage.getItem(KEY) !== "light";
  } catch {
    return true;
  }
};

export function useAdminDark() {
  const dark = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    read,
    () => true,
  );
  useEffect(() => {
    const html = document.documentElement;
    if (dark) html.dataset.theme = "dark";
    else delete html.dataset.theme;
    return () => void delete html.dataset.theme;
  }, [dark]);
  const toggle = () => {
    try {
      localStorage.setItem(KEY, dark ? "light" : "dark");
    } catch {
      return; // storage blocked: stays dark
    }
    listeners.forEach((l) => l());
  };
  return [dark, toggle] as const;
}
