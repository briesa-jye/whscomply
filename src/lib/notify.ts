/** Email to the people who run WHSCOMPLY. Server only. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminList } from "./admin-server";

export async function adminEmails(db: SupabaseClient | null) {
  const listed = adminList(process.env.ADMIN_EMAILS);
  const found = db ? (await db.from("platform_admins").select("email")).data : null;
  return [...new Set([...listed, ...(found ?? []).map((a) => a.email as string)])];
}

/** True when the email was taken for sending. */
export async function sendEmail(to: string | string[], subject: string, text: string, replyTo?: string) {
  const { RESEND_API_KEY: key, ENQUIRY_FROM, REMINDERS_FROM } = process.env;
  if (!key || !to.length) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: ENQUIRY_FROM || REMINDERS_FROM || "WHSCOMPLY <noreply@whscomply.com.au>", to, reply_to: replyTo, subject, text }),
  }).catch(() => null);
  return !!res?.ok;
}
