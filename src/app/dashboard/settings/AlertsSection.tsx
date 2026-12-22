"use client";

import { useState } from "react";
import { ALL, useStore } from "@/components/app/DemoStore";
import { useAttention } from "@/components/app/useAttention";
import { Card, CardHead, Field, field, Pill } from "@/components/app/ui";
import { Toggle } from "@/components/app/AlertChoices";
import { alertSettingsOf, ALERT_KEYS, ALERT_LABELS, EXPIRY_KEYS, planAlerts } from "@/lib/alerts";
import { STAGE_CHOICES } from "@/lib/expiries";
import { todayISO } from "@/lib/format";
import { inductionReminders } from "@/lib/induction";
import { me, type AlertKey } from "@/lib/data";
import { normaliseEmail } from "@/lib/invite-email";
import { normaliseMobile } from "@/lib/worker-invites";

/**
 * Which reminders also go by email or text, to whom, and a preview of what would go out today. There is no server in the demo, so
 * nothing is sent: the choices are kept, and the preview is the same plan a server will run.
 */
export function AlertsSection() {
  const s = useStore();
  const attention = useAttention(ALL);
  const a = alertSettingsOf(s.settings);
  const [email, setEmail] = useState<string | null>(null);
  const [mobile, setMobile] = useState<string | null>(null);
  const shownEmail = email ?? a.email;
  const shownMobile = mobile ?? a.mobile;
  const emailBad = !!shownEmail.trim() && !normaliseEmail(shownEmail);
  const mobileBad = !!shownMobile.trim() && !normaliseMobile(shownMobile);

  const plan = planAlerts({
    settings: a,
    notify: s.settings.notify,
    company: s.settings.company.name,
    yourName: s.settings.user?.name ?? me.name,
    attention,
    workers: s.workers,
    subs: s.subs,
    swms: s.swms,
    inductionReminders: inductionReminders({ projects: s.projects, workers: s.workers, records: s.inductions, inductions: s.siteInductions ?? [], today: todayISO(), warnDays: s.settings.warnDays }),
    projectName: (id) => s.projects.find((p) => p.id === id)?.name ?? "a project",
    plant: s.plant,
    projects: s.projects,
    docs: s.docs,
    chemicals: s.chemicals,
    carriers: s.env.carriers,
  });
  const setChannel = (key: AlertKey, channel: "email" | "text", v: boolean) => s.setAlerts({ channels: { ...a.channels, [key]: { ...a.channels[key], [channel]: v } } });

  const rows = (title: string, keys: readonly AlertKey[]) => (
    <div>
      <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-6 border-b border-line bg-tint/50 px-5 py-2 text-xs font-semibold text-ink-soft">
        <span>{title}</span>
        <span className="w-11 text-center">Email</span>
        <span className="w-11 text-center">Text</span>
      </div>
      <ul>
        {keys.map((k) => (
          <li key={k} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-6 border-b border-line px-5 py-4">
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{ALERT_LABELS[k].label}</span>
              <span className="block text-xs text-ink-soft">{ALERT_LABELS[k].sub}</span>
            </span>
            <Toggle on={a.channels[k].email} label={`${ALERT_LABELS[k].label} by email`} onChange={(v) => setChannel(k, "email", v)} />
            <Toggle on={a.channels[k].text} label={`${ALERT_LABELS[k].label} by text`} onChange={(v) => setChannel(k, "text", v)} />
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <>
      <Card className="max-w-2xl">
        <CardHead title="Email and text" sub="The bell and dashboard always show what is on above. These are the defaults for everyone, and what you are sent. Workers and subcontractors can choose their own, from their profile and settings." />
        <div className="grid gap-4 border-b border-line p-5 sm:grid-cols-2">
          <Field label="Your email" hint="your reminders go here">
            <input value={shownEmail} onChange={(e) => setEmail(e.target.value)} onBlur={() => !emailBad && email !== null && (s.setAlerts({ email: email.trim() }), setEmail(null))} type="email" autoComplete="off" className={field} />
            {emailBad && <span role="alert" className="mt-1 block text-xs font-semibold">Enter a real email address.</span>}
          </Field>
          <Field label="Your mobile" hint="your text reminders go here">
            <input value={shownMobile} onChange={(e) => setMobile(e.target.value)} onBlur={() => !mobileBad && mobile !== null && (s.setAlerts({ mobile: mobile.trim() ? (normaliseMobile(mobile) as string) : "" }), setMobile(null))} inputMode="tel" autoComplete="off" placeholder="0412 345 678" className={field} />
            {mobileBad && <span role="alert" className="mt-1 block text-xs font-semibold">Enter a real mobile number.</span>}
          </Field>
        </div>
        {rows("Documents with an expiry", EXPIRY_KEYS)}
        {rows("Everything else", ALERT_KEYS.filter((k) => !(EXPIRY_KEYS as readonly AlertKey[]).includes(k)))}
        <div className="border-b border-line p-5">
          <p className="text-sm font-semibold">When to remind</p>
          <p className="mt-1 text-xs text-ink-soft">Days before a document runs out. There is also a notice on the day, and one every week while it stays expired. White cards do not expire, so they are never flagged.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {STAGE_CHOICES.map((d) => {
              const on = a.stages.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  // at least one stage stays on, so a document is never left with no warning at all
                  onClick={() => (on && a.stages.length === 1 ? undefined : s.setAlerts({ stages: on ? a.stages.filter((x) => x !== d) : [...a.stages, d].sort((x, y) => y - x) }))}
                  className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${on ? "border-ink bg-ink text-bg" : "border-line bg-surface"}`}
                >
                  {d} {d === 1 ? "day" : "days"}
                </button>
              );
            })}
          </div>
        </div>
        <div className="space-y-4 p-5">
          <p className="text-sm font-semibold">Also tell</p>
          <div className="flex items-center gap-4">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Each worker</span>
              <span className="block text-xs text-ink-soft">About their own tickets and licences, at their own email or mobile. Uses the Tickets and licences choice above.</span>
            </span>
            <Toggle on={a.toWorkers} label="Tell each worker about their own tickets" onChange={(v) => s.setAlerts({ toWorkers: v })} />
          </div>
          <div className="flex items-center gap-4">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Each subcontractor</span>
              <span className="block text-xs text-ink-soft">About its documents and its crew&apos;s tickets, at its representative&apos;s email or mobile. Uses the two choices above.</span>
            </span>
            <Toggle on={a.toSubs} label="Tell each subcontractor about its documents and crew tickets" onChange={(v) => s.setAlerts({ toSubs: v })} />
          </div>
        </div>
      </Card>

      <Card className="max-w-2xl">
        <CardHead title="What would go out today" sub="WHSCOMPLY does not send email or text yet. This is the message each person would get, from what is due now and your choices above." />
        {plan.messages.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink-soft">Nothing would be sent. Switch on email or text above for a reminder that has something due.</p>
        ) : (
          <ul className="divide-y divide-line">
            {plan.messages.map((m) => (
              <li key={m.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone="neutral">{m.channel === "email" ? "Email" : "Text"}</Pill>
                  <Pill tone="neutral">{m.audience === "you" ? "To you" : m.audience === "worker" ? "Worker" : "Subcontractor"}</Pill>
                  <span className="text-sm font-semibold">{m.toName}</span>
                  <span className="text-sm text-ink-soft">{m.address || ""}</span>
                  {m.blocked && <Pill tone="owed">{m.blocked}</Pill>}
                </div>
                {m.subject && <p className="mt-2 text-sm font-semibold">{m.subject}</p>}
                <pre className="mt-1 whitespace-pre-wrap font-sans text-sm text-ink-soft">{m.body}</pre>
              </li>
            ))}
          </ul>
        )}
        {plan.skipped.length > 0 && (
          <p className="border-t border-line px-5 py-3 text-xs text-ink-soft">
            Not reachable by email or text: {plan.skipped.map((x) => `${x.who} (no ${x.channel === "email" ? "email" : "mobile"})`).join(", ")}. Add it on their record.
          </p>
        )}
      </Card>
    </>
  );
}
