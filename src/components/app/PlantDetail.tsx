"use client";

import { Select } from "@/components/app/Select";
import Link from "next/link";
import { useState } from "react";
import { AttachField, AttachmentStrip, Thumb } from "@/components/app/Attachments";
import { useStore } from "@/components/app/DemoStore";
import { PlantRequiredDocs } from "@/components/app/PlantRequiredDocs";
import { PlantDocRenew } from "@/components/app/PlantDocRenew";
import {
  btnDark,
  btnLight,
  Card,
  CardHead,
  EmptyState,
  field,
  PageHeading,
  Pill,
} from "@/components/app/ui";
import { ExpiryPill } from "@/components/portal/ExpiryPill";
import { plantApproval } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import {
  operatorCheck,
  plantCommissioned,
  plantLaterDocs,
  plantTypeOf,
  readingLeft,
  readingTone,
} from "@/lib/plant-types";

/** The registration plate, corrected in place. Shown only for road registered plant. */
function RegoPlate({ id, plate }: { id: string; plate: string }) {
  const s = useStore();
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(plate);
  if (!editing)
    return (
      <span className="flex items-center gap-2 rounded-full bg-tint px-3 py-1 text-xs font-semibold">
        {plate ? `Rego ${plate}` : "No registration plate recorded"}
        <button
          type="button"
          onClick={() => {
            setV(plate);
            setEditing(true);
          }}
          className="underline"
        >
          {plate ? "Edit" : "Add"}
        </button>
      </span>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!v.trim()) return;
        s.setPlantRego(id, v);
        setEditing(false);
      }}
      className="flex items-center gap-2"
    >
      <input
        autoFocus
        value={v}
        onChange={(e) => setV(e.target.value.toUpperCase())}
        aria-label="Registration plate"
        placeholder="Registration plate"
        className={`${field} !mt-0 !w-40 !py-1.5 text-xs uppercase`}
      />
      <button
        type="submit"
        disabled={!v.trim()}
        className={`${btnLight} !px-3 !py-1.5 text-xs disabled:opacity-40`}
      >
        Save
      </button>
      <button
        type="button"
        onClick={() => setEditing(false)}
        className="text-xs font-semibold underline"
      >
        Cancel
      </button>
    </form>
  );
}

/**
 * One piece of plant: who may operate it, its daily pre-starts, service and maintenance,
 * and the documents it was approved with (kept here once, not uploaded again).
 */
