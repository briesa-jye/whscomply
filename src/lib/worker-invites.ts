/**
 * Inviting a worker by mobile. The supervisor enters a mobile number, the employer and the projects; the worker opens the link on
 * their phone and fills in their own name, role, white card and licences. Until they do, the invite is all there is: no worker
 * record exists yet. Kept against the employer (`company`: "own" or a subcontractor's id) so it can become a row of its own,
 * owned by that subcontractor, when there is a backend.
 */
import type { Worker, WorkerInvite } from "./data";

/** Where a worker's invite opens. */
export const workerInvitePath = (inviteId: string) => `/invite/worker/${inviteId}`;

/**
 * A mobile number in one form, or null if it is not one. Australian mobiles are 04xx xxx xxx, and +61 4xx xxx xxx or 61 4xx xxx xxx
 * become the same thing. An overseas number must start with + and has 8 to 15 digits. Spaces, dashes and brackets are ignored.
 */
export function normaliseMobile(input: string): string | null {
  const raw = input.trim();
  if (!raw || /[^\d\s()+\-.]/.test(raw)) return null;
  const digits = raw.replace(/[^\d+]/g, "");
  if (digits.indexOf("+") > 0 || digits.lastIndexOf("+") > 0) return null;
  const plus = digits.startsWith("+");
  const n = digits.replace(/\+/g, "");
  if (plus && n.startsWith("61")) return /^614\d{8}$/.test(n) ? `0${n.slice(2)}` : null;
  if (plus) return /^\d{8,15}$/.test(n) ? `+${n}` : null;
  if (/^614\d{8}$/.test(n)) return `0${n.slice(2)}`;
  return /^04\d{8}$/.test(n) ? n : null;
}

/** A mobile for reading: 0412 345 678, or an overseas number as it was kept. */
export const formatMobile = (m: string) => (/^04\d{8}$/.test(m) ? `${m.slice(0, 4)} ${m.slice(4, 7)} ${m.slice(7)}` : m);

/** A mobile with the middle hidden, for the audit log: 04** *** 678. */
export const maskMobile = (m: string) => (/^04\d{8}$/.test(m) ? `04** *** ${m.slice(7)}` : `${m.slice(0, 3)}*** ${m.slice(-3)}`);

/** An invite that can still be used. */
export const inviteIsOpen = (i: Pick<WorkerInvite, "status">) => i.status === "Sent" || i.status === "Opened";

export type InviteContext = {
  workers: Pick<Worker, "id" | "name" | "company" | "phone">[];
  invites: Pick<WorkerInvite, "mobile" | "company" | "status">[];
};

/** What stops an invite being sent, in plain words. Empty when it can go. */
export function inviteProblems(input: { mobile: string; company: string }, ctx: InviteContext): string[] {
  const out: string[] = [];
  const m = normaliseMobile(input.mobile);
  if (!m) return ["Enter a mobile number, such as 0412 345 678."];
  const onFile = ctx.workers.find((w) => w.company === input.company && normaliseMobile(w.phone) === m);
  if (onFile) out.push(`${onFile.name} is already on file with that mobile.`);
  if (ctx.invites.some((i) => i.company === input.company && i.mobile === m && inviteIsOpen(i))) out.push("That mobile has already been sent an invite. Use Copy link or Text again from the list.");
  return out;
}

/** The text message. The link is the only thing the worker needs to act on. */
export const inviteMessage = (companyName: string, link: string) =>
  `${companyName} has invited you to set up your worker profile on WHSCOMPLY. Add your details, white card and licences from your phone: ${link}`;

/** A link that opens the phone's messaging app with the message ready to send. The demo has no way to send a text by itself. */
export const smsHref = (mobile: string, message: string) => `sms:${mobile}?&body=${encodeURIComponent(message)}`;

/** The status in words for a list. */
export const inviteStatusText = (i: Pick<WorkerInvite, "status">) =>
  ({ Sent: "Invite sent", Opened: "Opened, not finished", Done: "Done", Cancelled: "Cancelled" })[i.status];
