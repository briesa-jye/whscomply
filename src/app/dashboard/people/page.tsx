"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { Select } from "@/components/app/Select";
import { WorkerDirectory } from "@/components/app/WorkerDirectory";
import { InvitedWorkers } from "@/components/app/WorkerInvites";
import { btnDark, btnLight, Chips, PageHeading } from "@/components/app/ui";
import { checkQueue } from "@/lib/hrw-worker";
import { personnelFromSearch, type PersonnelView } from "@/lib/personnel";

const never = () => () => {};
const VIEWS: PersonnelView[] = ["all", "own", "subs"];

export default function PersonnelPage() {
  const s = useScope();
  // ?view=subs or ?sub=<id> opens the list already narrowed. A choice made here holds until the address changes.
  const search = useSyncExternalStore(never, () => window.location.search, () => "");
  const [picked, setPicked] = useState<{ at: string; view: PersonnelView; sub: string } | null>(null);
  const { view, sub } = picked?.at === search ? picked : personnelFromSearch(search);
  const pick = (next: { view: PersonnelView; sub: string }) => setPicked({ at: search, ...next });

  const workers = s.workersIn;
  const count = (v: PersonnelView) => workers.filter((w) => v === "all" || (v === "own") === (w.company === "own")).length;
  const label = (v: PersonnelView) => `${v === "all" ? "Everyone" : v === "own" ? "Our workers" : "Subcontractors"} (${count(v)})`;
  // the subcontractors on the picked project, plus any with a worker in the list
  const subs = s.subs.filter((x) => x.id === sub || s.subsIn.some((y) => y.id === x.id) || workers.some((w) => w.company === x.id));
  const waiting = checkQueue(s.workers).length;

  return (
    <>
      <PageHeading
        title="Personnel"
        sub="Everyone who works on your sites, yours and your subcontractors', with their white card and licences. A lapsed ticket blocks sign-on at the gate."
        actions={
          <>
            <Link href="/dashboard/people/checks" className={btnLight}>
              Licence checks{waiting ? ` (${waiting})` : ""}
            </Link>
            <Link href={view === "subs" && sub ? `/dashboard/people/new?sub=${sub}` : "/dashboard/people/new"} className={btnDark}>
              <Icon name="plus" className="h-4 w-4" /> Invite a worker
            </Link>
          </>
        }
      />
      <div className="mb-4 empty:hidden">
        <InvitedWorkers company={view === "all" ? undefined : view === "own" ? "own" : sub || "subs"} />
      </div>
      <WorkerDirectory
        workers={workers}
        view={view}
        sub={sub}
        emptyBody={view === "subs" ? "Add a subcontractor's workers from their page, or invite them." : "Add the people who work on this project."}
        top={
          <div className="flex flex-wrap items-center gap-3 border-b border-line p-3">
            <Chips value={label(view)} options={VIEWS.map(label)} onChange={(l) => pick({ view: VIEWS.find((v) => label(v) === l) ?? "all", sub: "" })} label="Whose workers" />
            {view === "subs" && (
              <Select aria-label="Subcontractor" value={sub} onChange={(e) => pick({ view: "subs", sub: e.target.value })} className="min-w-[14rem] rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold hover:bg-tint">
                <option value="">All subcontractors</option>
                {subs.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} ({workers.filter((w) => w.company === x.id).length})
                  </option>
                ))}
              </Select>
            )}
            {view === "subs" && sub && (
              <Link href={`/dashboard/subcontractors/${sub}`} className="text-xs font-semibold underline">
                Open their profile
              </Link>
            )}
          </div>
        }
      />
    </>
  );
}
