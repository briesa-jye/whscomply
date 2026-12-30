import { createClient } from "@supabase/supabase-js";
import { briefingFor } from "@/lib/briefing-server";
import { SAMPLE_COMPANY } from "@/lib/sample-company";
import { lockedOut } from "@/lib/stripe-billing";
import { find, SECRET } from "@/lib/stripe-server";

export const maxDuration = 300;

/**
 * Run by Vercel early each morning (vercel.json), which sends CRON_SECRET: has every paying company's briefing waiting
 * before anyone opens the Assistant. Any it misses is made when they do.
 */
export async function GET(req: Request) {
  const { CRON_SECRET, SUPABASE_SECRET_KEY, NEXT_PUBLIC_SUPABASE_URL, BILLING_FREE_ORGS } = process.env;
  if (!CRON_SECRET || req.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) return new Response("Not allowed", { status: 401 });
  if (!SUPABASE_SECRET_KEY || !NEXT_PUBLIC_SUPABASE_URL) return Response.json({ message: "The daily check is not set up" }, { status: 503 });

  const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const orgs = await db.from("organisations").select("id,name,created_at");
  if (orgs.error) return Response.json({ message: orgs.error.message }, { status: 500 });
  let made = 0;
  let failed = 0;
  for (const org of orgs.data) {
    // the shared sample company gets one only when someone opens it
    if (org.id === SAMPLE_COMPANY) continue;
    // one company's trouble must not stop the others
    try {
      const boss = await db.from("memberships").select("user_id").eq("org_id", org.id).eq("role", "Owner").order("created_at").limit(1).maybeSingle();
      if (!boss.data) continue;
      const company = { id: org.id as string, created: org.created_at as string };
      if (SECRET() && lockedOut(company, null, Date.now(), BILLING_FREE_ORGS)) {
        const profile = await db.from("profiles").select("email").eq("user_id", boss.data.user_id).single();
        if (profile.error) throw profile.error;
        if (lockedOut(company, (await find(org.id, profile.data.email)).sub?.status ?? null, Date.now(), BILLING_FREE_ORGS)) continue;
      }
      await briefingFor(db, db, org.id, org.name);
      made++;
    } catch (e) {
      failed++;
      console.error(`Daily check failed for company ${org.id}`, e);
    }
  }
  return Response.json({ made, failed });
}
