import { createClient } from "@supabase/supabase-js";
import { reportError } from "@/lib/errors-server";
import { dueNow, remindersFor } from "@/lib/reminder-run";
import { SAMPLE_COMPANY } from "@/lib/sample-company";
import type { Stored } from "@/lib/sync";

export const maxDuration = 60;

/**
 * Run once a day by Vercel (vercel.json), which sends CRON_SECRET. It reads every company with the secret key, so it
 * answers no one else. Needs SUPABASE_SECRET_KEY, RESEND_API_KEY and CRON_SECRET; until then nothing is sent.
 */
export async function GET(req: Request) {
  const { CRON_SECRET, SUPABASE_SECRET_KEY, RESEND_API_KEY, REMINDERS_FROM, NEXT_PUBLIC_SUPABASE_URL } = process.env;
  if (!CRON_SECRET || req.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) return new Response("Not allowed", { status: 401 });
  if (!SUPABASE_SECRET_KEY || !RESEND_API_KEY || !NEXT_PUBLIC_SUPABASE_URL) return Response.json({ message: "Reminder emails are not set up" }, { status: 503 });

  const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const since = new Date(now.getTime() - 60 * 86400000).toISOString();
  let sent = 0;
  let failed = 0;

  const orgs = await db.from("organisations").select("id,name");
  if (orgs.error) return Response.json({ message: orgs.error.message }, { status: 500 });
  for (const org of orgs.data) {
    // the sample company's people are made up, and their addresses could belong to real businesses
    if (org.id === SAMPLE_COMPANY) continue;
    // one company's bad data must not stop the others
    try {
      const rows: Stored[] = [];
      for (let from = 0; ; from += 1000) {
        const page = await db.from("records").select("collection,id,project_id,data,version").eq("org_id", org.id).is("deleted_at", null).order("collection").order("id").range(from, from + 999);
        if (page.error) throw page.error;
        rows.push(...(page.data as Stored[]));
        if (page.data.length < 1000) break;
      }
      const boss = await db.from("memberships").select("user_id").eq("org_id", org.id).eq("role", "Owner").order("created_at").limit(1).maybeSingle();
      if (!boss.data) continue;
      const profile = await db.from("profiles").select("full_name,email").eq("user_id", boss.data.user_id).single();
      if (profile.error) throw profile.error;
      const owner = { name: profile.data.full_name || profile.data.email, email: profile.data.email };

      // a ceiling per company, so one account cannot use the job to send large amounts of email
      for (const m of remindersFor(rows, org.name, owner, today).slice(0, 100)) {
        const address = m.address.toLowerCase();
        const log = await db.from("reminder_log").select("keys,sent_at").eq("org_id", org.id).eq("address", address).gte("sent_at", since);
        if (log.error) throw log.error;
        if (!dueNow(m.keys, log.data, now)) continue;
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: REMINDERS_FROM || "WHSCOMPLY <noreply@whscomply.com.au>", to: m.address, reply_to: owner.email, subject: m.subject, text: m.body }),
        }).catch(() => null);
        if (!res?.ok) {
          failed++;
          console.error(`Reminder not sent for company ${org.id}: ${res?.status ?? "no response"}`);
          continue;
        }
        sent++;
        const noted = await db.from("reminder_log").insert({ org_id: org.id, address, keys: m.keys });
        if (noted.error) throw noted.error;
      }
    } catch (e) {
      failed++;
      console.error(`Reminders failed for company ${org.id}`, e);
      await reportError("server", e, "/api/cron/reminders");
    }
  }
  if (failed && !sent) await reportError("server", "Reminder emails are not being sent", "/api/cron/reminders");
  return Response.json({ sent, failed });
}
