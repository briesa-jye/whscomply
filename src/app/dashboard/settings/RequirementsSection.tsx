"use client";

import Link from "next/link";
import { Icon } from "@/components/Icons";
import { useStore } from "@/components/app/DemoStore";
import { btnDark, btnLight, Card, CardHead, EmptyState } from "@/components/app/ui";
import { requirementScope, SUBJECT_LABEL, type RequirementSubject } from "@/lib/requirements";

const ORDER: RequirementSubject[] = ["subcontractor", "worker", "plant"];

/** What this builder asks for on top of the standard onboarding rules. */
export function RequirementsSection() {
  const s = useStore();
  const list = s.settings.requirements ?? [];
  const projectName = (id: string) => s.projects.find((p) => p.id === id)?.name ?? "a project";

  return (
    <div className="space-y-6">
      <Card>
        <CardHead
          title="Onboarding requirements"
          sub="The standard rules always apply: the white card, each plant type's registrations, the contractor's insurance. Add what your business asks for on top, for example an accreditation on projects that need one. Every requirement is mandatory and needs its file."
          right={
            <Link href="/dashboard/settings/requirements/new" className={btnDark}>
              <Icon name="plus" className="h-4 w-4" /> Add requirement
            </Link>
          }
        />
        {list.length === 0 && (
          <EmptyState
            title="Nothing added."
            body="Only the standard rules apply. Add a requirement to ask subcontractors, workers or plant for something more."
          />
        )}
      </Card>

      {ORDER.map((k) => {
        const mine = list.filter((r) => r.subject === k);
        if (!mine.length) return null;
        return (
          <Card key={k}>
            <CardHead title={SUBJECT_LABEL[k]} />
            <ul className="divide-y divide-line">
              {mine.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {r.label}
                      {r.needsExpiry && <span className="ml-2 text-xs font-normal text-ink-soft">has an expiry date</span>}
                    </p>
                    <p className="text-xs text-ink-soft">Asked of {requirementScope(r, projectName)}</p>
                    {r.note && <p className="mt-1 text-xs text-ink-soft">{r.note}</p>}
                  </div>
                  <Link href={`/dashboard/settings/requirements/${r.id}`} className={`${btnLight} !px-3 !py-1.5 text-xs`}>
                    Change
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          `Stop asking for "${r.label}"? Documents already supplied stay on file. People and plant already approved are not affected.`,
                        )
                      )
                        s.removeRequirement(r.id);
                    }}
                    className={`${btnLight} !px-3 !py-1.5 text-xs`}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
