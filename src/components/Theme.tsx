"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "./Icons";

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
    // the browser's top bar, and an installed app's title bar, match the theme chosen here
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
    const originals = metas.map((m) => m.content);
    const paint = () => {
      const color = html.dataset.theme === "dark" ? "#1f1e1d" : "#ffffff";
      metas.forEach((m) => (m.content = color));
    };
    const run = () => {
      apply();
      paint();
    };
    run();
    mq.addEventListener("change", run);
    return () => {
      mq.removeEventListener("change", run);
      delete html.dataset.theme;
      metas.forEach((m, i) => (m.content = originals[i]));
    };
  }, [pref]);
  return null;
}

/** A small sun or moon button that flips between light and dark. For pages with no settings page, such as the worker profile. */
export function ThemeToggle() {
  const pref = useThemePref();
  // "system" resolves to whatever the device says right now
  const dark = useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => pref === "dark" || (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches),
    () => false,
  );
  return (
    <button
      type="button"
      onClick={() => setThemePref(dark ? "light" : "dark")}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-tint"
    >
      <Icon name={dark ? "sun" : "moon"} className="h-5 w-5" />
    </button>
  );
}
