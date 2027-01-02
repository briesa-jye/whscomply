import Anthropic from "@anthropic-ai/sdk";
import { aiCap } from "./ai-caps";
import { reportError } from "./errors-server";
import { isFree, lockedOut, type StripeSub } from "./stripe-billing";
import { find, SECRET } from "./stripe-server";
import { asUser } from "./supabase/as-user";

export const MODEL = process.env.AI_MODEL ?? "claude-sonnet-5-5";

/* ---------- light abuse protection: same-origin only, and a per-address rate limit ---------- */

const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 90; // one agent run can take several calls

function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000)
    for (const [k, v] of hits)
      if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return recent.length > MAX_HITS;
}

export const fail = (status: number, error: string, message: string) =>
  Response.json({ error, message }, { status });

// one request to the Assistant is several calls here, so Stripe is not asked again for each of them
const plans = new Map<string, { sub: StripeSub | null; at: number }>();

async function planOf(orgId: string, email: string) {
  const known = plans.get(orgId);
  if (known && Date.now() - known.at < 60_000) return known.sub;
  const sub = SECRET() ? (await find(orgId, email)).sub : null;
  plans.set(orgId, { sub, at: Date.now() });
  return sub;
}

/**
 * Every AI call costs money, so where real accounts are on it takes a signed-in person whose company has a card on
 * file, is still inside an old trial, or is free, and has some of its monthly allowance left. A visitor to the demo is
 * told the AI is not connected.
 */
async function notACustomer(req: Request, isRequest: boolean): Promise<Response | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return fail(503, "not_configured", "Sign in to use the AI tools.");
  const signIn = () => fail(401, "sign_in", "Sign in again to use the AI tools.");
  try {
    const db = asUser(url, key, token);
    const { data } = await db.auth.getUser(token);
    if (!data.user?.email) return signIn();
    const mine = await db.from("memberships").select("org_id,organisations(created_at)").eq("user_id", data.user.id).order("created_at").limit(1);
    const row = mine.data?.[0];
    if (!row) return fail(403, "forbidden", "The AI tools are for companies using WHSCOMPLY.");
    const company = { id: row.org_id as string, created: (row.organisations as unknown as { created_at: string }).created_at };
    const free = process.env.BILLING_FREE_ORGS;
    // Stripe is only asked where the answer could matter
    const sub = isFree(company.id, free) ? null : await planOf(company.id, data.user.email);
    if (SECRET() && lockedOut(company, sub?.status ?? null, Date.now(), free))
      return fail(402, "no_plan", "Start your free trial in Settings, then Billing, to use the AI tools.");
    const cap = aiCap(company.id, sub, free);
    const used = await db.rpc("use_ai", { org: company.id, is_request: isRequest, cap });
    if (used.error) throw new Error(used.error.message);
    if (!used.data)
      return fail(429, "limit", `Your company has used its ${cap} AI requests for this month. They reset on the 1st.`);
    return null;
  } catch (x) {
    console.error("ai access", (x as Error).message);
    await reportError("server", x, "AI access check");
    return fail(502, "error", "Your account could not be checked just now. Try again.");
  }
}

/** Returns a Response to send back when the request should not run, or null when it may proceed. */
/** isRequest is false for the follow-up calls of something already counted. */
export async function guard(req: Request, isRequest = true): Promise<Response | null> {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN)
    return fail(
      503,
      "not_configured",
      "The AI tools are not connected yet. Add ANTHROPIC_API_KEY to the server environment and restart.",
    );
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host)
    return fail(403, "forbidden", "Requests must come from this site.");
  const ip = (req.headers.get("x-forwarded-for") ?? "local")
    .split(",")[0]
    .trim();
  if (limited(ip))
    return fail(
      429,
      "rate_limited",
      "That is a lot of requests in a short time. Wait a few minutes and try again.",
    );
  return notACustomer(req, isRequest);
}

export const client = () => new Anthropic();

export const apiError = (err: unknown) => {
  console.error(
    "ai error",
    err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : err,
  );
  void reportError("server", err, "AI tools");
  if (err instanceof Anthropic.RateLimitError)
    return fail(
      429,
      "busy",
      "The AI is busy right now. Try again in a moment.",
    );
  if (err instanceof Anthropic.AuthenticationError)
    return fail(
      502,
      "auth",
      "The AI key was rejected. Check ANTHROPIC_API_KEY.",
    );
  return fail(502, "error", "The AI could not finish that. Try again.");
};

/** Pulls the first JSON object out of a model reply, tolerating code fences and stray prose. */
export function parseJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

/* ---------- small coercions so a odd reply can never break the UI ---------- */

export const str = (v: unknown, max = 2000) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
export const num = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
export const pick = <T extends string>(v: unknown, list: readonly T[], d: T) =>
  list.find((x) => x.toLowerCase() === String(v ?? "").toLowerCase()) ?? d;
export const strs = (v: unknown, max = 12, each = 400) =>
  Array.isArray(v)
    ? v
        .map((x) => str(x, each))
        .filter(Boolean)
        .slice(0, max)
    : [];
export const isoDate = (v: unknown) => {
  const s = str(v, 20);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
};
