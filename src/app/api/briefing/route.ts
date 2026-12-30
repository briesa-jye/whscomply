import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { briefingFor } from "@/lib/briefing-server";
import { lockedOut } from "@/lib/stripe-billing";
import { find, SECRET } from "@/lib/stripe-server";
import { asUser } from "@/lib/supabase/as-user";

export const maxDuration = 60;

const no = (status: number) => Response.json({ briefing: null }, { status });

/** Today's briefing for the signed-in person's company. For the people who run it: owners, admins and site managers. */
export async function GET(request: Request) {
  await connection();
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return no(401);
  try {
    const db = asUser(url, key, token);
    const { data } = await db.auth.getUser(token);
    if (!data.user?.email) return no(401);
    const mine = await db.from("memberships").select("org_id,role,organisations(name,created_at)").eq("user_id", data.user.id).order("created_at").limit(1);
    const row = mine.data?.[0];
    if (!row || !["Owner", "Admin", "Site manager"].includes(row.role as string)) return no(403);
    const orgId = row.org_id as string;
    const org = row.organisations as unknown as { name: string; created_at: string };

    const company = { id: orgId, created: org.created_at };
    const free = process.env.BILLING_FREE_ORGS;
    if (SECRET() && lockedOut(company, null, Date.now(), free) && lockedOut(company, (await find(orgId, data.user.email)).sub?.status ?? null, Date.now(), free)) return no(402);

    const secret = process.env.SUPABASE_SECRET_KEY;
    const keeper = secret ? createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
    return Response.json({ briefing: await briefingFor(db, keeper, orgId, org.name) });
  } catch (x) {
    console.error("briefing", (x as Error).message);
    return no(502);
  }
}
