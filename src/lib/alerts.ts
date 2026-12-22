/**
 * Reminders by email and text. Who would be told what, worked out from the workspace and the settings. The demo has no server, so
 * nothing is sent: the result is shown as a preview (what would go out today), and the same function is what a server runs when
 * there is one. Nothing is stored, so there is nothing to repeat or lose.
 *
 * Three audiences, each only if switched on:
 *  - you: a digest of what is in the bell, for each reminder you chose email or text for
 *  - each worker: their own tickets and licences that are expiring or expired
 *  - each subcontractor's representative: the company's documents and its crew's tickets
 */
import type { Attention } from "./attention";
import { fmtDate } from "./format";
import { hrwReminder } from "./hrw-worker";
import { daysUntil, expiryOf, type AlertKey, type AlertSettings, type Settings, type Subcontractor, type Ticket, type Worker } from "./data";

export type Channel = "email" | "text";
export const ALERT_KEYS: AlertKey[] = ["tickets", "insurances", "actions", "incidents"];

/** The settings with everything filled in. Nothing is sent until someone switches it on. */
export function alertSettingsOf(settings: Pick<Settings, "alerts" | "company" | "user">): AlertSettings {
  const a = settings.alerts ?? {};
  const off = { email: false, text: false };
  return {
    channels: {
      tickets: { ...off, ...a.channels?.tickets },
      insurances: { ...off, ...a.channels?.insurances },
      actions: { ...off, ...a.channels?.actions },
      incidents: { ...off, ...a.channels?.incidents },
    },
    email: a.email ?? settings.user?.email ?? settings.company.email ?? "",
    mobile: a.mobile ?? "",
    toWorkers: !!a.toWorkers,
    toSubs: !!a.toSubs,
  };
}

export type PlannedMessage = {
  id: string;
  audience: "you" | "worker" | "subcontractor";
  channel: Channel;
  toName: string;
  /** the email or mobile. Empty when there is none, and then `blocked` says what is missing. */
  address: string;
  /** emails only */
  subject: string;
  body: string;
  /** how many things it is about */
  count: number;
  blocked?: string;
};

export type AlertPlan = {
  messages: PlannedMessage[];
  /** people who would be told but have no address for a channel that is switched on */
  skipped: { who: string; channel: Channel }[];
};

export type AlertInput = {
  settings: AlertSettings;
  /** which reminders are switched on at all (the existing bell switches) */
  notify: Settings["notify"];
  company: string;
  yourName: string;
  attention: Attention[];
  workers: Worker[];
  subs: Subcontractor[];
  warnDays: number;
};

const KIND_KEY: Partial<Record<Attention["kind"], AlertKey>> = { ticket: "tickets", insurance: "insurances", action: "actions", incident: "incidents" };

type Expiring = { label: string; days: number; expired: boolean };

