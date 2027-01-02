"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AccountSection } from "@/app/dashboard/settings/AccountSection";
import { checkLocked, CloudBilling } from "@/app/dashboard/settings/CloudBilling";
import { NO_PLANS_IN_APP, useInApp } from "@/lib/in-app";
import { myRole } from "@/lib/roles";
import { supabase } from "@/lib/supabase/client";
import { TRIAL_DAYS } from "@/lib/plans";
import { useStore } from "./DemoStore";

/** Remembers for this tab that the company was let in, so a reload does not wait on Stripe. It is still checked. */
const LET_IN = "whs-let-in";

/**
 * Closes the dashboard of a company that has not added a card, or is no longer paying, leaving plans, their data and sign
 * out. Workers and subcontractors have their own screens and are not affected. The demo is never locked.
 */
export function TrialLock({ children }: { children: ReactNode }) {
  const { cloud, members } = useStore();
  const inApp = useInApp();
  const [lock, setLock] = useState<{ locked: boolean; ended?: boolean } | null>(null);
  const [picked, setPicked] = useState<string>();

  useEffect(() => {
    if (!cloud) return;
    // a server that never answers must not hold the dashboard shut
    const patience = setTimeout(() => setLock((now) => now ?? { locked: false }), 6000);
    void checkLocked().then((answer) => {
      clearTimeout(patience);
      if (answer.locked) sessionStorage.removeItem(LET_IN);
      else sessionStorage.setItem(LET_IN, "1");
      setLock(answer);
    });
    void supabase()
      .auth.getSession()
      .then(({ data }) => setPicked(data.session?.user.user_metadata?.plan));
    return () => clearTimeout(patience);
  }, [cloud]);

  if (!cloud) return children;
  if (!lock)
    return sessionStorage.getItem(LET_IN) ? children : <p className="p-10 text-center text-sm text-ink-soft">Loading your workspace</p>;
  if (!lock.locked) return children;
  const role = myRole(members);
  const pays = role === "Owner" || role === "Admin";
  if (inApp)
    return (
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">Your company does not have an active plan</h1>
          <p className="mt-2 text-sm text-ink-soft">Your records are kept. {NO_PLANS_IN_APP}</p>
        </div>
        <AccountSection />
      </main>
    );
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">{lock.ended ? "Your free trial has ended" : "Add your card to start your free trial"}</h1>
        <p className="mt-2 text-sm text-ink-soft">
          {!pays
            ? "Ask an owner or admin of your company to choose a plan. Your records are kept."
            : lock.ended
              ? "Choose a plan to open your dashboard again. Your records are all still here."
              : `Choose a plan and enter your card on Stripe's page. Nothing is charged for ${TRIAL_DAYS} days, and if you cancel before then you pay nothing.`}
        </p>
      </div>
      {pays && <CloudBilling picked={picked} />}
      <AccountSection />
    </main>
  );
}
