"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Icon } from "@/components/Icons";
import { AttachmentStrip } from "@/components/app/Attachments";
import { useStore } from "@/components/app/DemoStore";
import { TicketForm } from "@/components/app/forms";
import { MyWork } from "@/components/app/MyWork";
import { WorkerLogin } from "@/components/app/WorkerLogin";
import { SignatureView } from "@/components/app/SignaturePad";
import { Avatar, btnDark, btnLight, Card, CardHead, Pill } from "@/components/app/ui";
import { daysUntil, expiryOf, initialsOf, meetingHref, type Ticket } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import type { VerificationMethod } from "@/lib/hrw";
import { checkText } from "@/lib/hrw-worker";
import { detailSummary } from "@/lib/induction";
import { ticketHealth } from "@/lib/personnel";
import { onboardingState } from "@/lib/worker-onboarding";
import { completedInductions, contentOfRecord, documentsSignedBy, isLicenceOrCard, meetingsFor, recentShifts, siteStandings, swmsFor } from "@/lib/worker-profile";

const METHOD_LABEL: Record<VerificationMethod, string> = {
  sighted_original: "Original card sighted",
  online_register: "Checked on the regulator's register",
  digital_licence: "Digital licence sighted",
};

const INDUCTION_LABEL = { inducted: "Inducted", none: "Not inducted", redo: "Redo the induction", expired: "Induction expired" } as const;

const muted = "px-5 py-4 text-sm text-ink-soft";

