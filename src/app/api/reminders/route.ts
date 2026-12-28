import { connection } from "next/server";

/** Whether the daily reminder emails are switched on for this site, so the settings page can say so truthfully. */
export async function GET() {
  await connection();
  const { SUPABASE_SECRET_KEY, RESEND_API_KEY, CRON_SECRET } = process.env;
  return Response.json({ on: !!(SUPABASE_SECRET_KEY && RESEND_API_KEY && CRON_SECRET) });
}
