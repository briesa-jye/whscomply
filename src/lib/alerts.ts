/**
 * Reminders by email and text. Who would be told what, worked out from the workspace and the settings. The demo has no server, so
 * nothing is sent: the result is shown as a preview (what would go out today), and the same function is what a server runs when
 * there is one. Nothing is stored, so there is nothing to repeat or lose.
 *
 * Three audiences, each only if switched on:
 *  - you: a digest of what is in the bell, for each reminder you chose email or text for
 *  - each worker: their own tickets and licences that are expiring or expired, SWMS they have to sign and site inductions to do again
 *  - each subcontractor's representative: the company's documents, and its crew's tickets, SWMS and inductions
 *
 * The builder sets the default channels. A worker or a subcontractor can choose their own (`alertPrefs`), and whatever they have
 * not chosen follows the default.
 */
import type { Attention } from "./attention";
import { fmtDate } from "./format";
import { hrwReminder } from "./hrw-worker";
import { daysUntil, expiryOf, type AlertKey, type AlertPrefs, type AlertSettings, type Settings, type Subcontractor, type Swms, type Ticket, type Worker } from "./data";
import type { InductionReminder } from "./induction";

export type Channel = "email" | "text";
export const ALERT_KEYS: AlertKey[] = ["tickets", "insurances", "actions", "incidents", "swms", "permits", "inductions", "plant"];

/** What each reminder does until someone changes it: SWMS and permit sign-offs by text, inductions and plant by email. Nothing else is sent. */
export const DEFAULT_CHANNELS: Record<AlertKey, { email: boolean; text: boolean }> = {
  tickets: { email: false, text: false },
  insurances: { email: false, text: false },
  actions: { email: false, text: false },
  incidents: { email: false, text: false },
  swms: { email: false, text: true },
  permits: { email: false, text: true },
  inductions: { email: true, text: false },
  plant: { email: true, text: false },
};

/** How each reminder is named on screen. */
export const ALERT_LABELS: Record<AlertKey, { label: string; sub: string }> = {
  tickets: { label: "Tickets and licences", sub: "White cards and high risk work licences nearing expiry" },
  insurances: { label: "Subcontractor documents", sub: "Insurances, WorkCover and licences nearing expiry" },
  actions: { label: "Corrective actions", sub: "Actions that are overdue or due this week" },
  incidents: { label: "Open incidents and site alerts", sub: "Incidents that have not been closed out" },
  swms: { label: "SWMS sign-offs", sub: "SWMS waiting to be signed before work starts" },
  permits: { label: "Permit sign-offs", sub: "Permits to approve, and permits still open after they expired" },
  inductions: { label: "Site inductions", sub: "Inductions to do again, ran out or running out" },
  plant: { label: "Plant", sub: "Plant to review, out of service, or due for service, tag and test" },
};

/** Which reminders a worker, and which a subcontractor's representative, can choose for themselves. */
export const WORKER_KEYS = ["tickets", "swms", "inductions"] as const satisfies readonly AlertKey[];
export const SUB_KEYS = ["insurances", "tickets", "swms", "inductions"] as const satisfies readonly AlertKey[];

/** A person's channels for a reminder: their own choice, or else the builder's default. */
export const channelsFor = (defaults: AlertSettings["channels"], prefs: AlertPrefs | undefined, key: AlertKey) => prefs?.[key] ?? defaults[key];

