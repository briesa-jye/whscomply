/** Checks and wording for real accounts. Pure, so the server can run the same rules. */

export const PASSWORD_MIN = 10;

export const emailOf = (input: string) => input.trim().toLowerCase();

export function emailProblem(input: string) {
  return /^[^\s@,;<>()]+@[^\s@,;<>()]+\.[^\s@,;<>()]{2,}$/.test(emailOf(input)) ? "" : "Enter a valid email address.";
}

export function passwordProblem(pw: string) {
  if (pw.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (!/[a-z]/i.test(pw) || !/\d/.test(pw)) return "Use letters and at least one number.";
  return "";
}

export const matchProblem = (pw: string, again: string) => (pw === again ? "" : "The two passwords are not the same.");

/** The roles an Owner or Admin may invite. Only an Owner can make another Owner, which is not offered here. Workers are invited from their own profile. */
export const INVITE_ROLES = ["Admin", "Site manager", "Inspector"] as const;
export type InviteRole = (typeof INVITE_ROLES)[number];

/** The service's error messages in plain words. Anything unknown is left as a general message, so nothing internal is shown. */
export function friendlyError(message: string) {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password do not match.";
  if (m.includes("email not confirmed")) return "Confirm your email first. Open the link we sent you.";
  if (m.includes("already registered")) return "There is already an account for that email. Sign in instead.";
  if (m.includes("rate limit") || m.includes("security purposes")) return "Too many tries. Wait a few minutes, then try again.";
  if (m.includes("not authorized") && m.includes("email")) return "We cannot send email to that address yet.";
  if (m.includes("invitation is not valid")) return "This invitation is not valid for your account. It may have expired, or be for a different email address.";
  if (m.includes("password") && (m.includes("weak") || m.includes("should") || m.includes("different"))) return message;
  if (m.includes("fetch") || m.includes("network")) return "We could not reach the server. Check your connection and try again.";
  return "Something went wrong. Try again.";
}