/** A ticket that is expiring or has expired, by the same rules as the bell: licences and cards on their own reminder stages. */
function expiring(t: Pick<Ticket, "kind" | "expires">, warnDays: number): Expiring | null {
  if (!t.expires) return null;
  const hrw = hrwReminder(t);
  const state = hrw ? (hrw.expired ? "expired" : hrw.band ? "soon" : "valid") : expiryOf(t.expires, warnDays);
  if (state !== "soon" && state !== "expired") return null;
  const days = daysUntil(t.expires);
  return { label: days < 0 ? `expired ${-days} ${-days === 1 ? "day" : "days"} ago` : days === 0 ? "expires today" : `expires in ${days} ${days === 1 ? "day" : "days"}, on ${fmtDate(t.expires)}`, days, expired: days < 0 };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** One message in the shape of its channel: a subject and a list for email, one short line for a text. */
function compose(channel: Channel, company: string, lines: { text: string; days: number }[], greeting: string): { subject: string; body: string } {
  const sorted = [...lines].sort((a, b) => a.days - b.days);
  if (channel === "email")
    return {
      subject: `${plural(sorted.length, "thing needs", "things need")} attention`,
      body: `${greeting}\n\n${sorted.map((l) => `- ${l.text}`).join("\n")}\n\nOpen WHSCOMPLY to see them and deal with them.\n\n${company}`,
    };
  const first = sorted[0].text;
  return { subject: "", body: `${company}: ${plural(sorted.length, "thing needs", "things need")} attention. ${first}${sorted.length > 1 ? ` and ${sorted.length - 1} more` : ""}. Open WHSCOMPLY.` };
}

export function planAlerts(i: AlertInput): AlertPlan {
  const messages: PlannedMessage[] = [];
  const skipped: AlertPlan["skipped"] = [];
  const channels: Channel[] = ["email", "text"];
  const on = (key: AlertKey, c: Channel) => i.settings.channels[key][c];
  const add = (m: Omit<PlannedMessage, "blocked">) => messages.push(m.address ? m : { ...m, blocked: m.channel === "email" ? "No email address yet" : "No mobile yet" });

  // you: what is in the bell, for each reminder you chose this channel for
  for (const c of channels) {
    const items = i.attention.filter((a) => {
      const key = KIND_KEY[a.kind];
      return key && i.notify[key] && on(key, c);
    });
    if (!items.length) continue;
    const lines = items.map((a) => ({ text: `${a.title}: ${a.where}. ${a.due}`, days: a.rank }));
    const m = compose(c, i.company, lines, `Hi ${i.yourName.split(" ")[0] || "there"}, these need attention:`);
    add({ id: `you-${c}`, audience: "you", channel: c, toName: i.yourName, address: (c === "email" ? i.settings.email : i.settings.mobile).trim(), ...m, subject: m.subject && `${i.company}: ${m.subject}`, count: items.length });
  }

  // each worker: their own tickets and licences, if switched on
  if (i.settings.toWorkers && i.notify.tickets)
    for (const w of i.workers) {
      const lines = w.tickets.flatMap((t) => {
        const e = expiring(t, i.warnDays);
        return e ? [{ text: `${t.kind} ${e.label}`, days: e.days }] : [];
      });
      if (!lines.length) continue;
      for (const c of channels) {
        if (!on("tickets", c)) continue;
        const address = (c === "email" ? w.email : w.phone)?.trim() ?? "";
        if (!address) {
          skipped.push({ who: w.name, channel: c });
          continue;
        }
        const m = compose(c, i.company, lines, `Hi ${w.name.split(" ")[0]}, these need your attention before you are back on site:`);
        add({ id: `w-${w.id}-${c}`, audience: "worker", channel: c, toName: w.name, address, ...m, subject: m.subject && `${i.company}: ${m.subject}`, count: lines.length });
      }
    }

  // each subcontractor's representative: the company's documents, and its crew's tickets
  if (i.settings.toSubs)
    for (const s of i.subs) {
      for (const c of channels) {
        const lines: { text: string; days: number }[] = [];
        if (i.notify.insurances && on("insurances", c))
          for (const d of s.docs) {
            const e = expiring({ kind: d.kind, expires: d.expires }, i.warnDays);
            if (e) lines.push({ text: `${d.kind} ${e.label}`, days: e.days });
          }
        if (i.notify.tickets && on("tickets", c))
          for (const w of i.workers.filter((x) => x.company === s.id))
            for (const t of w.tickets) {
              const e = expiring(t, i.warnDays);
              if (e) lines.push({ text: `${w.name}, ${t.kind} ${e.label}`, days: e.days });
            }
        if (!lines.length) continue;
        const address = (c === "email" ? s.email : s.phone)?.trim() ?? "";
        if (!address) {
          skipped.push({ who: s.name, channel: c });
          continue;
        }
        const m = compose(c, i.company, lines, `Hi ${s.contact.split(" ")[0] || "there"}, these need attention for ${s.name}:`);
        add({ id: `s-${s.id}-${c}`, audience: "subcontractor", channel: c, toName: `${s.contact} (${s.name})`, address, ...m, subject: m.subject && `${i.company}: ${m.subject}`, count: lines.length });
      }
    }

  return { messages, skipped };
}
