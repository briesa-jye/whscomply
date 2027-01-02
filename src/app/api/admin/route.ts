import { createClient } from "@supabase/supabase-js";
import { adminOnly, serviceDb } from "@/lib/admin-server";
import { byMonth, costs, kept, monthlyRecurring, statusCounts, type AdminCharge, type AdminSub, type CostRow } from "@/lib/admin-stats";
import { SAMPLE_COMPANY } from "@/lib/sample-company";
import { SECRET, stripe } from "@/lib/stripe-server";

export const maxDuration = 60;

/** Each source answers for itself, so one that is down or not connected leaves the others showing. */
async function section<T>(name: string, work: () => Promise<T>) {
  try {
    return { ok: true as const, ...(await work()) };
  } catch (e) {
    console.error(`admin ${name}`, (e as Error).message);
    return { ok: false as const, message: (e as Error).message };
  }
}

async function everyStripe<T extends { id: string }>(path: string, fields: object) {
  const all: T[] = [];
  let after: string | undefined;
  for (let page = 0; page < 20; page++) {
    const res = await stripe<{ data: T[]; has_more: boolean }>("GET", path, { ...fields, limit: 100, starting_after: after });
    all.push(...res.data);
    if (!res.has_more) return all;
    after = res.data.at(-1)?.id;
  }
  return all;
}

async function accounts(now: Date) {
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret } = process.env;
  if (!url || !secret) throw new Error("Add SUPABASE_SECRET_KEY in Vercel.");
  const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const month = `${new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" }).format(now).slice(0, 7)}-01`;
  const [orgs, members, profiles, usage] = await Promise.all([
    db.from("organisations").select("id,name,created_at").order("created_at", { ascending: false }).limit(1000),
    db.from("memberships").select("org_id,user_id,role").limit(10000),
    db.from("profiles").select("user_id,email").limit(10000),
    db.from("ai_usage").select("org_id,requests").eq("month", month),
  ]);
  const failed = orgs.error ?? members.error ?? profiles.error ?? usage.error;
  if (failed) throw new Error(failed.message);
  const companies = (orgs.data ?? []).map((o) => {
    const mine = (members.data ?? []).filter((m) => m.org_id === o.id);
    const owner = mine.find((m) => m.role === "Owner");
    return {
      id: o.id as string,
      name: o.name as string,
      joined: o.created_at as string,
      sample: o.id === SAMPLE_COMPANY,
      users: mine.length,
      owner: (profiles.data?.find((p) => p.user_id === owner?.user_id)?.email as string) ?? "",
      aiRequests: (usage.data?.find((u) => u.org_id === o.id)?.requests as number) ?? 0,
    };
  });
  const real = companies.filter((c) => !c.sample);
  return {
    companies,
    totals: { companies: real.length, users: new Set((members.data ?? []).map((m) => m.user_id)).size, aiRequests: companies.reduce((n, c) => n + c.aiRequests, 0) },
    signups: byMonth(real.map((c) => ({ at: new Date(c.joined), value: 1 })), 12, now),
  };
}

async function payments(now: Date) {
  if (!SECRET()) throw new Error("Add STRIPE_SECRET_KEY in Vercel.");
  const since = Math.floor(now.getTime() / 1000) - 370 * 86400;
  const [subs, charges] = await Promise.all([
    everyStripe<AdminSub & { id: string }>("subscriptions", { status: "all" }),
    everyStripe<AdminCharge>("charges", { created: { gte: since } }),
  ]);
  const revenue = byMonth(charges.map((c) => ({ at: new Date(c.created * 1000), value: kept(c) })), 12, now);
  // Stripe gives a subscription's customer as an id; the customers say which company each one is
  const customers = await everyStripe<{ id: string; metadata: Record<string, string> }>("customers", {});
  const orgOf = new Map(customers.map((c) => [c.id, c.metadata.org]));
  // oldest first, so the newest subscription of each company says where it stands
  const plans: Record<string, { status: string; plan: string }> = {};
  for (const s of [...subs].sort((a, b) => a.created - b.created)) {
    const org = orgOf.get(typeof s.customer === "string" ? s.customer : s.customer.id);
    if (org) plans[org] = { status: s.status, plan: s.items.data[0]?.price.lookup_key ?? "" };
  }
  return {
    live: !SECRET()!.includes("_test_"),
    monthly: monthlyRecurring(subs),
    counts: statusCounts(subs),
    thisMonth: revenue.at(-1)!.value,
    revenue,
    plans,
    recent: charges.slice(0, 15).map((c) => ({
      id: c.id,
      at: new Date(c.created * 1000).toISOString(),
      who: c.billing_details?.name || c.billing_details?.email || "",
      amount: c.amount / 100,
      refunded: c.amount_refunded / 100,
      currency: c.currency.toUpperCase(),
      status: c.status,
    })),
  };
}

async function aiCosts(now: Date) {
  const key = process.env.ANTHROPIC_ADMIN_KEY;
  if (!key) throw new Error("Add ANTHROPIC_ADMIN_KEY in Vercel to see what Anthropic charges.");
  // whole UTC days, today included; Anthropic gives at most 31 in one request
  const to = new Date(Math.floor(now.getTime() / 86_400_000 + 1) * 86_400_000);
  const from = new Date(to.getTime() - 31 * 86_400_000);
  const rows: CostRow[] = [];
  let page = "";
  for (let i = 0; i < 20; i++) {
    const query = new URLSearchParams({ starting_at: from.toISOString(), ending_at: to.toISOString(), time_bucket_width: "1d", limit: "1000" });
    query.append("group_by[]", "model");
    if (page) query.set("page", page);
    const res = await fetch(`https://api.anthropic.com/v1/organizations/analytics/cost?${query}`, {
      cache: "no-store",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-beta": "analytics-usage-cost-2026-08-24" },
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) throw new Error(body?.error?.message ?? `Anthropic ${res.status}`);
    rows.push(...(body.data as CostRow[]));
    if (!body.has_more) break;
    page = body.next_page;
  }
  return costs(rows, from, to);
}

async function inbox() {
  const db = serviceDb();
  if (!db) throw new Error("Add SUPABASE_SECRET_KEY in Vercel.");
  const res = await db.from("enquiries").select("id,details,emailed,created_at").order("created_at", { ascending: false }).limit(100);
  if (res.error) throw new Error(res.error.message);
  return { rows: res.data.map((r) => ({ id: r.id as number, details: r.details as Record<string, string>, emailed: r.emailed as boolean, at: r.created_at as string })) };
}

async function faults() {
  const db = serviceDb();
  if (!db) throw new Error("Add SUPABASE_SECRET_KEY in Vercel.");
  const res = await db.from("app_errors").select("fingerprint,source,message,place,times,last_seen").order("last_seen", { ascending: false }).limit(100);
  if (res.error) throw new Error(res.error.message);
  return { rows: res.data.map((r) => ({ key: r.fingerprint as string, source: r.source as string, message: r.message as string, place: r.place as string, times: r.times as number, last: r.last_seen as string })) };
}

export async function GET(req: Request) {
  const who = await adminOnly(req);
  if (who instanceof Response) return who;
  const now = new Date();
  const [account, stripeData, ai, enquiries, errors] = await Promise.all([
    section("accounts", () => accounts(now)),
    section("stripe", () => payments(now)),
    section("anthropic", () => aiCosts(now)),
    section("enquiries", inbox),
    section("errors", faults),
  ]);
  return Response.json({ account, stripe: stripeData, ai, enquiries, errors }, { headers: { "cache-control": "no-store" } });
}
