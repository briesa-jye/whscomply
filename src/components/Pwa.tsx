"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon } from "./Icons";
import { Modal } from "./app/Modal";
import { btnDark, btnLight, Card, CardHead } from "./app/ui";

/**
 * Installing WHSCOMPLY on a phone. Chrome and Edge on Android offer a one-tap install (the browser tells us when);
 * iPhone and iPad have no install button, so people are shown the Share, Add to Home Screen steps.
 */

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type InstallState = {
  /** the browser's own install prompt, when it has offered one */
  prompt: BeforeInstallPromptEvent | null;
  /** already running as an installed app */
  installed: boolean;
  /** an iPhone or iPad where installing means the Share menu */
  ios: boolean;
  ready: boolean;
};

const SERVER: InstallState = { prompt: null, installed: false, ios: false, ready: false };
let state: InstallState = SERVER;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const set = (patch: Partial<InstallState>) => {
  state = { ...state, ...patch };
  emit();
};

const standalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  // iPadOS reports itself as a Mac, but a Mac has no touch screen
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

if (typeof window !== "undefined") {
  state = { prompt: null, installed: standalone(), ios: isIos(), ready: true };
  // this fires once, early, so it is caught here when the file loads and not only when a component asks
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    set({ prompt: e as BeforeInstallPromptEvent });
  });
  window.addEventListener("appinstalled", () => set({ prompt: null, installed: true }));
  window.matchMedia("(display-mode: standalone)").addEventListener("change", () => set({ installed: standalone() }));
}

export function useInstall() {
  const s = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => SERVER,
  );
  return {
    ...s,
    /** the browser can install it with one tap */
    canPrompt: !!s.prompt && !s.installed,
    /** installing means opening the Share menu */
    needsSteps: s.ios && !s.installed,
    install: async () => {
      const p = state.prompt;
      if (!p) return false;
      await p.prompt();
      const choice = await p.userChoice;
      // a prompt can only be used once
      set({ prompt: null });
      return choice.outcome === "accepted";
    },
  };
}

/** Registers the service worker that makes the app installable and keeps it usable on poor signal. Production only. */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const go = () => void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    if (document.readyState === "complete") go();
    else {
      window.addEventListener("load", go, { once: true });
      return () => window.removeEventListener("load", go);
    }
  }, []);
  return null;
}

/* ---------- the iPhone steps ---------- */

function IosSteps({ onClose }: { onClose: () => void }) {
  const steps = [
    ["Open WHSCOMPLY in Safari", "Installing works from Safari on iPhone and iPad."],
    ["Tap the Share button", "The square with an arrow pointing up, at the bottom of the screen (at the top on iPad)."],
    ["Scroll down and tap Add to Home Screen", "You may need to scroll the list of options."],
    ["Tap Add", "WHSCOMPLY appears on your home screen and opens full screen, like any other app."],
  ];
  return (
    <Modal title="Add WHSCOMPLY to your iPhone" sub="Three taps in Safari" onClose={onClose}>
      <ol className="space-y-4">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/25 text-sm font-bold">{i + 1}</span>
            <span>
              <span className="block text-sm font-semibold">{t}</span>
              <span className="block text-sm text-ink-soft">{d}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-5 flex justify-end">
        <button type="button" onClick={onClose} className={btnDark}>
          Got it
        </button>
      </div>
    </Modal>
  );
}

/* ---------- the banner shown on phones ---------- */

const DISMISSED = "whscomply-install-dismissed";
const dismissListeners = new Set<() => void>();
const readDismissed = () => {
  try {
    return localStorage.getItem(DISMISSED) === "1";
  } catch {
    return false;
  }
};
const subscribeDismissed = (cb: () => void) => {
  dismissListeners.add(cb);
  return () => dismissListeners.delete(cb);
};

/** A small prompt on phones and tablets, shown until it is installed or dismissed. Desktop users find the option in Settings. */
export function InstallBanner() {
  const i = useInstall();
  const dismissed = useSyncExternalStore(subscribeDismissed, readDismissed, () => true);
  const small = useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(max-width: 1023px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(max-width: 1023px)").matches,
    () => false,
  );
  const [steps, setSteps] = useState(false);

  if (!i.ready || i.installed || dismissed || !small || !(i.canPrompt || i.needsSteps)) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED, "1");
    } catch {
      // not remembered, but it still goes away for this visit
    }
    dismissListeners.forEach((l) => l());
  };

  return (
    <>
      <div role="region" aria-label="Install the app" className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 print:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl border border-line" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Install WHSCOMPLY</p>
          <p className="text-xs text-ink-soft">Open it from your home screen, full screen, like an app.</p>
        </div>
        <button
          type="button"
          onClick={() => (i.canPrompt ? void i.install() : setSteps(true))}
          className={`${btnDark} shrink-0 !px-4 !py-2`}
        >
          {i.canPrompt ? "Install" : "Show me how"}
        </button>
        <button type="button" onClick={dismiss} aria-label="Not now" className="shrink-0 rounded-full p-1.5 text-ink-soft hover:bg-tint hover:text-ink">
          <Icon name="close" className="h-4 w-4" />
        </button>
      </div>
      {steps && <IosSteps onClose={() => setSteps(false)} />}
    </>
  );
}

/* ---------- the card in Settings ---------- */

/** Always available: installs with one tap where the browser allows it, and says how everywhere else. */
export function InstallCard({ className = "" }: { className?: string }) {
  const i = useInstall();
  const [steps, setSteps] = useState(false);
  const [done, setDone] = useState(false);

  return (
    <Card className={className}>
      <CardHead title="Install the app" sub="Put WHSCOMPLY on your phone's home screen." />
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="min-w-0 text-sm">
          {i.installed ? (
            <p className="flex items-center gap-2 font-semibold">
              <Icon name="check" className="h-4 w-4" /> You are using the installed app.
            </p>
          ) : done ? (
            <p className="font-semibold">Installed. Look for WHSCOMPLY on your home screen.</p>
          ) : (
            <>
              <p className="font-semibold">It opens full screen, works on patchy site signal and keeps recent pages.</p>
              <p className="mt-1 text-ink-soft">
                {i.canPrompt
                  ? "Your browser can install it with one tap."
                  : i.needsSteps
                    ? "On iPhone and iPad, installing is done from Safari's Share menu."
                    : "In Chrome, Edge or Samsung Internet, open the browser menu and choose Install app or Add to Home screen."}
              </p>
            </>
          )}
        </div>
        {!i.installed && !done && (i.canPrompt || i.needsSteps) && (
          <button
            type="button"
            onClick={async () => {
              if (i.canPrompt) setDone(await i.install());
              else setSteps(true);
            }}
            className={i.canPrompt ? btnDark : btnLight}
          >
            {i.canPrompt ? "Install" : "Show me how"}
          </button>
        )}
      </div>
      {steps && <IosSteps onClose={() => setSteps(false)} />}
    </Card>
  );
}
