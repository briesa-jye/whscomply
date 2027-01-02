"use client";

import type { ReactNode } from "react";
import { Card, CardHead, Stat } from "@/components/app/ui";
import type { Point } from "@/lib/admin-stats";
import { Columns } from "./Charts";
import type { Overview } from "./types";

export type View = "dashboard" | "money" | "customers" | "ai" | "admins" | "enquiries" | "errors";

const aud = (n: number) => n.toLocaleString("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: n % 1 ? 2 : 0 });
const usd = (n: number) => `US$${n.toLocaleString("en-AU", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const count = (n: number) => n.toLocaleString("en-AU");
const date = (s: string) => new Date(s).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });

type Account = Extract<Overview["account"], { ok: true }>;
type Money = Extract<Overview["stripe"], { ok: true }>;

const cell = "px-5 py-3 text-left align-top max-lg:px-4";
const Empty = ({ children }: { children: ReactNode }) => <p className="px-5 py-6 text-sm text-ink-soft max-lg:px-4">{children}</p>;
const Tiles = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>;
const Pair = ({ children }: { children: ReactNode }) => <div className="grid gap-3 xl:grid-cols-2">{children}</div>;

const NotConnected = ({ name, message }: { name: string; message: string }) => (
  <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-sm text-ink-soft">
    <span className="font-semibold text-ink">{name}</span> is not showing. {message}
  </p>
);

function Bars({ title, sub, rows, format, empty }: { title: string; sub?: string; rows: Point[]; format: (n: number) => string; empty: string }) {
  const top = Math.max(1e-9, ...rows.map((r) => r.value));
  return (
    <Card>
      <CardHead title={title} sub={sub} />
      {rows.every((r) => !r.value) ? (
        <Empty>{empty}</Empty>
      ) : (
        <ul className="space-y-3.5 p-5 max-lg:p-4">
          {rows.map((r) => (
            <li key={r.label} className="text-sm">
              <span className="flex justify-between gap-3">
                <span className="truncate">{r.label}</span>
                <span className="tabular-nums text-ink-soft">{format(r.value)}</span>
              </span>
              <span className="mt-1.5 block h-2 rounded-full bg-tint">
                <span className="block h-2 rounded-full bg-[#e0662f]" style={{ width: `${(r.value / top) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const subscriptions = (s: Money) => [
  { label: "Paying", value: s.counts.paying },
  { label: "On trial", value: s.counts.trial },
  { label: "Overdue", value: s.counts.overdue },
  { label: "Cancelled", value: s.counts.cancelled },
];

function Payments({ rows }: { rows: Money["recent"] }) {
  return (
    <Card>
      <CardHead title="Recent payments" sub="From Stripe" />
      {rows.length === 0 ? (
        <Empty>No payments yet.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[440px] text-sm">
            <tbody className="divide-y divide-line">
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className={`${cell} whitespace-nowrap text-ink-soft`}>{date(p.at)}</td>
                  <td className={cell}>{p.who}</td>
                  <td className={`${cell} text-ink-soft`}>{p.refunded ? "refunded" : p.status}</td>
                  <td className={`${cell} whitespace-nowrap text-right font-semibold tabular-nums`}>{p.amount.toFixed(2)} {p.currency}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function Companies({ account, stripe, limit }: { account: Account; stripe: Overview["stripe"]; limit?: number }) {
  return (
    <Card>
      <CardHead title={limit ? "Newest companies" : "Companies"} sub={limit ? undefined : `${account.companies.length} in total, newest first`} />
      {account.companies.length === 0 ? (
        <Empty>No companies have signed up yet.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead className="border-b border-line text-xs text-ink-soft">
              <tr>{["Company", "Joined", "People", "Plan", "AI this month"].map((h) => <th key={h} className={`${cell} font-medium`}>{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {account.companies.slice(0, limit).map((c) => {
                const plan = stripe.ok ? stripe.plans[c.id] : undefined;
                return (
                  <tr key={c.id}>
                    <td className={cell}>
                      <span className="font-semibold">{c.name}</span>
                      {c.sample && <span className="ml-2 rounded-full bg-tint px-2 py-0.5 text-[11px] text-ink-soft">Sample</span>}
                      <span className="block text-xs text-ink-soft">{c.owner}</span>
                    </td>
                    <td className={`${cell} whitespace-nowrap`}>{date(c.joined)}</td>
                    <td className={`${cell} tabular-nums`}>{c.users}</td>
                    <td className={cell}>{plan ? `${plan.plan.replaceAll("_", " ") || "Subscribed"} (${plan.status.replaceAll("_", " ")})` : <span className="text-ink-soft">None</span>}</td>
                    <td className={`${cell} tabular-nums`}>{count(c.aiRequests)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function Enquiries({ rows }: { rows: Extract<Overview["enquiries"], { ok: true }>["rows"] }) {
  return (
    <Card>
      {rows.length === 0 ? (
        <Empty>No enquiries yet.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map(({ id, details: d, emailed, at }) => (
            <li key={id} className="p-5 text-sm max-lg:p-4">
              <p className="flex flex-wrap justify-between gap-2">
                <span className="font-semibold">{d.company}, {d.name}</span>
                <span className="text-ink-soft">{date(at)}{emailed ? "" : " · not emailed"}</span>
              </p>
              <p className="text-ink-soft">
                <a className="underline" href={`mailto:${d.email}`}>{d.email}</a>
                {[d.phone, d.role, d.state, d.workers && `${d.workers} workers`, d.subs && `${d.subs} subcontractors`].filter(Boolean).map((x) => ` · ${x}`)}
              </p>
              <p className="mt-2 whitespace-pre-wrap">{d.message}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Errors({ rows }: { rows: Extract<Overview["errors"], { ok: true }>["rows"] }) {
  return (
    <Card>
      {rows.length === 0 ? (
        <Empty>No errors recorded.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.key} className="p-5 text-sm max-lg:p-4">
              <p className="break-words font-semibold">{r.message}</p>
              <p className="text-ink-soft">{r.place || "unknown"} · {r.source} · {count(r.times)} {r.times === 1 ? "time" : "times"} · last {date(r.last)}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function Views({ view, data }: { view: Exclude<View, "admins">; data: Overview }) {
  const { account, stripe, ai, enquiries, errors } = data;
  const needs = { dashboard: ["account", "stripe", "ai"], money: ["stripe"], customers: ["account"], ai: ["ai"], enquiries: ["enquiries"], errors: ["errors"] }[view];
  const missing = [
    !account.ok && needs.includes("account") && <NotConnected key="a" name="Customer accounts" message={account.message} />,
    !stripe.ok && needs.includes("stripe") && <NotConnected key="s" name="Stripe" message={stripe.message} />,
    !ai.ok && needs.includes("ai") && <NotConnected key="i" name="Anthropic costs" message={ai.message} />,
    !enquiries.ok && needs.includes("enquiries") && <NotConnected key="e" name="Enquiries" message={enquiries.message} />,
    !errors.ok && needs.includes("errors") && <NotConnected key="x" name="Errors" message={errors.message} />,
  ];
  const revenue = stripe.ok && <Columns title="Money received" note="Last 12 months, after refunds" points={stripe.revenue} format={aud} />;
  const signups = account.ok && <Columns title="New companies" note="Last 12 months" points={account.signups} format={count} />;
  const spend = ai.ok && <Columns title="Anthropic cost per day" note="Last 31 days, US dollars" points={ai.daily} format={usd} />;
  const recurring = stripe.ok && <Stat label="Monthly recurring" value={aud(stripe.monthly)} note={stripe.live ? "From active subscriptions" : "Stripe test mode"} />;
  const received = stripe.ok && <Stat label="Received this month" value={aud(stripe.thisMonth)} note="After refunds" />;
  const paying = stripe.ok && <Stat label="Paying customers" value={count(stripe.counts.paying)} note={`${stripe.counts.trial} on trial`} />;
  const companies = account.ok && <Stat label="Companies" value={count(account.totals.companies)} note={`${count(account.totals.users)} people signed up`} />;
  const cost = ai.ok && <Stat label="AI cost this month" value={usd(ai.month)} note="Billed by Anthropic" />;
  const requests = account.ok && <Stat label="AI requests this month" value={count(account.totals.aiRequests)} note="Made by customers" />;

  return (
    <div className="space-y-3">
      {missing}
      {view === "enquiries" && enquiries.ok && <Enquiries rows={enquiries.rows} />}
      {view === "errors" && errors.ok && <Errors rows={errors.rows} />}
      {view === "dashboard" && (
        <>
          <Tiles>{companies}{paying}{recurring}{cost}</Tiles>
          <Pair>{revenue}{signups}</Pair>
          {stripe.ok && <Bars title="Subscriptions" sub="Where each one stands" rows={subscriptions(stripe)} format={count} empty="No subscriptions yet." />}
          {account.ok && <Companies account={account} stripe={stripe} limit={5} />}
        </>
      )}
      {view === "money" && stripe.ok && (
        <>
          <Tiles>{recurring}{received}{paying}<Stat label="Overdue" value={count(stripe.counts.overdue)} note={`${stripe.counts.cancelled} cancelled`} tone={stripe.counts.overdue ? "owed" : undefined} /></Tiles>
          {revenue}
          <Payments rows={stripe.recent} />
        </>
      )}
      {view === "customers" && account.ok && (
        <>
          <Tiles>{companies}{paying}{stripe.ok && <Stat label="On trial" value={count(stripe.counts.trial)} />}{stripe.ok && <Stat label="Cancelled" value={count(stripe.counts.cancelled)} />}</Tiles>
          {signups}
          <Companies account={account} stripe={stripe} />
        </>
      )}
      {view === "ai" && (
        <>
          <Tiles>{cost}{requests}</Tiles>
          {ai.ok && (
            <Pair>
              {spend}
              <Bars title="Cost by model" sub="Last 31 days" rows={ai.byModel} format={usd} empty="No AI cost yet." />
            </Pair>
          )}
          {account.ok && (
            <Bars
              title="AI use by company"
              sub="Requests this month"
              rows={account.companies.filter((c) => c.aiRequests > 0).sort((a, b) => b.aiRequests - a.aiRequests).slice(0, 10).map((c) => ({ label: c.name, value: c.aiRequests }))}
              format={count}
              empty="Nobody has used the AI this month."
            />
          )}
        </>
      )}
    </div>
  );
}
