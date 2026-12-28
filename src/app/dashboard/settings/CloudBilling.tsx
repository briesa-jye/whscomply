"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useStore } from "@/components/app/DemoStore";
import { btnDark, btnLight, Card, CardHead, Pill } from "@/components/app/ui";
import { ACTIVE_MEANS, BUILDER_PLANS, ENTERPRISE, planPrice, type BuilderPlan } from "@/lib/plans";
import type { Subscription } from "@/lib/stripe-billing";
import { supabase } from "@/lib/supabase/client";
import { activeSubs, activeWorkers, planBlocker } from "@/lib/usage";

interface Status {
  on: boolean;
  test?: boolean;
  gst?: boolean;
  free?: boolean;
  trialEnds?: string;
  subscription?: Subscription | null;
}

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });

async function call(body?: object, query = "") {
  const { data } = await supabase().auth.getSession();
  const res = await fetch(`/api/billing${query}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${data.session?.access_token ?? ""}`, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error ?? "Billing could not be reached. Try again.");
  return out;
}

/** Whether this company has to add a card or pay before the dashboard opens. If that cannot be found out, nobody is shut out. */
export const checkLocked = (): Promise<{ locked: boolean; ended?: boolean }> =>
  call(undefined, "?check=1").catch(() => ({ locked: false }));

