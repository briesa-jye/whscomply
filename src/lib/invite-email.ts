/**
 * Email for invites. The demo has no server, so nothing is sent by WHSCOMPLY itself: Email it opens the person's mail app with the
 * message written and the address filled in, and Copy link covers everything else. The same messages are what a server will send
 * once there is one, so the wording lives here and not in the screens.
 */

/** An email address in one form (trimmed, lower case), or null if it is not one. */
export function normaliseEmail(input: string): string | null {
  const e = input.trim().toLowerCase();
  return /^[^\s@,;<>()]+@[^\s@,;<>()]+\.[^\s@,;<>()]{2,}$/.test(e) ? e : null;
}

/** An address with most of the name hidden, for the audit log: d***@example.com. */
export const maskEmail = (e: string) => {
  const at = e.indexOf("@");
  return at < 1 ? "***" : `${e[0]}***${e.slice(at)}`;
};

export type EmailMessage = { subject: string; body: string };

/** A link that opens the mail app with the message ready to send. */
export const mailtoHref = (to: string, m: EmailMessage) => `mailto:${to}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;

/** The email a worker gets to set up their own profile. */
export const workerInviteEmail = (companyName: string, link: string): EmailMessage => ({
  subject: `${companyName} has invited you to WHSCOMPLY`,
  body: `Hi,\n\n${companyName} has invited you to set up your worker profile on WHSCOMPLY. Put in your name, role, white card and licences from your phone:\n\n${link}\n\nThanks`,
});

/** The email a subcontractor's representative gets to join a builder's project. */
export const subInviteEmail = (i: { builder: string; subName: string; contact: string; projectName: string; link: string; email: string }): EmailMessage => ({
  subject: `${i.builder} has invited ${i.subName} to ${i.projectName}`,
  body: `Hi ${i.contact.split(" ")[0] || "there"},\n\n${i.builder} has invited ${i.subName} to work on ${i.projectName}. Subcontractors are free on WHSCOMPLY. Sign up with this email address (${i.email}) and accept the invitation to see the project, sign its SWMS and add your crew:\n\n${i.link}\n\nThanks`,
});
