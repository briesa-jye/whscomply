"use client";

import { useState } from "react";
import { alertSettingsOf, ALERT_LABELS, channelsFor } from "@/lib/alerts";
import type { AlertKey, AlertPrefs } from "@/lib/data";
import { normaliseEmail } from "@/lib/invite-email";
import { normaliseMobile } from "@/lib/worker-invites";
import { useStore } from "./DemoStore";
import { Card, CardHead, Field, field } from "./ui";

export function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-ink" : "bg-line"}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-all ${on ? "left-[1.375rem]" : "left-0.5"}`} />
    </button>
  );
}

/**
 * How one person (a worker, or a subcontractor's representative) is told: email, text or both for each reminder that concerns
 * them. What they have not chosen follows the builder's defaults, and Use the default goes back to it. Optionally their own
 * email and mobile, so there is somewhere to send it.
 */
export function AlertChoices({
  keys,
  prefs,
  onPrefs,
  contact,
}: {
  keys: readonly AlertKey[];
  prefs: AlertPrefs | undefined;
  onPrefs: (next: AlertPrefs) => void;
  contact?: { email: string; mobile: string; onSave: (c: { email: string; mobile: string }) => void };
}) {
  const store = useStore();
  const defaults = alertSettingsOf(store.settings).channels;
  const builder = store.settings.company.name;
  const [email, setEmail] = useState<string | null>(null);
  const [mobile, setMobile] = useState<string | null>(null);
  const shownEmail = email ?? contact?.email ?? "";
  const shownMobile = mobile ?? contact?.mobile ?? "";
  const emailBad = !!shownEmail.trim() && !normaliseEmail(shownEmail);
  const mobileBad = !!shownMobile.trim() && !normaliseMobile(shownMobile);
  const save = () => {
    if (!contact || emailBad || mobileBad || (email === null && mobile === null)) return;
    contact.onSave({ email: normaliseEmail(shownEmail) ?? "", mobile: shownMobile.trim() ? (normaliseMobile(shownMobile) as string) : "" });
    setEmail(null);
    setMobile(null);
  };
  const set = (key: AlertKey, channel: "email" | "text", v: boolean) => onPrefs({ ...prefs, [key]: { ...channelsFor(defaults, prefs, key), [channel]: v } });
  const reset = (key: AlertKey) => {
    const next = { ...prefs };
    delete next[key];
    onPrefs(next);
  };
  return (
    <Card className="max-w-2xl">
      <CardHead title="How you are told" sub={`${builder} can send reminders by email and by text. Choose which suits you for each. Until you choose, it follows ${builder}'s default.`} />
      {contact && (
        <div className="grid gap-4 border-b border-line p-5 sm:grid-cols-2">
          <Field label="Your email" hint="for emailed reminders">
            <input value={shownEmail} onChange={(e) => setEmail(e.target.value)} onBlur={save} type="email" autoComplete="email" className={field} />
            {emailBad && <span role="alert" className="mt-1 block text-xs font-semibold">Enter a real email address.</span>}
          </Field>
          <Field label="Your mobile" hint="for texts">
            <input value={shownMobile} onChange={(e) => setMobile(e.target.value)} onBlur={save} inputMode="tel" autoComplete="tel" className={field} />
            {mobileBad && <span role="alert" className="mt-1 block text-xs font-semibold">Enter a real mobile number.</span>}
          </Field>
        </div>
      )}
      <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-6 border-b border-line px-5 py-2 text-xs font-semibold text-ink-soft">
        <span>Reminder</span>
        <span className="w-11 text-center">Email</span>
        <span className="w-11 text-center">Text</span>
      </div>
      <ul>
        {keys.map((k) => {
          const c = channelsFor(defaults, prefs, k);
          const mine = !!prefs?.[k];
          return (
            <li key={k} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-6 border-b border-line px-5 py-4">
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{ALERT_LABELS[k].label}</span>
                <span className="block text-xs text-ink-soft">
                  {ALERT_LABELS[k].sub}.{" "}
                  {mine ? (
                    <button type="button" className="font-semibold underline" onClick={() => reset(k)}>
                      Use the default
                    </button>
                  ) : (
                    "Using the default."
                  )}
                </span>
              </span>
              <Toggle on={c.email} label={`${ALERT_LABELS[k].label} by email`} onChange={(v) => set(k, "email", v)} />
              <Toggle on={c.text} label={`${ALERT_LABELS[k].label} by text`} onChange={(v) => set(k, "text", v)} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
