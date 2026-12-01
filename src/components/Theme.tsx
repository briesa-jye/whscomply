"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Light or dark for the signed-in parts of the app: the dashboard, the subcontractor portal and the worker pages.
 * The choice is kept in this browser. "System" follows the device. Public pages stay light.
 */
export type ThemePref = "light" | "dark" | "system";

const KEY = "whscomply-theme";
const listeners = new Set<() => void>();

const read = (): ThemePref => {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "dark" || v === "system" || v === "light") return v;
  } catch {
    // storage blocked: stay on light
  }
  return "light";
};

export function setThemePref(p: ThemePref) {
  try {
    localStorage.setItem(KEY, p);
  } catch {
    // not saved, still applies for this visit through the listeners
  }
  listeners.forEach((l) => l());
}

export function useThemePref(): ThemePref {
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
    () => "light",
  );
}

/** Puts the chosen theme on <html> while a signed-in layout is on screen, and takes it off again when it leaves. */
export function ThemeApplier() {
  const pref = useThemePref();
  useEffect(() => {
    const html = document.documentElement;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = pref === "dark" || (pref === "system" && mq.matches);
      if (dark) html.dataset.theme = "dark";
      else delete html.dataset.theme;
    };
    apply();
    mq.addEventListener("change", apply);
    return () => {
      mq.removeEventListener("change", apply);
      delete html.dataset.theme;
    };
  }, [pref]);
  return null;
}