export function PlantDetail({ id }: { id: string }) {
  const s = useStore();
  const [pick, setPick] = useState("");

  if (!s.ready)
    return <p className="py-10 text-center text-sm text-ink-soft">Loading plant</p>;
  const p = s.plant.find((x) => x.id === id);
  if (!p)
    return (
      <Card>
        <EmptyState title="This plant was not found." />
        <p className="px-5 pb-5 text-center text-sm">
          <Link href="/dashboard/plant" className="font-semibold underline">
            Back to the plant register
          </Link>
        </p>
      </Card>
    );

  const type = plantTypeOf(p);
  const typed = !!p.typeKey;
  const project = s.projects.find((x) => x.id === p.projectId);
  const contractor = !!p.ownerId && p.ownerId !== "own";
  const ownerName = contractor
    ? (s.subs.find((x) => x.id === p.ownerId)?.name ?? p.owner)
    : "Company plant";
  const approved = plantApproval(p) === "Approved";
  const nameOf = (wid: string) =>
    s.workers.find((w) => w.id === wid)?.name ?? "Unknown";
  const operators = (p.operators ?? [])
    .map((wid) => s.workers.find((w) => w.id === wid))
    .filter((w): w is NonNullable<typeof w> => !!w);
  const candidates = s.workers.filter(
    (w) =>
      w.inducted.includes(p.projectId) && !(p.operators ?? []).includes(w.id),
  );
  const todayDone = p.lastPrestart === todayISO();
  const incidents = s.incidents.filter((i) => i.plantId === p.id);
  const openIncidents = incidents.filter((i) => i.status !== "Closed");
  const svc = readingLeft(p, "service");
  const mnt = readingLeft(p, "maintenance");
  const later = plantLaterDocs(p);
  const roadRego =
    !!p.regoPlate || !!p.onboarding?.docs.some((d) => d.key === "roadReg");
  const commissioned = plantCommissioned(p);
  const canPrestart =
    approved &&
    commissioned &&
    p.status === "In service" &&
    (!typed || operators.length > 0);

  return (
    <>
      <Link
        href="/dashboard/plant"
        className="mb-3 inline-block text-xs font-semibold underline"
      >
        Back to the plant register
      </Link>
      <PageHeading
        title={p.name}
        sub={`${typed ? type.label : p.kind} · ${p.serial}${p.regoPlate ? ` · Rego ${p.regoPlate}` : ""}${p.meter ? ` · ${p.meter.reading} ${p.meter.kind}` : ""}`}
        actions={
          <Pill tone={p.status === "Out of service" ? "solid" : p.status === "Off site" ? "neutral" : "ok"}>
            {p.status}
          </Pill>
        }
      />

      <div className="space-y-6">
        {!p.onboarding && (
          <Card>
            <div className="flex flex-wrap items-center gap-4 p-5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">Details incomplete</p>
                <p className="text-sm text-ink-soft">
                  This plant was added before onboarding existed, so it has no
                  type, photo, meter or documents on file. It stays on site and
                  in use. Complete its details to assign operators and to be
                  able to move it to another site.
                </p>
              </div>
              <Link href={`/dashboard/plant/${p.id}/complete`} className={btnDark}>
                Complete the details
              </Link>
            </div>
          </Card>
        )}
        <Card>
          <div className="flex flex-wrap items-center gap-5 p-5">
            {p.photo?.[0] ? (
              <Thumb a={p.photo[0]} className="h-24 w-24" />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-lg border border-dashed border-line text-xs text-ink-soft">
                No photo
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-bg">
                {project?.name ?? "No site"}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${contractor ? "border border-accent bg-accent/15" : "bg-tint text-ink-soft"}`}
              >
                {contractor ? `Contractor: ${ownerName}` : "Company plant"}
              </span>
              {roadRego && <RegoPlate id={p.id} plate={p.regoPlate ?? ""} />}
            </div>
            {approved && (
              <div className="ml-auto flex items-center gap-3">
                {p.move?.status === "Requested" && (
                  <Pill tone="neutral">
                    Move to{" "}
                    {s.projects.find((x) => x.id === p.move?.toProjectId)?.name ??
                      "another site"}{" "}
                    waiting
                  </Pill>
                )}
                <Link
                  href={`/dashboard/plant/${p.id}/move`}
                  className={`${btnLight} !px-3 !py-1.5 text-xs`}
                >
                  {p.move?.status === "Requested"
                    ? "Review the move"
                    : p.status === "Off site"
                      ? "Assign to a site"
                      : "Move to another site"}
                </Link>
              </div>
            )}
          </div>
        </Card>

        {later.length > 0 && (
          <Card>
            <CardHead
              title="Commissioning paperwork"
              sub="Uploaded after the plant is approved and installed. It cannot be used until this is in and verified."
              right={
                <Pill tone={commissioned ? "ok" : "owed"}>
                  {commissioned ? "Verified" : "Outstanding"}
                </Pill>
              }
            />
            <ul className="divide-y divide-line">
              {later.map((d) => (
                <li key={d.id} className="space-y-3 px-5 py-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="min-w-0 flex-1 text-sm font-semibold">
                      {d.kind}
                    </span>
                    <label className="flex items-center gap-1.5 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={d.verified}
                        disabled={!d.files?.length}
                        onChange={(e) =>
                          s.verifyPlantDoc(p.id, d.id, e.target.checked)
                        }
                        className="accent-[var(--ink)]"
                      />
                      Verified
                    </label>
                  </div>
                  <AttachField
                    files={d.files ?? []}
                    label="Attach commissioning paperwork"
                    onChange={(files) => s.setPlantDocFiles(p.id, d.id, files)}
                  />
                </li>
              ))}
            </ul>
          </Card>
        )}

        {incidents.length > 0 && (
          <Card>
            <CardHead
              title="Incidents"
              sub="Plant or equipment incidents recorded against this plant."
              right={
                <Pill tone={openIncidents.length ? "solid" : "ok"}>
                  {openIncidents.length
                    ? `${openIncidents.length} open`
                    : "None open"}
                </Pill>
              }
            />
            <ul className="divide-y divide-line">
              {incidents.map((i) => (
                <li
                  key={i.id}
                  className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm"
                >
                  <span className="min-w-0 flex-1">
                    <Link
                      href={`/dashboard/incidents/${i.id}`}
                      className="font-semibold hover:underline"
                    >
                      {i.title}
                    </Link>
                    <span className="block text-xs text-ink-soft">
                      {fmtDate(i.date)} · {i.location}
                    </span>
                  </span>
                  <Pill tone={i.status === "Closed" ? "ok" : "owed"}>
                    {i.status}
                  </Pill>
                </li>
              ))}
            </ul>
            {openIncidents.length > 0 && p.status === "In service" && (
              <p className="border-t border-line bg-bg px-5 py-3 text-xs text-ink-soft">
                It is still in service with an incident open. Check whether it
                should be stood down until the cause is found.
              </p>
            )}
          </Card>
        )}

        <Card>
          <CardHead
            title="Operators"
            sub={
              typed
                ? `Chosen from people inducted to ${project?.name ?? "the site"}. Each needs: ${type.licence.toLowerCase()}.`
                : "An older record: licences are not checked for this plant."
            }
            right={
              <Pill tone={operators.length || !typed ? "ok" : "owed"}>
                {operators.length} assigned
              </Pill>
            }
          />
          {operators.length === 0 ? (
            <p className="p-5 text-sm text-ink-soft">
              {typed
                ? "No operators yet. Add the people who will run this plant before its first pre-start."
                : "No operators assigned. Anyone inducted to the site can be recorded at a pre-start."}
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {operators.map((w) => {
                const c = operatorCheck(w, p);
                return (
                  <li
                    key={w.id}
                    className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{w.name}</span>
                      <span className="block text-xs text-ink-soft">
                        {w.role} ·{" "}
                        {w.company === "own"
                          ? "Direct employee"
                          : (s.subs.find((x) => x.id === w.company)?.name ??
                            "Contractor")}
                      </span>
                    </span>
                    <Pill tone={c.ok ? "ok" : "owed"}>
                      {c.ok ? "Licence current" : c.reason}
                    </Pill>
                    <button
                      type="button"
                      onClick={() => s.setPlantOperator(p.id, w.id, false)}
                      className="text-xs font-semibold text-ink-soft underline hover:text-ink"
                    >
                      Remove
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-2 border-t border-line bg-bg px-5 py-4">
            <Select
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              aria-label="Add an operator"
              className={`${field} !mt-0 max-w-xs`}
            >
              <option value="">Add someone inducted to this site</option>
              {candidates.map((w) => {
                const c = operatorCheck(w, p);
                return (
                  <option key={w.id} value={w.id} disabled={!c.ok}>
                    {w.name}
                    {c.ok ? "" : ` (${c.reason.toLowerCase()})`}
                  </option>
                );
              })}
            </Select>
            <button
              type="button"
              disabled={!pick}
              onClick={() => {
                s.setPlantOperator(p.id, pick, true);
                setPick("");
              }}
              className={`${btnLight} disabled:opacity-40`}
            >
              Add operator
            </button>
          </div>
        </Card>

        <Card>
          <CardHead
            title="Daily pre-start"
            sub="Each pre-start records who operated the plant and the meter reading."
            right={
              canPrestart && !todayDone ? (
                <Link
                  href={`/dashboard/plant/${p.id}/prestart`}
                  className={`${btnDark} !px-3 !py-1.5 text-xs`}
                >
                  Log today&apos;s pre-start
                </Link>
              ) : (
                <Pill tone={todayDone ? "ok" : "owed"}>
                  {todayDone
                    ? "Done today"
                    : !approved
                      ? "Not approved"
                      : !commissioned
                        ? "Commissioning paperwork outstanding"
                      : p.status !== "In service"
                        ? p.status
                        : "Assign an operator first"}
                </Pill>
              )
            }
          />
          {!!p.careFiles?.length && (
            <div className="space-y-2 border-b border-line p-5">
              {p.careFiles.slice(0, 5).map((c, i) => (
                <div key={`${c.at}-${i}`} className="flex flex-wrap items-center gap-3 text-xs text-ink-soft">
                  <span>
                    {c.kind === "service" ? "Service" : "Maintenance"} photos, {fmtDate(c.at)}
                  </span>
                  <AttachmentStrip files={c.files} />
                </div>
              ))}
            </div>
          )}
          {(p.prestarts ?? []).length === 0 ? (
            <p className="p-5 text-sm text-ink-soft">No pre-starts recorded yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {(p.prestarts ?? []).slice(0, 10).map((x) => (
                <li
                  key={x.at}
                  className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm"
                >
                  <span className="w-36 shrink-0 font-mono text-xs text-ink-soft">
                    {fmtDate(x.at.slice(0, 10))} {x.at.slice(11)}
                  </span>
                  <div className="min-w-0 flex-1">
                    {nameOf(x.operatorId)}
                    {x.reading !== null && p.meter && (
                      <span className="text-ink-soft">
                        {" "}
                        · {x.reading} {p.meter.kind}
                      </span>
                    )}
                    {x.note && (
                      <span className="block text-xs text-ink-soft">{x.note}</span>
                    )}
                    {!!x.files?.length && (
                      <div className="mt-2">
                        <AttachmentStrip files={x.files} />
                      </div>
                    )}
                  </div>
                  <Pill tone={x.result === "pass" ? "ok" : "owed"}>
                    {x.result === "pass" ? "Passed" : "Defect found"}
                  </Pill>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHead
            title="Service and maintenance"
            sub="Service is the scheduled check-up or a call-out to fix a fault. Maintenance is routine care."
          />
          <div className="grid gap-px bg-line sm:grid-cols-2">
            {(
              [
                [
                  "Service",
                  "service",
                  fmtDate(p.lastService),
                  fmtDate(p.nextService),
                  svc,
                ],
                [
                  "Maintenance",
                  "maintenance",
                  p.maintenance ? fmtDate(p.maintenance.last) : "Not recorded",
                  p.maintenance ? fmtDate(p.maintenance.next) : "Not recorded",
                  mnt,
                ],
              ] as const
            ).map(([label, key, last, next, left]) => (
              <div key={key} className="space-y-2 bg-surface p-5 text-sm">
                <p className="font-semibold">{label}</p>
                <p className="text-ink-soft">
                  Last {last}. Next due {next}.
                </p>
                {left && (
                  <Pill tone={readingTone(left.left, left.unit)}>
                    {left.left < 0
                      ? `Overdue by ${-left.left} ${left.unit}`
                      : `${left.left} ${left.unit} to go`}
                  </Pill>
                )}
                <div>
                  <Link
                    href={`/dashboard/plant/${p.id}/care?kind=${key}`}
                    className={`${btnLight} !px-3 !py-1.5 text-xs`}
                  >
                    Record {label.toLowerCase()}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {approved && (
          <PlantRequiredDocs
            plantId={p.id}
            sub="Your requirements ask for these on top of the standard documents. Plant already approved keeps working, but cannot move to a site that asks for one until it is on file."
            hideWhenMet
          />
        )}

        <Card>
          <CardHead
            title="Documents"
            sub="Uploaded once when the plant was onboarded. They stay with the plant if it moves site."
          />
          {!p.onboarding?.docs.length ? (
            <p className="p-5 text-sm text-ink-soft">
              This plant was added before onboarding existed, so it has no
              documents on file.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {p.onboarding.docs.map((d) => (
                <li key={d.id} className="space-y-2 px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="min-w-0 flex-1 text-sm font-semibold">
                      {d.kind}
                    </span>
                    {d.expires ? (
                      <ExpiryPill expires={d.expires} warn={s.settings.warnDays} />
                    ) : (
                      <Pill tone="neutral">No date</Pill>
                    )}
                    {!d.later && (
                      <label className="flex items-center gap-1.5 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={d.verified}
                          disabled={!d.files?.length}
                          onChange={(e) =>
                            s.verifyPlantDoc(p.id, d.id, e.target.checked)
                          }
                          className="accent-[var(--ink)]"
                        />
                        Verified
                      </label>
                    )}
                    {!d.later && d.expires && (
                      <PlantDocRenew
                        plantId={p.id}
                        docId={d.id}
                        label={d.kind}
                      />
                    )}
                  </div>
                  <AttachmentStrip files={d.files} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
