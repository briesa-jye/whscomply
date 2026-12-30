import { formFields, isLive, type StripeSub } from "./stripe-billing";

export const SECRET = () => process.env.STRIPE_SECRET_KEY;

export async function stripe<T>(method: "GET" | "POST", path: string, fields?: object): Promise<T> {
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

export type List<T> = { data: T[] };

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

export async function find(orgId: string, email: string) {
  const customers = await customersOf(orgId, email);
  for (const customer of customers) {
    const subs = await stripe<List<StripeSub>>("GET", "subscriptions", { customer, status: "all", limit: 10 });
    const sub = subs.data.find(isLive);
    if (sub) return { customer, sub };
  }
  return { customer: customers[0] ?? null, sub: null };
}
