import { connection } from "next/server";
import { planPrice, type BuilderPlan } from "@/lib/plans";
import { firstChargeAt, formFields, isFree, isLive, lockedOut, isPlan, priceKey, summarise, trialEndsAt, type StripeSub } from "@/lib/stripe-billing";
import { asUser } from "@/lib/supabase/as-user";

/**
 * Paying for WHSCOMPLY. Stripe is the only record of who pays for what, so nothing about money is kept in our database
 * and nobody can edit their own plan by editing their records. Card details only ever go to Stripe's own pages.
 */

const SECRET = () => process.env.STRIPE_SECRET_KEY;

class Refused extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

async function stripe<T>(method: "GET" | "POST", path: string, fields?: object): Promise<T> {
  const query = fields ? formFields(fields).toString() : "";
  const res = await fetch(`https://api.stripe.com/v1/${path}${method === "GET" && query ? `?${query}` : ""}`, {
    method,
    cache: "no-store",
    headers: { authorization: `Bearer ${SECRET()}`, ...(method === "POST" ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
    body: method === "POST" ? query : undefined,
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error?.message ?? `Stripe ${res.status}`);
  return body as T;
}

type List<T> = { data: T[] };

/** Who is asking, and for which company: read with their own sign-in, so the database decides what they can see. */
async function who(request: Request, anyRole = false) {
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) throw new Refused("Sign in first.", 401);
  const db = asUser(url, key, token);
  const { data } = await db.auth.getUser(token);
  if (!data.user?.email) throw new Refused("Sign in first.", 401);
  // the same company the app opens: their first
  const mine = await db.from("memberships").select("org_id,role,organisations(name,created_at)").eq("user_id", data.user.id).order("created_at").limit(1);
  const row = mine.data?.[0];
  if (!row || (!anyRole && row.role !== "Owner" && row.role !== "Admin")) throw new Refused("Only an owner or admin can manage billing.", 403);
  const org = row.organisations as unknown as { name: string; created_at: string };
  return { orgId: row.org_id as string, name: org.name, created: org.created_at, email: data.user.email };
}

type Customer = { id: string; metadata: Record<string, string> };

async function customersOf(orgId: string, email: string) {
  // search lags a minute behind, the list by email does not; between them a new customer is not missed
  const [searched, listed] = await Promise.all([
    stripe<List<Customer>>("GET", "customers/search", { query: `metadata['org']:'${orgId}'` }),
    stripe<List<Customer>>("GET", "customers", { email, limit: 20 }),
  ]);
  const all = [...searched.data, ...listed.data.filter((c) => c.metadata.org === orgId)];
  return [...new Set(all.map((c) => c.id))];
}

async function find(orgId: string, email: string) {
  const customers = await customersOf(orgId, email);
  for (const customer of customers) {
    const subs = await stripe<List<StripeSub>>("GET", "subscriptions", { customer, status: "all", limit: 10 });
    const sub = subs.data.find(isLive);
    if (sub) return { customer, sub };
  }
  return { customer: customers[0] ?? null, sub: null };
}

async function priceFor(plan: BuilderPlan) {
  const key = priceKey(plan);
  const have = await stripe<List<{ id: string }>>("GET", "prices", { lookup_keys: [key], active: true });
  if (have.data[0]) return have.data[0].id;
  const made = await stripe<{ id: string }>("POST", "prices", {
    lookup_key: key,
    currency: "aud",
    unit_amount: planPrice(plan) * 100,
    recurring: { interval: "month" },
    tax_behavior: "exclusive",
    product_data: { name: `WHSCOMPLY ${plan}` },
  });
  return made.id;
}

/** Prices are listed plus GST. STRIPE_GST=off is for a seller who is not registered for it. */
async function gstRate() {
  if (process.env.STRIPE_GST === "off") return null;
  const have = await stripe<List<{ id: string; metadata: Record<string, string> }>>("GET", "tax_rates", { active: true, limit: 100 });
  const found = have.data.find((r) => r.metadata.app === "whscomply-gst");
  if (found) return found.id;
  const made = await stripe<{ id: string }>("POST", "tax_rates", { display_name: "GST", percentage: 10, inclusive: false, country: "AU", metadata: { app: "whscomply-gst" } });
  return made.id;
}

async function portal(customer: string, back: string) {
  const open = (configuration?: string) => stripe<{ url: string }>("POST", "billing_portal/sessions", { customer, return_url: back, configuration });
  try {
    return await open();
  } catch (x) {
    if (!/configuration/i.test((x as Error).message)) throw x;
    // a new Stripe account has no portal set up yet
    const made = await stripe<{ id: string }>("POST", "billing_portal/configurations", {
      features: { invoice_history: { enabled: true }, payment_method_update: { enabled: true }, subscription_cancel: { enabled: true, mode: "at_period_end" } },
    });
    return open(made.id);
  }
}

function failed(x: unknown) {
  if (x instanceof Refused) return Response.json({ error: x.message }, { status: x.status });
  console.error("billing", (x as Error).message);
  return Response.json({ error: "Stripe could not do that just now. Try again, or contact support." }, { status: 502 });
}

export async function GET(request: Request) {
  await connection();
  const check = new URL(request.url).searchParams.has("check");
  if (!SECRET()) return Response.json(check ? { locked: false } : { on: false });
  const free = process.env.BILLING_FREE_ORGS;
  try {
    if (check) {
      const me = await who(request, true);
      // Stripe is only asked once the trial is over
      const company = { id: me.orgId, created: me.created };
      const locked =
        lockedOut(company, null, Date.now(), free) && lockedOut(company, (await find(me.orgId, me.email)).sub?.status ?? null, Date.now(), free);
      return Response.json({ locked, ended: trialEndsAt(me.created) <= Date.now() });
    }
    const me = await who(request);
    const { sub } = await find(me.orgId, me.email);
    return Response.json({
      on: true,
      test: /^(sk|rk)_test_/.test(SECRET()!),
      gst: process.env.STRIPE_GST !== "off",
      free: isFree(me.orgId, free),
      trialEnds: new Date(trialEndsAt(me.created)).toISOString(),
      subscription: sub ? summarise(sub) : null,
    });
  } catch (x) {
    return failed(x);
  }
}

export async function POST(request: Request) {
  await connection();
  if (!SECRET()) return Response.json({ error: "Payments are not switched on yet." }, { status: 503 });
  try {
    const me = await who(request);
    const { action, plan } = (await request.json().catch(() => ({}))) as { action?: string; plan?: unknown };
    const back = `${new URL(request.url).origin}/dashboard/settings?tab=billing`;
    const { customer, sub } = await find(me.orgId, me.email);

    if (action === "portal") {
      if (!customer) throw new Refused("There is nothing to manage yet. Choose a plan first.");
      return Response.json({ url: (await portal(customer, back)).url });
    }
    if (!isPlan(plan)) throw new Refused("Choose a plan.");

    if (action === "change") {
      if (!sub) throw new Refused("There is no subscription to change.");
      const up = planPrice(plan) > planPrice(summarise(sub).plan ?? "");
      await stripe("POST", `subscriptions/${sub.id}`, {
        items: [{ id: sub.items.data[0].id, price: await priceFor(plan) }],
        // an upgrade is charged for the rest of the month now; a downgrade just costs less from the next bill
        proration_behavior: up ? "always_invoice" : "none",
        payment_behavior: "error_if_incomplete",
      });
      return Response.json({ changed: true });
    }

    if (action === "checkout") {
      // never a second subscription: the one they have is changed instead
      if (sub) throw new Refused("You already have a subscription. Reload this page to see it.", 409);
      // nobody trying out a shared company should be able to put their card against it
      if (isFree(me.orgId, process.env.BILLING_FREE_ORGS)) throw new Refused("No payment is needed for this company.", 409);
      const id =
        customer ?? (await stripe<{ id: string }>("POST", "customers", { email: me.email, name: me.name, metadata: { org: me.orgId } })).id;
      const rate = await gstRate();
      const firstCharge = firstChargeAt(me.created, Date.now());
      const session = await stripe<{ url: string }>("POST", "checkout/sessions", {
        mode: "subscription",
        customer: id,
        client_reference_id: me.orgId,
        line_items: [{ price: await priceFor(plan), quantity: 1 }],
        subscription_data: {
          metadata: { org: me.orgId },
          default_tax_rates: rate ? [rate] : undefined,
          trial_end: firstCharge ?? undefined,
        },
        success_url: `${back}&paid=1`,
        cancel_url: back,
      });
      return Response.json({ url: session.url });
    }
    throw new Refused("Unknown request.");
  } catch (x) {
    return failed(x);
  }
}
