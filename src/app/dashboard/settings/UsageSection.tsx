"use client";

import { useStore } from "@/components/app/DemoStore";
import { Card, CardHead, Progress } from "@/components/app/ui";
import { PLANS, type PlanName } from "@/lib/billing";
import { activeSubs, activeWorkers, liveProjects } from "@/lib/usage";

function Meter({ label, used, of, note }: { label: string; used: number; of: number; note: string }) {
  const pct = Math.min(100, Math.round((used / of) * 100));
  return (
    <div className="px-5 py-4">
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-sm tabular-nums text-ink-soft">
          {used} of {of}
        </p>
      </div>
      <Progress pct={pct} tone={pct >= 90 ? "accent" : "ink"} />
      <p className="mt-1.5 text-xs text-ink-soft">{note}</p>
    </div>
  );
}

export function UsageSection() {
  const { projects, workers, subs, invites, settings, members } = useStore();
  const plan: PlanName = settings.plan && PLANS[settings.plan] ? settings.plan : "Medium";
  const limits = PLANS[plan];
  const business = { projects, workers, subs, invites };
  const live = liveProjects(projects).length;

  return (
    <div className="space-y-6">
      <Card>
        <CardHead title="What your plan includes" sub={`${plan} plan`} />
        <div className="divide-y divide-line">
          <Meter
            label="Active workers"
            used={activeWorkers(business).length}
            of={limits.workers}
            note="Your own workers on a live project. Finish a job and that room is free again."
          />
          <Meter
            label="Active subcontractors"
            used={activeSubs(business).length}
            of={limits.subs}
            note="Subcontractors on a live project, or with an invitation to one waiting for an answer."
          />
        </div>
      </Card>

      <Card>
        <CardHead title="Unlimited on every plan" sub="Nothing here is metered or capped" />
        <dl className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0">
          {[
            ["Projects going at once", String(live)],
            ["Projects in total", String(projects.length)],
            ["People who sign in", String(members.length)],
            ["Subcontractor accounts", "Free"],
          ].map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-3 px-5 py-4 sm:border-b sm:border-line">
              <dt className="text-sm text-ink-soft">{k}</dt>
              <dd className="font-display text-xl font-extrabold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