/** The settings with everything filled in. Nothing is sent until someone switches it on. */
export function alertSettingsOf(settings: Pick<Settings, "alerts" | "company" | "user">): AlertSettings {
  const a = settings.alerts ?? {};
  const channels = Object.fromEntries(ALERT_KEYS.map((k) => [k, { ...DEFAULT_CHANNELS[k], ...a.channels?.[k] }])) as AlertSettings["channels"];
  return {
    channels,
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
  /** which of the first four reminders are switched on at all (the bell switches). The others have no switch and are always on. */
  notify: Settings["notify"];
  company: string;
  yourName: string;
  attention: Attention[];
  workers: Worker[];
  subs: Subcontractor[];
  swms: Pick<Swms, "id" | "title" | "projectId" | "status" | "required" | "signed">[];
  inductionReminders: InductionReminder[];
  projectName: (projectId: string) => string;
  warnDays: number;
};

const KIND_KEY: Partial<Record<Attention["kind"], AlertKey>> = { ticket: "tickets", insurance: "insurances", action: "actions", incident: "incidents", swms: "swms", permit: "permits", induction: "inductions", plant: "plant" };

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

type Line = { text: string; days: number };

/** What a worker has to do, as lines: unsigned SWMS and site inductions to do again. Nothing about tickets, which have their own rules. */
function workerLines(i: AlertInput, w: Worker, key: "swms" | "inductions"): Line[] {
  if (key === "swms")
    return i.swms.filter((x) => x.status === "Active" && x.required.includes(w.id) && !x.signed.includes(w.id)).map((x) => ({ text: `SWMS to sign: ${x.title} (${i.projectName(x.projectId)})`, days: -1 }));
  return i.inductionReminders.flatMap((r) => {
    const where = i.projectName(r.projectId);
    if (r.redo.includes(w.id)) return [{ text: `Site induction to do again: ${where}`, days: -600 }];
    if (r.expired.includes(w.id)) return [{ text: `Site induction ran out: ${where}`, days: -500 }];
    const soon = r.soon.find((x) => x.workerId === w.id);
    if (soon) {
      const d = daysUntil(soon.expires);
      return [{ text: `Site induction runs out in ${d} ${d === 1 ? "day" : "days"}, on ${fmtDate(soon.expires)}: ${where}`, days: d }];
    }
    return [];
  });
}

export function planAlerts(i: AlertInput): AlertPlan {
  const messages: PlannedMessage[] = [];
  const skipped: AlertPlan["skipped"] = [];
  const channels: Channel[] = ["email", "text"];
  const bellOn = (key: AlertKey) => (key in i.notify ? i.notify[key as keyof Settings["notify"]] : true);
  const add = (m: Omit<PlannedMessage, "blocked">) => messages.push(m.address ? m : { ...m, blocked: m.channel === "email" ? "No email address yet" : "No mobile yet" });
  const subject = (m: { subject: string }) => m.subject && `${i.company}: ${m.subject}`;

  // you: what is in the bell, for each reminder you chose this channel for
  for (const c of channels) {
    const items = i.attention.filter((a) => {
      const key = KIND_KEY[a.kind];
      return key && bellOn(key) && i.settings.channels[key][c];
    });
    if (!items.length) continue;
    const lines = items.map((a) => ({ text: `${a.title}: ${a.where}. ${a.due}`, days: a.rank }));
    const m = compose(c, i.company, lines, `Hi ${i.yourName.split(" ")[0] || "there"}, these need attention:`);
    add({ id: `you-${c}`, audience: "you", channel: c, toName: i.yourName, address: (c === "email" ? i.settings.email : i.settings.mobile).trim(), ...m, subject: subject(m), count: items.length });
  }

  // each worker: their own tickets, SWMS to sign and inductions to do again, each on the channels they chose (or the default)
  if (i.settings.toWorkers)
    for (const w of i.workers)
      for (const c of channels) {
        const lines: Line[] = [];
        for (const key of WORKER_KEYS) {
          if (!bellOn(key) || !channelsFor(i.settings.channels, w.alertPrefs, key)[c]) continue;
          if (key === "tickets")
            for (const t of w.tickets) {
              const e = expiring(t, i.warnDays);
              if (e) lines.push({ text: `${t.kind} ${e.label}`, days: e.days });
            }
          else lines.push(...workerLines(i, w, key));
        }
        if (!lines.length) continue;
        const address = (c === "email" ? w.email : w.phone)?.trim() ?? "";
        if (!address) {
          skipped.push({ who: w.name, channel: c });
          continue;
        }
        const m = compose(c, i.company, lines, `Hi ${w.name.split(" ")[0]}, these need your attention:`);
        add({ id: `w-${w.id}-${c}`, audience: "worker", channel: c, toName: w.name, address, ...m, subject: subject(m), count: lines.length });
      }

  // each subcontractor's representative: the company's documents, and its crew's tickets, SWMS and inductions
  if (i.settings.toSubs)
    for (const s of i.subs) {
      const crew = i.workers.filter((x) => x.company === s.id);
      for (const c of channels) {
        const lines: Line[] = [];
        for (const key of SUB_KEYS) {
          if (!bellOn(key) || !channelsFor(i.settings.channels, s.alertPrefs, key)[c]) continue;
          if (key === "insurances")
            for (const d of s.docs) {
              const e = expiring({ kind: d.kind, expires: d.expires }, i.warnDays);
              if (e) lines.push({ text: `${d.kind} ${e.label}`, days: e.days });
            }
          else if (key === "tickets")
            for (const w of crew)
              for (const t of w.tickets) {
                const e = expiring(t, i.warnDays);
                if (e) lines.push({ text: `${w.name}, ${t.kind} ${e.label}`, days: e.days });
              }
          else if (key === "swms" || key === "inductions") for (const w of crew) for (const l of workerLines(i, w, key)) lines.push({ ...l, text: `${w.name}: ${l.text}` });
        }
        if (!lines.length) continue;
        const address = (c === "email" ? s.email : s.phone)?.trim() ?? "";
        if (!address) {
          skipped.push({ who: s.name, channel: c });
          continue;
        }
        const m = compose(c, i.company, lines, `Hi ${s.contact.split(" ")[0] || "there"}, these need attention for ${s.name}:`);
        add({ id: `s-${s.id}-${c}`, audience: "subcontractor", channel: c, toName: `${s.contact} (${s.name})`, address, ...m, subject: subject(m), count: lines.length });
      }
    }

  return { messages, skipped };
}