/** One person in full: their cards and tickets, the sites they can work on, what they have signed and when they were on site. */
export default function WorkerProfilePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const s = useStore();
  const [adding, setAdding] = useState(false);
  const w = s.workers.find((x) => x.id === id);
  const back = (
    <Link href="/dashboard/people" className="mb-3 inline-block text-xs font-semibold underline">
      Back to Personnel
    </Link>
  );
  if (!s.ready) return null;
  if (!w)
    return (
      <>
        {back}
        <Card>
          <p className="p-5 text-sm">That worker was not found.</p>
        </Card>
      </>
    );

  const today = todayISO();
  const warn = s.settings.warnDays;
  const projectName = (pid: string) => s.projects.find((p) => p.id === pid)?.name ?? "Project";
  const sub = w.company === "own" ? undefined : s.subs.find((x) => x.id === w.company);
  const employer = w.company === "own" ? s.settings.company.name : (sub?.name ?? "Unknown");
  const health = ticketHealth(w, warn);
  const waitingOnboarding = onboardingState(w) === "waiting";

  const standings = siteStandings(w, {
    projects: s.projects,
    subs: s.subs,
    inductions: s.inductions,
    siteInductions: s.siteInductions,
    siteOnboardings: s.siteOnboardings,
    siteRequests: s.siteRequests,
    requirements: s.settings.requirements,
    today,
  });
  const inductions = completedInductions(w.id, s.inductions, s.siteInductions, today);
  // inducted before signed records were kept
  const unrecorded = w.inducted.filter((pid) => !s.inductions.some((r) => r.workerId === w.id && r.projectId === pid));
  const swms = swmsFor(w.id, s.swms);
  const meetings = meetingsFor(w.id, s.talks);
  const shifts = recentShifts(w.id, s.gateLog);
  const docs = documentsSignedBy(w.id, s.docs);
  const plant = s.plant.filter((p) => (p.operators ?? []).includes(w.id));
  const incidents = s.incidents.filter((i) => i.injured?.workerId === w.id);
  const groups = [
    { title: "Licences and cards", list: w.tickets.filter(isLicenceOrCard), empty: "No licences or cards on file." },
    { title: "Tickets and competencies", list: w.tickets.filter((t) => !isLicenceOrCard(t)), empty: "No other tickets on file." },
  ];

  const ticketCard = (t: Ticket) => {
    const e = expiryOf(t.expires, warn);
    return (
      <li key={t.id} className="flex items-start gap-3 rounded-xl border border-line bg-bg px-3 py-2.5">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{t.kind}</span>
          <span className="block text-xs text-ink-soft">
            {[t.state, t.classes?.length ? `Class ${t.classes.join(", ")}` : "", t.number ? `No. ${t.number}` : "", t.expires ? `Expires ${fmtDate(t.expires)}` : "No expiry"].filter(Boolean).join(" · ")}
          </span>
          {checkText(t) && <span className="block text-xs text-ink-soft">{checkText(t)}</span>}
          {t.verification && (
            <span className="block text-xs text-ink-soft">
              {METHOD_LABEL[t.verification.method]}
              {t.verification.notes ? `: ${t.verification.notes}` : ""}
            </span>
          )}
          {t.supervisor && (
            <span className="block text-xs text-ink-soft">
              Supervised by {t.supervisor.name}, licence {t.supervisor.licenceNumber}
            </span>
          )}
          {t.assessmentDate && <span className="block text-xs text-ink-soft">Assessed {fmtDate(t.assessmentDate)}</span>}
          {t.files?.length ? (
            <span className="mt-2 block">
              <AttachmentStrip files={t.files} />
            </span>
          ) : null}
        </span>
        <Pill tone={e === "expired" ? "solid" : e === "soon" ? "owed" : "ok"}>{e === "expired" ? "Expired" : e === "soon" ? `${daysUntil(t.expires as string)}d` : "Valid"}</Pill>
        <button type="button" aria-label={`Remove ${t.kind}`} onClick={() => window.confirm(`Remove ${t.kind} from ${w.name}'s record?`) && s.removeTicket(w.id, t.id)} className="text-ink-soft hover:text-ink">
          <Icon name="close" className="h-4 w-4" />
        </button>
      </li>
    );
  };

  const row = (key: string, href: string | undefined, title: string, detail: string, right?: ReactNode) => {
    const inner = (
      <>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{title}</span>
          <span className="block text-xs text-ink-soft">{detail}</span>
        </span>
        {right}
      </>
    );
    return (
      <li key={key} className="border-b border-line last:border-0">
        {href ? (
          <Link href={href} className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-tint/60">
            {inner}
          </Link>
        ) : (
          <div className="flex flex-wrap items-center gap-3 px-5 py-3">{inner}</div>
        )}
      </li>
    );
  };

  return (
    <>
      {back}
      <div className="max-w-3xl space-y-6">
        <Card>
          <div className="flex flex-wrap items-start gap-4 px-5 py-4">
            <Avatar initials={initialsOf(w.name)} />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-xl font-extrabold tracking-tight">{w.name}</h1>
              <p className="text-sm text-ink-soft">
                {w.role || "No role yet"} ·{" "}
                {sub ? (
                  <Link href={`/dashboard/subcontractors/${sub.id}`} className="font-semibold underline">
                    {employer}
                  </Link>
                ) : (
                  employer
                )}
              </p>
              <p className="text-sm text-ink-soft">
                {w.phone ? (
                  <a href={`tel:${w.phone.replace(/\s/g, "")}`} className="underline">
                    {w.phone}
                  </a>
                ) : (
                  "No mobile"
                )}
                {" · "}
                {w.email ? (
                  <a href={`mailto:${w.email}`} className="underline">
                    {w.email}
                  </a>
                ) : (
                  "No email"
                )}
              </p>
            </div>
            <span className="flex flex-wrap justify-end gap-1.5">
              {standings.some((x) => x.onSite) && <Pill tone="neutral">On site</Pill>}
              {waitingOnboarding && <Pill tone="owed">Onboarding needed</Pill>}
              <Pill tone={health === "ok" ? "ok" : "owed"}>{health === "expired" ? "Ticket expired" : health === "soon" ? "Expiring" : "Valid"}</Pill>
            </span>
          </div>
          {waitingOnboarding && (
            <p className="flex flex-wrap items-center gap-3 border-t border-line bg-accent/15 px-5 py-3 text-sm font-medium">
              <span className="min-w-0 flex-1">Added by {w.onboarding?.addedBy}. Their white card and licences are not on file yet, so they cannot be approved or sign on.</span>
              <Link href={`/dashboard/people/${w.id}/onboarding`} className={`${btnLight} !px-3 !py-1.5 text-xs`}>
                Open onboarding
              </Link>
            </p>
          )}
        </Card>

        <WorkerLogin workerId={w.id} email={w.email} />

        <Card>
          <CardHead
            title="Tickets and licences"
            right={
              <button type="button" onClick={() => setAdding(true)} className={`${btnLight} !px-3 !py-1.5 text-xs`}>
                <Icon name="plus" className="h-3.5 w-3.5" /> Add ticket
              </button>
            }
          />
          {groups.map((g) => (
            <div key={g.title} className="border-b border-line px-5 py-4 last:border-0">
              <h3 className="mb-2 font-mono text-[11px] uppercase tracking-widest text-ink-soft">{g.title}</h3>
              {g.list.length ? <ul className="grid gap-2">{g.list.map(ticketCard)}</ul> : <p className="text-sm text-ink-soft">{g.empty}</p>}
            </div>
          ))}
        </Card>

        <Card>
          <CardHead title="Sites" sub="Whether they can sign on to each one, and what stops them." />
          {standings.length === 0 ? (
            <p className={muted}>Not allocated to a site yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {standings.map((x) => (
                <li key={x.projectId} className="px-5 py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link href={`/dashboard/projects/${x.projectId}`} className="min-w-[10rem] flex-1 text-sm font-semibold underline">
                      {projectName(x.projectId)}
                    </Link>
                    {x.onSite && <Pill tone="neutral">On site</Pill>}
                    {x.requested && <Pill tone="owed">Access requested</Pill>}
                    {!x.allocated && !x.requested && <Pill tone="neutral">Not allocated</Pill>}
                    <Pill tone={x.induction === "inducted" ? "ok" : "owed"}>{INDUCTION_LABEL[x.induction]}</Pill>
                    {x.allocated && x.induction !== "inducted" && (
                      <Link href={`/dashboard/inductions/${x.projectId}/run/${w.id}`} className={`${btnDark} !px-3 !py-1.5 text-xs`}>
                        Induct
                      </Link>
                    )}
                  </div>
                  {x.blockers.length > 0 && <p className="mt-1 text-xs font-medium">Cannot sign on: {x.blockers.join(". ")}.</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHead title="Site inductions completed" />
          {inductions.length === 0 && unrecorded.length === 0 ? (
            <p className={muted}>No inductions completed yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {inductions.map(({ record: r, validUntil, status }) => {
                const content = contentOfRecord(r, s.siteInductions);
                const details = content ? detailSummary(content, r.detailAnswers) : "";
                return (
                  <li key={r.id} className="px-5 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{projectName(r.projectId)}</span>
                      <Pill tone={status === "Current" ? "ok" : status === "Earlier record" ? "neutral" : "owed"}>{status}</Pill>
                    </div>
                    <p className="mt-1 text-xs text-ink-soft">
                      {[
                        fmtDate(r.date),
                        r.version ? `Version ${r.version}` : "",
                        r.mode === "self" ? "On their own phone" : `With ${r.by}`,
                        r.score !== undefined ? `Score ${r.score}%` : "",
                        `${r.topics} topic${r.topics === 1 ? "" : "s"}`,
                        validUntil ? `Valid until ${fmtDate(validUntil)}` : "No expiry",
                        r.signedAs ? `Signed as ${r.signedAs}` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {details && <p className="mt-1 text-xs text-ink-soft">{details}</p>}
                  </li>
                );
              })}
              {unrecorded.map((pid) => (
                <li key={pid} className="px-5 py-3">
                  <span className="block text-sm font-semibold">{projectName(pid)}</span>
                  <span className="block text-xs text-ink-soft">Marked as inducted from before signed records were kept.</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHead title="SWMS" sub="What they have signed, and what is waiting for them." />
          {swms.signed.length === 0 && swms.waiting.length === 0 ? (
            <p className={muted}>No SWMS signed yet.</p>
          ) : (
            <ul>
              {swms.waiting.map((x) => row(x.id, `/dashboard/swms/${x.id}`, x.title, `${projectName(x.projectId)} · version ${x.version}`, <Pill tone="owed">Waiting to sign</Pill>))}
              {swms.signed.map(({ swms: x, signature }) =>
                row(
                  x.id,
                  `/dashboard/swms/${x.id}`,
                  x.title,
                  [projectName(x.projectId), `version ${x.version}`, signature ? `signed ${fmtDate(signature.at.slice(0, 10))} ${signature.at.slice(11)}` : "signed"].join(" · "),
                  signature?.path ? <SignatureView path={signature.path} className="h-8 w-auto text-ink" /> : <Pill tone="ok">Signed</Pill>,
                ),
              )}
            </ul>
          )}
        </Card>

        <Card>
          <CardHead title="Toolbox talks and meetings" />
          {meetings.length === 0 ? (
            <p className={muted}>None attended yet.</p>
          ) : (
            <ul>
              {meetings.map(({ talk: t, signature }) =>
                row(t.id, meetingHref(t), t.topic, `${t.kind ?? "Toolbox talk"} · ${projectName(t.projectId)} · ${fmtDate(t.date)}`, signature ? <SignatureView path={signature.path} className="h-8 w-auto text-ink" /> : <Pill tone="neutral">Attended</Pill>),
              )}
            </ul>
          )}
        </Card>

        {docs.length > 0 && (
          <Card>
            <CardHead title="Policies and documents signed" />
            <ul>{docs.map((d) => row(d.id, "/dashboard/documents", d.title, `${d.category} · version ${d.version}`, <Pill tone="ok">Signed</Pill>))}</ul>
          </Card>
        )}

        {plant.length > 0 && (
          <Card>
            <CardHead title="Plant they can operate" />
            <ul>{plant.map((p) => row(p.id, `/dashboard/plant/${p.id}`, p.name, `${p.kind} · ${projectName(p.projectId)}`))}</ul>
          </Card>
        )}

        <Card>
          <CardHead title="Recent time on site" sub="Their last ten sign-ons." />
          {shifts.length === 0 ? (
            <p className={muted}>No sign-ons recorded.</p>
          ) : (
            <ul>
              {shifts.map((x) =>
                row(
                  `${x.projectId}-${x.start}`,
                  undefined,
                  fmtDate(x.start.slice(0, 10)),
                  `${projectName(x.projectId)} · on ${x.start.slice(11)}${x.end ? `, off ${x.end.slice(11)}` : ""}`,
                  <span className="text-xs font-semibold tabular-nums text-ink-soft">{x.end ? `${x.hours} h` : "No sign off"}</span>,
                ),
              )}
            </ul>
          )}
        </Card>

        {incidents.length > 0 && (
          <Card>
            <CardHead title="Incidents where they were hurt" />
            <ul>{incidents.map((i) => row(i.id, `/dashboard/incidents/${i.id}`, i.title, `${projectName(i.projectId)} · ${fmtDate(i.date)}`, <Pill tone="neutral">{i.status}</Pill>))}</ul>
          </Card>
        )}

        <MyWork names={[w.name]} title="Assigned to them" emptyTitle="Nothing is assigned to them." />

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              if (!window.confirm(`Remove ${w.name} from the workforce?`)) return;
              router.push("/dashboard/people");
              s.removeWorker(w.id);
            }}
            className="text-xs font-semibold text-ink-soft underline hover:text-ink"
          >
            Remove worker
          </button>
        </div>
      </div>
      {adding && <TicketForm name={w.name} onClose={() => setAdding(false)} onSave={(t) => s.addTicket(w.id, t)} />}
    </>
  );
}
