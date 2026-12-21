"use client";

import { PlantRequiredDocs } from "@/components/app/PlantRequiredDocs";
import { Select } from "@/components/app/Select";
import Link from "next/link";
import { useState } from "react";
import { useStore } from "@/components/app/DemoStore";
import {
  btnDark,
  btnLight,
  Card,
  CardHead,
  EmptyState,
  Field,
  field,
  PageHeading,
  Pill,
} from "@/components/app/ui";
import { ExpiryPill } from "@/components/portal/ExpiryPill";
import { siteOnboardingOk } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import { ownerKind, requirementsFor } from "@/lib/requirements";
import {
  contractorPl,
  plantDestinations,
  plantLaterDocs,
  plantMoveApprovalBlockers,
  plantMoveBlockers,
} from "@/lib/plant-types";

/**
 * Move approved plant to another site without uploading anything again. The documents, photo,
 * service history and pre-starts stay with the plant. The site staff at the destination inspect it
 * on arrival and approve it, and the operators are chosen again from people inducted there.
 * Used by the builder from the plant profile and by a subcontractor from its portal.
 */
export function PlantMove({
  id,
  mode,
  backHref,
}: {
  id: string;
  mode: "builder" | "portal";
  backHref: string;
}) {
  const s = useStore();
  const [to, setTo] = useState("");
  const [arrives, setArrives] = useState(todayISO());
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [conditions, setConditions] = useState("");

  if (!s.ready)
    return <p className="py-10 text-center text-sm text-ink-soft">Loading plant</p>;

  const subId = s.settings.subId ?? "s-apex";
  const p = s.plant.find(
    (x) => x.id === id && (mode === "builder" || x.ownerId === subId),
  );
  if (!p)
    return (
      <Card>
        <EmptyState title="This plant was not found." />
        <p className="px-5 pb-5 text-center text-sm">
          <Link href={backHref} className="font-semibold underline">
            Back
          </Link>
        </p>
      </Card>
    );

  const siteName = (pid: string) =>
    s.projects.find((x) => x.id === pid)?.name ?? "Unknown site";
  const ownerSub = s.subs.find((x) => x.id === p.ownerId);
  const pl = contractorPl(ownerSub);
  const m = p.move;
  const open = m?.status === "Requested";
  // what the builder asks of plant at the site it is going to, on top of the standard documents
  const asked = (site: string) =>
    requirementsFor(s.settings.requirements, "plant", site, ownerKind(p.ownerId));
  const startBlockers = plantMoveBlockers(p, { pl, extra: to ? asked(to) : [] });

  // where it can go: open sites, and for contractor plant only sites the contractor is approved for
  const offSite = p.status === "Off site";
  const sites = plantDestinations(
    p,
    s.projects,
    (id) =>
      !ownerSub ||
      (ownerSub.projects.includes(id) &&
        siteOnboardingOk(s.siteOnboardings, ownerSub.id, id)),
  );

  const nowDocs = (p.onboarding?.docs ?? []).filter((d) => !d.later);
  const later = plantLaterDocs(p);

  const approvalBlockers = open
    ? plantMoveApprovalBlockers(p, { pl, extra: m ? asked(m.toProjectId) : [] })
    : [];
  const answered = m ? m.inspection.filter((c) => c.result !== null).length : 0;

  return (
    <>
      <Link
        href={backHref}
        className="mb-3 inline-block text-xs font-semibold underline"
      >
        Back to {p.name}
      </Link>
      <PageHeading
        title={`${offSite ? "Assign" : "Move"} ${p.name}${offSite ? " to a site" : ""}`}
        sub={`${p.kind} · ${p.serial} · ${offSite ? `off site, last at ${siteName(p.projectId)}` : `now at ${siteName(p.projectId)}`}`}
        actions={
          open ? (
            <Pill tone="neutral">
              {mode === "builder" ? "To review" : "Waiting for the site staff"}
            </Pill>
          ) : undefined
        }
      />

      <div className="space-y-6">
        {m && !open && (
          <Card>
            <div className="space-y-1 p-5 text-sm">
              {m.status === "Approved" && (
                <p>
                  <span className="font-semibold">Last move approved: </span>
                  {siteName(m.fromProjectId)} to {siteName(m.toProjectId)}, by{" "}
                  {m.decidedBy}
                  {m.decidedAt && `, ${fmtDate(m.decidedAt.slice(0, 10))}`}.
                  {m.conditions && ` Conditions: ${m.conditions}`}
                </p>
              )}
              {m.status === "Declined" && (
                <p>
                  <span className="font-semibold">
                    The move to {siteName(m.toProjectId)} was declined:{" "}
                  </span>
                  {m.note || "No reason was recorded."} You can ask again below.
                </p>
              )}
              {m.status === "Cancelled" && (
                <p className="text-ink-soft">
                  The move to {siteName(m.toProjectId)} was cancelled.
                </p>
              )}
            </div>
          </Card>
        )}

        {open && m && (
          <>
            <Card>
              <CardHead
                title="The move"
                sub={
                  mode === "builder"
                    ? "Site staff at the destination check the plant when it arrives, then approve it."
                    : "The site staff at the new site will inspect it when it arrives, then approve it."
                }
              />
              <dl className="grid gap-x-6 gap-y-3 p-5 sm:grid-cols-4">
                {[
                  ["From", siteName(m.fromProjectId)],
                  ["To", siteName(m.toProjectId)],
                  ["Arrives", fmtDate(m.onSiteFrom)],
                  [
                    "Asked by",
                    `${m.requestedBy}, ${fmtDate(m.requestedAt.slice(0, 10))}`,
                  ],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-ink-soft">{k}</dt>
                    <dd className="text-sm font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </Card>

            {mode === "builder" ? (
              <>
                <Card>
                  <CardHead
                    title="Arrival inspection"
                    sub={`Walk around the plant when it arrives at ${siteName(m.toProjectId)}.`}
                    right={
                      <Pill
                        tone={answered === m.inspection.length ? "ok" : "neutral"}
                      >
                        {answered} of {m.inspection.length} checked
                      </Pill>
                    }
                  />
                  <ul className="divide-y divide-line">
                    {m.inspection.map((c) => (
                      <li key={c.id} className="space-y-2 px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="min-w-0 flex-1 text-sm">{c.text}</span>
                          <span className="flex gap-1.5">
                            {(
                              [
                                ["pass", "Pass"],
                                ["fail", "Fail"],
                                ["na", "N/A"],
                              ] as const
                            ).map(([k, l]) => (
                              <button
                                key={k}
                                type="button"
                                aria-pressed={c.result === k}
                                onClick={() =>
                                  s.setMoveCheck(
                                    p.id,
                                    c.id,
                                    c.result === k ? null : k,
                                  )
                                }
                                className={`rounded-full px-3.5 py-1 text-xs font-semibold ${
                                  c.result === k
                                    ? k === "fail"
                                      ? "bg-accent text-ink"
                                      : "bg-ink text-bg"
                                    : "bg-tint text-ink-soft hover:text-ink"
                                }`}
                              >
                                {l}
                              </button>
                            ))}
                          </span>
                        </div>
                        {c.result === "fail" && (
                          <input
                            value={c.note}
                            onChange={(e) =>
                              s.setMoveCheck(p.id, c.id, c.result, e.target.value)
                            }
                            aria-label="What failed"
                            placeholder="What failed, and what needs fixing"
                            className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm"
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                  {m.inspectedBy && (
                    <p className="border-t border-line px-5 py-3 text-xs text-ink-soft">
                      Inspected by {m.inspectedBy}
                      {m.inspectedAt &&
                        `, ${fmtDate(m.inspectedAt.slice(0, 10))} ${m.inspectedAt.slice(11)}`}
                      .
                    </p>
                  )}
                </Card>

                <Card>
                  <CardHead
                    title="Decision"
                    sub={offSite ? "The plant stays off site until you approve it. It is checked on arrival because it may have been damaged elsewhere." : "The plant stays at its current site and in use there until you approve the move."}
                  />
                  <div className="space-y-3 p-5">
                    {approvalBlockers.length > 0 && (
                      <ul className="space-y-1 rounded-xl bg-accent/15 px-4 py-3 text-sm font-medium">
                        {approvalBlockers.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    )}
                    <label className="block text-sm font-medium">
                      Conditions of approval{" "}
                      <span className="font-normal text-ink-soft">(optional)</span>
                      <textarea
                        rows={2}
                        value={conditions}
                        onChange={(e) => setConditions(e.target.value)}
                        placeholder="For example: exclusion zone around the swing radius"
                        className={field}
                      />
                    </label>
                    {declining && (
                      <form
                        className="flex gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          s.decidePlantMove(p.id, "Declined", reason);
                          setDeclining(false);
                        }}
                      >
                        <input
                          required
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          aria-label="Reason for declining"
                          placeholder="Reason, so they know what to fix"
                          className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm"
                        />
                        <button type="submit" className={`${btnDark} !px-3 text-xs`}>
                          Confirm decline
                        </button>
                      </form>
                    )}
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => s.cancelPlantMove(p.id)}
                        className={btnLight}
                      >
                        Cancel the move
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeclining(!declining)}
                        className={btnLight}
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        disabled={approvalBlockers.length > 0}
                        onClick={() =>
                          s.decidePlantMove(p.id, "Approved", conditions)
                        }
                        className={`${btnDark} disabled:cursor-not-allowed disabled:opacity-40`}
                      >
                        Approve for {siteName(m.toProjectId)}
                      </button>
                    </div>
                  </div>
                </Card>
              </>
            ) : (
              <Card>
                <div className="space-y-3 p-5 text-sm">
                  <p>
                    {siteName(m.toProjectId)} is checking the plant&apos;s
                    documents and will inspect it when it arrives on{" "}
                    {fmtDate(m.onSiteFrom)}.{" "}
                    {offSite
                      ? "It stays off site until the move is approved."
                      : `It carries on working at ${siteName(m.fromProjectId)} until the move is approved.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => s.cancelPlantMove(p.id)}
                    className={btnLight}
                  >
                    Cancel this move
                  </button>
                </div>
              </Card>
            )}
          </>
        )}

        {!open && (
          <Card>
            <CardHead
              title="Where is it going?"
              sub={
                ownerSub
                  ? `Only sites ${ownerSub.name} is allocated to and approved for are listed.`
                  : "Any open site."
              }
            />
            <form
              className="space-y-4 p-5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!to || !arrives || startBlockers.length) return;
                s.requestPlantMove(p.id, { toProjectId: to, onSiteFrom: arrives });
                setTo("");
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="New site">
                  <Select
                    required
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    className={field}
                  >
                    <option value="" disabled>
                      {sites.length ? "Choose a site" : "No other sites available"}
                    </option>
                    {sites.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Arrives on">
                  <input
                    type="date"
                    required
                    min={todayISO()}
                    value={arrives}
                    onChange={(e) => setArrives(e.target.value)}
                    className={field}
                  />
                </Field>
              </div>
              {to && (
                <PlantRequiredDocs
                  plantId={p.id}
                  onlyFor={[to]}
                  title={`Asked for at ${siteName(to)}`}
                  sub={
                    mode === "builder"
                      ? "Add what is missing here. The site staff check it before the move is approved."
                      : "The builder asks for these at this site. Add what is missing, then ask again."
                  }
                  hideWhenMet
                />
              )}
              {startBlockers.length > 0 && (
                <ul className="space-y-1 rounded-xl bg-accent/15 px-4 py-3 text-sm font-medium">
                  {startBlockers.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Link href={backHref} className={btnLight}>
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={!to || !arrives || startBlockers.length > 0}
                  className={`${btnDark} disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  {offSite ? "Ask to assign it" : "Ask to move it"}
                </button>
              </div>
            </form>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHead
              title="Goes with the plant"
              sub="Nothing is uploaded again."
            />
            <ul className="divide-y divide-line">
              {nowDocs.map((d) => (
                <li
                  key={d.id}
                  className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm"
                >
                  <span className="min-w-0 flex-1 font-semibold">{d.kind}</span>
                  {d.expires ? (
                    <ExpiryPill expires={d.expires} warn={s.settings.warnDays} />
                  ) : (
                    <Pill tone="neutral">No expiry</Pill>
                  )}
                </li>
              ))}
              {nowDocs.length === 0 && (
                <li className="px-5 py-3 text-sm text-ink-soft">
                  No documents on file.
                </li>
              )}
              <li className="px-5 py-3 text-sm text-ink-soft">
                Photo, service and maintenance history and past pre-starts.
                {ownerSub && " The contractor's insurance is held with its own documents."}
              </li>
            </ul>
          </Card>
          <Card>
            <CardHead
              title="Done again at the new site"
              sub="These belong to the site, not the plant."
            />
            <ul className="list-disc space-y-2 p-5 pl-9 text-sm">
              <li>An arrival inspection by the site staff.</li>
              <li>
                Operators, chosen again from people inducted to the new site.
                Anyone not inducted there is taken off.
              </li>
              {later.length > 0 && (
                <li>
                  {later.map((d) => d.kind).join(", ")}, for the new install. The
                  plant cannot be pre-started until it is in and verified.
                </li>
              )}
            </ul>
          </Card>
        </div>

        {(p.moves?.length ?? 0) > 0 && (
          <Card>
            <CardHead title="Where it has been" />
            <ul className="divide-y divide-line">
              {[...(p.moves ?? [])].reverse().map((x) => (
                <li key={x.at} className="px-5 py-3 text-sm">
                  {siteName(x.fromProjectId)} to {siteName(x.toProjectId)}
                  <span className="text-ink-soft">
                    {" "}
                    · approved by {x.approvedBy}, {fmtDate(x.at.slice(0, 10))}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