/** The billing screen for a signed-in company: what Stripe says, and buttons that go to Stripe's own pages. */
export function CloudBilling({ picked }: { picked?: string }) {
  const { settings, projects, workers, subs, invites, setPlan } = useStore();
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [asking, setAsking] = useState<BuilderPlan | null>(null);

  const load = useCallback(
    () =>
      call()
        .then((s: Status) => setStatus(s))
        .catch((x: Error) => setError(x.message)),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const sub = status?.subscription ?? null;
  const current = sub?.plan ?? null;
  // the limits the app shows follow what is being paid for
  useEffect(() => {
    if (current && current !== settings.plan) setPlan(current);
  }, [current, settings.plan, setPlan]);

  const business = { projects, workers, subs, invites };
  const gst = status?.gst === false ? "" : " + GST";
  const trialLeft = !!status?.trialEnds && new Date(status.trialEnds).getTime() > new Date().getTime();

  async function go(label: string, body: object) {
    setBusy(label);
    setError("");
    setNotice("");
    try {
      const out = await call(body);
      if (out.url) return window.location.assign(out.url);
      setNotice("Your plan has changed.");
      await load();
    } catch (x) {
      setError((x as Error).message);
    }
    setBusy("");
  }

  function choose(plan: BuilderPlan) {
    setError("");
    const blocker = planBlocker(plan, business);
    if (blocker) return setError(`${plan} is too small for what is active now. ${blocker} Close finished projects first.`);
    if (sub) setAsking(plan);
    else void go(plan, { action: "checkout", plan });
  }

  if (!status)
    return (
      <Card>
        <p className="px-5 py-8 text-center text-sm text-ink-soft">{error || "Loading your plan..."}</p>
      </Card>
    );

  return (
    <div className="space-y-6">
      {notice && (
        <p role="status" className="rounded-xl bg-tint px-4 py-3 text-sm font-semibold">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm font-semibold">
          {error}
        </p>
      )}

      <Card>
        <CardHead
          title="Your plan"
          right={
            status.test ? (
              <Pill tone="solid">Test mode</Pill>
            ) : sub ? (
              <Pill tone={sub.state === "overdue" ? "solid" : "ok"}>{sub.state === "trial" ? "Free trial" : sub.state === "active" ? "Active" : "Payment overdue"}</Pill>
            ) : undefined
          }
        />
        <div className="p-5 text-sm">
          {!status.on ? (
            <p>Online payment is not switched on yet. Nothing is being charged.</p>
          ) : sub ? (
            <>
              <p className="font-display text-3xl font-extrabold tracking-tight">{sub.plan ?? "Subscribed"}</p>
              <p className="mt-2 text-ink-soft">
                {sub.until &&
                  (sub.ending
                    ? `Cancelled. You keep access until ${longDate(sub.until)}.`
                    : sub.state === "trial"
                      ? `Free until ${longDate(sub.until)}, when the first payment is taken.`
                      : sub.state === "overdue"
                        ? "The last payment did not go through. Update your card below."
                        : `Next payment ${longDate(sub.until)}.`)}
              </p>
              <button type="button" disabled={!!busy} onClick={() => go("portal", { action: "portal" })} className={`${btnLight} mt-4`}>
                {busy === "portal" ? "Opening..." : "Card, invoices and cancelling"}
              </button>
            </>
          ) : status.free ? (
            <>
              <p className="font-display text-3xl font-extrabold tracking-tight">{settings.plan ?? "Medium"}</p>
              <p className="mt-2 text-ink-soft">No payment is needed for this company.</p>
            </>
          ) : (
            <p>
              {trialLeft ? `Your free trial runs until ${longDate(status.trialEnds!)}. Choose a plan now and nothing is charged before then.` : "Your free trial has ended. Choose a plan to start paying."}
            </p>
          )}
        </div>
      </Card>

      {!status.free && (
      <Card>
        <CardHead
          title={sub ? "Change plan" : "Plans"}
          sub={`Unlimited projects. You have ${activeWorkers(business).length} active workers and ${activeSubs(business).length} active subcontractors. ${ACTIVE_MEANS}`}
        />
        <div className="grid gap-3 p-5 md:grid-cols-3">
          {BUILDER_PLANS.map((p) => {
            const on = p.name === current;
            const chosen = !sub && p.name === picked;
            return (
              <div key={p.name} className={`flex flex-col rounded-2xl border p-4 ${on || chosen ? "border-ink bg-accent/[0.08]" : "border-line"}`}>
                <p className="font-display text-lg font-extrabold">{p.name}</p>
                {chosen && <p className="text-xs font-semibold text-ink-soft">The plan you picked</p>}
                <p className="mt-1 text-2xl font-extrabold tabular-nums">
                  A${p.price}
                  <span className="text-xs font-medium text-ink-soft"> /month{gst}</span>
                </p>
                <p className="mt-3 flex-1 text-xs text-ink-soft">{p.covers}</p>
                <button type="button" disabled={!status.on || on || !!busy} onClick={() => choose(p.name)} className={`${on ? btnLight : btnDark} mt-4 justify-center disabled:opacity-60`}>
                  {on ? "Current plan" : busy === p.name ? "Opening..." : sub ? `Move to ${p.name}` : `Choose ${p.name}`}
                </button>
              </div>
            );
          })}
        </div>
        {asking && sub && (
          <div role="alertdialog" aria-label="Confirm plan change" className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-accent/[0.06] px-5 py-4 text-sm">
            <p className="max-w-xl">
              <strong>
                Move to {asking} at A${planPrice(asking)} a month{gst}?
              </strong>{" "}
              {planPrice(asking) > planPrice(current ?? "")
                ? sub.state === "trial"
                  ? "Nothing is charged until your trial ends."
                  : "Your card is charged the difference for the rest of the month now."
                : "The lower limits apply now and the lower price starts from your next bill."}
            </p>
            <span className="flex gap-2">
              <button type="button" onClick={() => setAsking(null)} className={btnLight}>
                Keep my plan
              </button>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => {
                  const plan = asking;
                  setAsking(null);
                  void go(plan, { action: "change", plan });
                }}
                className={btnDark}
              >
                Confirm
              </button>
            </span>
          </div>
        )}
        <p className="border-t border-line bg-bg px-5 py-3 text-xs text-ink-soft">
          Card details are entered on Stripe&apos;s page and never reach WHSCOMPLY. Subcontractors are free. Bigger than this?{" "}
          <Link href={ENTERPRISE.href} className="font-semibold text-ink underline">
            Ask about Enterprise
          </Link>
        </p>
      </Card>
      )}
    </div>
  );
}
