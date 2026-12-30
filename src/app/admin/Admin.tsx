"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Point } from "@/lib/admin-stats";
import { emailOf, emailProblem, friendlyError, matchProblem, passwordProblem } from "@/lib/auth";
import { accountsOn, supabase } from "@/lib/supabase/client";
import { Columns } from "./Charts";
import { Team } from "./Team";

type Off = { ok: false; message: string };
export type Overview = {
  account:
    | Off
    | {
        ok: true;
        totals: { companies: number; users: number; aiRequests: number };
        signups: Point[];
        companies: { id: string; name: string; joined: string; sample: boolean; users: number; owner: string; aiRequests: number }[];
      };
  stripe:
    | Off
    | {
        ok: true;
        live: boolean;
        monthly: number;
        thisMonth: number;
        counts: { paying: number; trial: number; overdue: number; cancelled: number };
        revenue: Point[];
        plans: Record<string, { status: string; plan: string }>;
        recent: { id: string; at: string; who: string; amount: number; refunded: number; currency: string; status: string }[];
      };
  ai: Off | { ok: true; month: number; daily: Point[]; byModel: Point[] };
};

const aud = (n: number) => n.toLocaleString("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: n % 1 ? 2 : 0 });
const usd = (n: number) => `US$${n.toLocaleString("en-AU", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const count = (n: number) => n.toLocaleString("en-AU");
const date = (s: string) => new Date(s).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });

const field = "mt-1 block w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15";
const signOut = () => void supabase().auth.signOut();

const here = () => `${window.location.origin}/admin`;

function SignIn() {
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const go = (next: typeof mode) => {
    setMode(next);
    setError("");
    setNote("");
  };
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNote("");
    const problem = emailProblem(email) || (mode === "up" ? passwordProblem(password) || matchProblem(password, again) : "");
    if (problem) return setError(problem);
    setBusy(true);
    const auth = supabase().auth;
    if (mode === "in") {
      const { error } = await auth.signInWithPassword({ email: emailOf(email), password });
      if (error) setError(friendlyError(error.message));
    } else if (mode === "forgot") {
      const { error } = await auth.resetPasswordForEmail(emailOf(email), { redirectTo: here() });
      if (error) setError(friendlyError(error.message));
      else setNote("If there is an account for that email, a reset link is on its way. Open it in this browser.");
    } else {
      const { data, error } = await auth.signUp({ email: emailOf(email), password, options: { emailRedirectTo: here() } });
      if (error) setError(friendlyError(error.message));
      else if (data.user && !data.user.identities?.length) setError("There is already an account for this email. Sign in, or reset the password.");
      else setNote("Check your email and open the link to confirm it is yours. Then sign in here.");
    }
    setBusy(false);
  };
  const link = "font-semibold text-ink underline";
  return (
    <form onSubmit={send} noValidate className="mx-auto mt-24 w-full max-w-sm space-y-4 px-5">
      <h1 className="font-display text-2xl font-bold text-ink">{mode === "in" ? "Admin sign in" : mode === "up" ? "Create your password" : "Reset your password"}</h1>
      {mode === "up" && <p className="text-sm text-ink-soft">For people who have been invited. Use the email address that was invited.</p>}
      <label className="block text-sm font-semibold text-ink">
        Email
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
      </label>
      {mode !== "forgot" && (
        <label className="block text-sm font-semibold text-ink">
          Password
          <input type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} placeholder={mode === "up" ? "At least 10 characters, with a number" : undefined} value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
        </label>
      )}
      {mode === "up" && (
        <label className="block text-sm font-semibold text-ink">
          Confirm password
          <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={field} />
        </label>
      )}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{error}</p>}
      {note && <p role="status" className="rounded-lg bg-tint px-3.5 py-2.5 text-sm text-ink">{note}</p>}
      <button type="submit" disabled={busy} className="w-full rounded-lg bg-accent py-3 font-semibold text-ink disabled:opacity-70">
        {busy ? "One moment…" : mode === "in" ? "Sign in" : mode === "up" ? "Create password" : "Send reset link"}
      </button>
      <p className="flex justify-center gap-4 text-sm">
        {mode === "in" ? (
          <>
            <button type="button" className={link} onClick={() => go("up")}>Create my password</button>
            <button type="button" className={link} onClick={() => go("forgot")}>Forgot password?</button>
          </>
        ) : (
          <button type="button" className={link} onClick={() => go("in")}>Back to sign in</button>
        )}
      </p>
    </form>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(password) || matchProblem(password, again);
    if (problem) return setError(problem);
    const { error } = await supabase().auth.updateUser({ password });
    if (error) return setError(friendlyError(error.message));
    onDone();
  };
  return (
    <form onSubmit={send} noValidate className="mx-auto mt-24 w-full max-w-sm space-y-4 px-5">
      <h1 className="font-display text-2xl font-bold text-ink">Choose a new password</h1>
      <label className="block text-sm font-semibold text-ink">
        New password
        <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
      </label>
      <label className="block text-sm font-semibold text-ink">
        Confirm password
        <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={field} />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" className="w-full rounded-lg bg-accent py-3 font-semibold text-ink">Save password</button>
    </form>
  );
}

const Tile = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <div className="rounded-xl border border-line bg-surface p-4">
    <p className="text-sm text-ink-soft">{label}</p>
    <p className="mt-1 font-display text-2xl font-bold text-ink">{value}</p>
    {sub && <p className="mt-0.5 text-xs text-ink-soft">{sub}</p>}
  </div>
);

const NotConnected = ({ name, message }: { name: string; message: string }) => (
  <p className="rounded-xl border border-dashed border-line bg-surface p-4 text-sm text-ink-soft">
    <span className="font-semibold text-ink">{name}</span> is not showing. {message}
  </p>
);

const cell = "px-4 py-2.5 text-left align-top";

export function Dashboard({ data }: { data: Overview }) {
  const { account, stripe, ai } = data;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {account.ok && <Tile label="Companies" value={count(account.totals.companies)} sub={`${count(account.totals.users)} people signed up`} />}
        {stripe.ok && <Tile label="Paying customers" value={count(stripe.counts.paying)} sub={`${stripe.counts.trial} on trial · ${stripe.counts.overdue} overdue · ${stripe.counts.cancelled} cancelled`} />}
        {stripe.ok && <Tile label="Monthly recurring" value={aud(stripe.monthly)} sub={`${aud(stripe.thisMonth)} received this month${stripe.live ? "" : " · test mode"}`} />}
        {ai.ok && <Tile label="AI cost this month" value={usd(ai.month)} sub={account.ok ? `${count(account.totals.aiRequests)} AI requests by customers` : undefined} />}
      </div>

      {!account.ok && <NotConnected name="Customer accounts" message={account.message} />}
      {!stripe.ok && <NotConnected name="Stripe" message={stripe.message} />}
      {!ai.ok && <NotConnected name="Anthropic costs" message={ai.message} />}

      <div className="grid gap-3 lg:grid-cols-2">
        {stripe.ok && <Columns title="Money received" note="Last 12 months, after refunds" points={stripe.revenue} format={aud} />}
        {account.ok && <Columns title="New companies" note="Last 12 months" points={account.signups} format={count} />}
        {ai.ok && <Columns title="Anthropic cost per day" note="Last 31 days (US dollars, UTC days)" points={ai.daily} format={usd} />}
        {ai.ok && (
          <section className="rounded-xl border border-line bg-surface p-4">
            <h2 className="font-display font-bold text-ink">Cost by model, last 31 days</h2>
            {ai.byModel.length === 0 && <p className="mt-3 text-sm text-ink-soft">No AI cost yet.</p>}
            <ul className="mt-3 space-y-3">
              {ai.byModel.map((m) => (
                <li key={m.label} className="text-sm">
                  <span className="flex justify-between gap-3"><span className="truncate text-ink">{m.label}</span><span className="tabular-nums text-ink-soft">{usd(m.value)}</span></span>
                  <span className="mt-1 block h-2 rounded-r-[4px] bg-[#e0662f]" style={{ width: `${(m.value / (ai.byModel[0].value || 1)) * 100}%` }} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {account.ok && (
        <section className="rounded-xl border border-line bg-surface">
          <h2 className="p-4 pb-2 font-display font-bold text-ink">Companies</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-xs text-ink-soft">
                <tr>{["Company", "Joined", "People", "Plan", "AI this month"].map((h) => <th key={h} className={`${cell} font-medium`}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {account.companies.map((c) => {
                  const plan = stripe.ok ? stripe.plans[c.id] : undefined;
                  return (
                    <tr key={c.id} className="border-t border-line">
                      <td className={cell}><span className="font-semibold text-ink">{c.name}</span>{c.sample && <span className="ml-2 text-xs text-ink-soft">Sample</span>}<span className="block text-xs text-ink-soft">{c.owner}</span></td>
                      <td className={cell}>{date(c.joined)}</td>
                      <td className={`${cell} tabular-nums`}>{c.users}</td>
                      <td className={cell}>{plan ? `${plan.plan.replaceAll("_", " ") || "Subscribed"} (${plan.status.replaceAll("_", " ")})` : "None"}</td>
                      <td className={`${cell} tabular-nums`}>{count(c.aiRequests)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {stripe.ok && (
        <section className="rounded-xl border border-line bg-surface">
          <h2 className="p-4 pb-2 font-display font-bold text-ink">Recent payments</h2>
          {stripe.recent.length === 0 ? (
            <p className="px-4 pb-4 text-sm text-ink-soft">No payments yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <tbody>
                  {stripe.recent.map((p) => (
                    <tr key={p.id} className="border-t border-line">
                      <td className={cell}>{date(p.at)}</td>
                      <td className={cell}>{p.who}</td>
                      <td className={cell}>{p.refunded ? "refunded" : p.status}</td>
                      <td className={`${cell} text-right tabular-nums`}>{p.amount.toFixed(2)} {p.currency}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export function Admin() {
  // undefined while we find out who is here
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!accountsOn) return;
    const { data } = supabase().auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      setToken(session?.access_token ?? null);
      if (!session) {
        setData(null);
        setError("");
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const load = useCallback(async (bearer: string) => {
    try {
      const res = await fetch("/api/admin", { headers: { authorization: `Bearer ${bearer}` }, cache: "no-store" });
      const body = await res.json();
      if (!res.ok) return setError(body.message ?? "The figures could not be loaded.");
      setError("");
      setData(body as Overview);
    } catch {
      setError("The figures could not be loaded. Check your connection.");
    }
  }, []);
  useEffect(() => {
    if (!token) return;
    const t = setTimeout(() => void load(token), 0);
    return () => clearTimeout(t);
  }, [token, load]);

  if (!accountsOn) return <p className="p-10 text-center text-sm text-ink-soft">Accounts are not switched on.</p>;
  if (token === undefined) return <p className="p-10 text-center text-sm text-ink-soft">Loading</p>;
  if (!token) return <SignIn />;
  if (recovering) return <NewPassword onDone={() => setRecovering(false)} />;
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-ink">WHSCOMPLY admin</h1>
        <span className="flex gap-4 text-sm font-semibold">
          <button type="button" onClick={() => void load(token)} className="underline">Refresh</button>
          <button type="button" onClick={signOut} className="underline">Sign out</button>
        </span>
      </header>
      {error && <p role="alert" className="mb-4 rounded-lg bg-tint px-3.5 py-3 text-sm text-ink">{error}</p>}
      {data ? <Dashboard data={data} /> : !error && <p className="text-sm text-ink-soft">Loading the figures</p>}
      {data && <Team token={token} />}
    </div>
  );
}
