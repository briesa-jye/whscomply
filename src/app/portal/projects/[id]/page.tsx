"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AttachmentStrip } from "@/components/app/Attachments";
import { Invites } from "@/components/portal/Invites";
import { usePortal } from "@/components/portal/usePortal";
import { btnLight, Card, CardHead, EmptyState, PageHeading, Pill, RiskPill, TabBar } from "@/components/app/ui";
import { onRegister, rating } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { staffOn } from "@/lib/invites";

const TABS = ["Overview", "Documents", "Site", "Updates", "My jobs"] as const;
type Tab = (typeof TABS)[number];

/** A titled list, or a line saying there is nothing in it yet. */
function List({ title, sub, empty, items }: { title: string; sub?: string; empty: string; items: { key: string; node: ReactNode }[] }) {
  return (
    <Card className="mb-6">
      <CardHead title={title} sub={sub} />
      {items.length ? (
        <ul className="divide-y divide-line">
          {items.map((i) => (
            <li key={i.key} className="px-5 py-3 text-sm">
              {i.node}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-4 text-sm text-ink-soft">{empty}</p>
      )}
    </Card>
  );
}

function Row({ title, detail, right, children }: { title: string; detail?: string; right?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block font-semibold">{title}</span>
          {detail && <span className="block text-xs text-ink-soft">{detail}</span>}
        </span>
        {right}
      </div>
      {children}
    </>
  );
}

/** Everything on one project that a subcontractor working there needs: nothing from the builder's other jobs. */
export default function PortalProject() {
  const { id } = useParams<{ id: string }>();
  const p = usePortal();
  const [tab, setTab] = useState<Tab>("Overview");

  if (!p.ready) return <p className="py-10 text-center text-sm text-ink-soft">Loading project</p>;
  const pr = p.myProjects.find((x) => x.id === id);
  if (!pr)
    return (
      <>
        <Invites />
        <Card>
          <EmptyState title="You are not on this project" body="Accept the invitation above, or ask the builder to invite you." />
          <p className="px-5 pb-5 text-center text-sm">
            <Link href="/portal/projects" className="font-semibold underline">
              My projects
            </Link>
          </p>
        </Card>
      </>
    );

  const here = <T extends { projectId: string }>(list: T[]) => list.filter((x) => x.projectId === pr.id);
  const staff = staffOn(p.members, pr.id);
  const names = new Set([p.sub?.name, p.sub?.contact, ...p.crew.map((w) => w.name)]);
  const crew = p.crew.filter((w) => w.projects.includes(pr.id));
  const ob = p.siteOnboardings.find((o) => o.subId === p.subId && o.projectId === pr.id);

  return (
    <>
      <Link href="/portal/projects" className="mb-3 inline-block text-xs font-semibold underline">
        My projects
      </Link>
      <PageHeading title={pr.name} sub={[pr.address, pr.client, pr.stage].filter(Boolean).join(" · ")} />
      <TabBar value={tab} options={[...TABS]} onChange={setTab} label="Project" />

      {tab === "Overview" && (
        <div className="grid gap-x-6 lg:grid-cols-2 lg:items-start">
          <Card className="mb-6">
            <CardHead title="In an emergency" />
            <dl className="space-y-3 p-5 text-sm">
              {(
                [
                  ["Emergency contact", pr.emergencyContact],
                  ["First aid and wardens", pr.wardens],
                  ["Assembly point", pr.assembly],
                  ["Nearest hospital", pr.hospital],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-ink-soft">{k}</dt>
                  <dd className="font-semibold">{v || "Not recorded"}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <List
            title="Who to contact"
            empty="No contacts recorded."
            items={[
              { key: "manager", node: <Row title={pr.manager} detail="Site manager" /> },
              ...staff.filter((m) => m.name !== pr.manager).map((m) => ({ key: m.id, node: <Row title={m.name} detail={`${m.role} · ${m.email}`} /> })),
            ]}
          />
          <List
            title="Your crew"
            empty="None of your crew are on this project yet. Add them from My crew."
            items={crew.map((w) => ({
              key: w.id,
              node: <Row title={w.name} detail={w.role} right={<Pill tone={w.inducted.includes(pr.id) ? "ok" : "owed"}>{w.inducted.includes(pr.id) ? "Inducted" : "Not inducted"}</Pill>} />,
            }))}
          />
          {ob && (
            <Card className="mb-6">
              <CardHead title="Site onboarding" sub="Your SWMS and safety data sheets for this job" />
              <div className="flex items-center justify-between gap-3 p-5">
                <Pill tone={ob.status === "Approved" ? "ok" : "owed"}>{ob.status === "Draft" ? "To complete" : ob.status}</Pill>
                <Link href={`/portal/onboarding/${pr.id}`} className={btnLight}>
                  Open
                </Link>
              </div>
            </Card>
          )}
        </div>
      )}

      {tab === "Documents" && (
        <>
          <List
            title="Drawings"
            sub="The current revision of each"
            empty="No drawings have been added to this project."
            items={here(p.drawings).map((d) => {
              const rev = d.revisions[0];
              return {
                key: d.id,
                node: (
                  <Row title={`${d.number} ${d.title}`} detail={[d.discipline, rev && `Rev ${rev.rev}, ${fmtDate(rev.date)}`].filter(Boolean).join(" · ")}>
                    {rev?.file && (
                      <div className="mt-2">
                        <AttachmentStrip files={[rev.file]} />
                      </div>
                    )}
                  </Row>
                ),
              };
            })}
          />
          <List
            title="Your SWMS"
            sub="Sign them under SWMS to sign"
            empty="No active SWMS for your crew on this project."
            items={p.mySwms
              .filter((x) => x.projectId === pr.id)
              .map((x) => ({ key: x.id, node: <Row title={x.title} detail={`Version ${x.version}`} right={<Link href="/portal/swms" className="text-xs font-semibold underline">Open</Link>} /> }))}
          />
          <List
            title="Chemicals on site"
            empty="No chemicals are on the register for this project."
            items={here(p.chemicals)
              .filter(onRegister)
              .map((c) => ({ key: c.id, node: <Row title={c.name} detail={[c.location, c.hazard].filter(Boolean).join(" · ")} right={<Pill tone={c.hasSds ? "ok" : "owed"}>{c.hasSds ? "SDS on file" : "No SDS"}</Pill>} /> }))}
          />
        </>
      )}

      {tab === "Site" && (
        <>
          <List
            title="Programme"
            empty="No programme has been added."
            items={here(p.tasks)
              .sort((a, b) => a.start.localeCompare(b.start))
              .map((t) => ({ key: t.id, node: <Row title={t.name} detail={`${t.trade} · ${fmtDate(t.start)} to ${fmtDate(t.end)}`} right={<span className="text-xs font-semibold tabular-nums">{t.progress}%</span>} /> }))}
          />
          <List
            title="Pre-starts, toolbox talks and meetings"
            empty="None recorded."
            items={here(p.talks)
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((t) => ({ key: t.id, node: <Row title={t.topic} detail={`${t.kind ?? "Toolbox talk"} · ${fmtDate(t.date)} · ${t.presenter}`} /> }))}
          />
          <List
            title="Permits to work"
            empty="No permits on this project."
            items={here(p.permits).map((x) => ({ key: x.id, node: <Row title={x.title} detail={`${x.kind} · ${x.location} · ${x.issuedTo}`} right={<Pill tone={x.status === "Approved" ? "ok" : "neutral"}>{x.status}</Pill>} /> }))}
          />
          <List
            title="Site risks"
            sub="Hazards on this project and how they are controlled"
            empty="No risks recorded."
            items={here(p.risks)
              .filter((r) => r.status !== "Closed")
              .map((r) => ({ key: r.id, node: <Row title={r.hazard} detail={r.controls} right={<RiskPill level={rating(r.resL, r.resC)} />} /> }))}
          />
        </>
      )}

      {tab === "Updates" && (
        <>
          <List
            title="Site notices"
            empty="No notices."
            items={p.notices
              .filter((n) => n.projectId === pr.id || n.projectId === "all")
              .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.date.localeCompare(a.date))
              .map((n) => ({
                key: n.id,
                node: (
                  <Row title={n.title} detail={`${n.author} · ${fmtDate(n.date)}`} right={n.priority !== "Info" && <Pill tone="owed">{n.priority}</Pill>}>
                    <p className="mt-1 whitespace-pre-line">{n.body}</p>
                    <div className="mt-2">
                      <AttachmentStrip files={n.files} />
                    </div>
                  </Row>
                ),
              }))}
          />
          <List
            title="Site photos"
            empty="No photos yet."
            items={here(p.sitePhotos ?? []).map((x) => ({
              key: x.id,
              node: (
                <Row title={x.caption || x.tag} detail={[x.location, x.by, fmtDate(x.at.slice(0, 10))].filter(Boolean).join(" · ")}>
                  <div className="mt-2">
                    <AttachmentStrip files={[x.file]} />
                  </div>
                </Row>
              ),
            }))}
          />
        </>
      )}

      {tab === "My jobs" && (
        <>
          <List
            title="Defects given to you"
            empty="No defects are assigned to you."
            items={here(p.defects)
              .filter((d) => names.has(d.assignee))
              .map((d) => ({ key: d.id, node: <Row title={d.title} detail={`${d.location} · due ${fmtDate(d.due)}`} right={<Pill tone={d.status === "Closed" ? "ok" : "owed"}>{d.status}</Pill>} /> }))}
          />
          <List
            title="Programme tasks for you"
            empty="No programme tasks are assigned to you."
            items={here(p.tasks)
              .filter((t) => !!t.assignee && names.has(t.assignee))
              .sort((x, y) => x.start.localeCompare(y.start))
              .map((t) => ({ key: t.id, node: <Row title={t.name} detail={`${fmtDate(t.start)} to ${fmtDate(t.end)}`} right={<span className="text-xs font-semibold tabular-nums">{t.progress}%</span>} /> }))}
          />
          <List
            title="Actions for you"
            sub="Mark them done under Actions"
            empty="No actions are assigned to you."
            items={here(p.myActions).map((a) => ({ key: a.id, node: <Row title={a.title} detail={`Due ${fmtDate(a.due)}`} right={<Pill tone={a.status === "Done" ? "ok" : "owed"}>{a.status}</Pill>} /> }))}
          />
        </>
      )}
    </>
  );
}
