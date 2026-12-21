"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { AttachField, AttachmentStrip } from "@/components/app/Attachments";
import { PlantDocRenew } from "@/components/app/PlantDocRenew";
import { PlantRequiredDocs } from "@/components/app/PlantRequiredDocs";
import { PlantSubmitForm } from "@/components/app/PlantSubmitForm";
import {
  btnLight,
  Card,
  CardHead,
  EmptyState,
  PageHeading,
  Pill,
} from "@/components/app/ui";
import { ExpiryPill } from "@/components/portal/ExpiryPill";
import { usePortal } from "@/components/portal/usePortal";
import { daysUntil } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { plantTypeOf, readingLeft } from "@/lib/plant-types";

export default function PortalPlantDetail() {
  const { id } = useParams<{ id: string }>();
  const p = usePortal();
  const router = useRouter();
  const [editing, setEditing] = useState(false);

  const x = p.plant.find((y) => y.id === id && y.ownerId === p.subId);
  const o = x?.onboarding;

  if (!p.ready)
    return (
      <p className="py-10 text-center text-sm text-ink-soft">Loading plant</p>
    );
  if (!x || !o)
    return (
      <Card>
        <EmptyState title="This plant was not found." />
        <p className="px-5 pb-5 text-center text-sm">
          <Link href="/portal/plant" className="font-semibold underline">
            Back to my plant
          </Link>
        </p>
      </Card>
    );

  const site = p.projects.find((pr) => pr.id === x.projectId);
  const canFix = o.status === "Declined" || o.status === "Withdrawn";

  if (editing && canFix)
    return (
      <>
        <PageHeading
          title={`Correct ${x.name}`}
          sub="Fix what the builder asked for, then send it again."
        />
        <PlantSubmitForm
          mode="portal"
          existing={x}
          cancelHref={`/portal/plant/${x.id}`}
          onDone={() => {
            setEditing(false);
            router.refresh();
          }}
        />
      </>
    );

  return (
    <>
      <Link
        href="/portal/plant"
        className="mb-3 inline-block text-xs font-semibold underline"
      >
        Back to my plant
      </Link>
      <PageHeading
        title={x.name}
        sub={`${x.kind} · ${x.serial}${x.regoPlate ? ` · Rego ${x.regoPlate}` : ""} · ${site?.name ?? "Site"}`}
        actions={
          <Pill
            tone={
              o.status === "Approved"
                ? "ok"
                : o.status === "Declined"
                  ? "owed"
                  : "neutral"
            }
          >
            {o.status === "Submitted" ? "Waiting for the builder" : o.status}
          </Pill>
        }
      />

      <div className="space-y-6">
        <Card>
          <CardHead title="Where it stands" />
          <div className="space-y-3 p-5 text-sm">
            {o.status === "Submitted" && (
              <>
                <p>
                  The builder is checking your documents and will inspect the
                  plant when it arrives on {fmtDate(o.onSiteFrom)}. It cannot be
                  used until it is approved.
                </p>
                <button
                  type="button"
                  onClick={() => p.withdrawPlant(x.id)}
                  className={btnLight}
                >
                  Withdraw this request
                </button>
              </>
            )}
            {o.status === "Approved" && (
              <>
                <p>
                  Approved by {o.decidedBy}
                  {o.decidedAt && `, ${fmtDate(o.decidedAt.slice(0, 10))}`}.{" "}
                  {x.status === "Off site"
                    ? `It is off site, last at ${site?.name}, and is not on any site register until it is assigned to one.`
                    : `It is on the plant register for ${site?.name}.`}
                </p>
                {o.conditions && x.status !== "Off site" && (
                  <p className="rounded-xl bg-tint px-4 py-3">
                    <span className="font-semibold">Conditions: </span>
                    {o.conditions}
                  </p>
                )}
                {x.move?.status === "Requested" && (
                  <p className="rounded-xl bg-tint px-4 py-3">
                    {x.status === "Off site" ? "Assignment to" : "A move to"}{" "}
                    {p.projects.find((pr) => pr.id === x.move?.toProjectId)?.name}{" "}
                    is waiting for the site staff.
                  </p>
                )}
                <p className="text-ink-soft">
                  You do not upload anything again. Each time it arrives at a
                  site the site staff inspect it before it is used, because it
                  may have been damaged somewhere else.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/portal/plant/${x.id}/move`} className={btnLight}>
                    {x.move?.status === "Requested"
                      ? "See the request"
                      : x.status === "Off site"
                        ? "Assign to a site"
                        : "Move to another site"}
                  </Link>
                  {x.status !== "Off site" && x.move?.status !== "Requested" && (
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Take ${x.name} off site? It leaves ${site?.name}'s register and stays in your plant list until you assign it to a site.`,
                          )
                        )
                          p.setPlantStatus(x.id, "Off site");
                      }}
                      className={btnLight}
                    >
                      Take off site
                    </button>
                  )}
                </div>
              </>
            )}
            {o.status === "Declined" && (
              <>
                <p>
                  <span className="font-semibold">Declined: </span>
                  {o.note || "No reason was recorded."}
                </p>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className={btnLight}
                >
                  Correct and send again
                </button>
              </>
            )}
            {o.status === "Withdrawn" && (
              <>
                <p className="text-ink-soft">You withdrew this request.</p>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className={btnLight}
                >
                  Edit and submit again
                </button>
              </>
            )}
          </div>
        </Card>

        {o.status === "Approved" && (
          <Card>
            <CardHead
              title="On the register"
              sub="What the site staff see. Services, test and tag and pre-starts are recorded on site."
            />
            <dl className="grid gap-x-6 gap-y-3 p-5 sm:grid-cols-3">
              {(
                [
                  ["In use", x.status],
                  [
                    "Next service",
                    readingLeft(x, "service")
                      ? `${x.serviceReading?.next} ${x.meter?.kind === "km" ? "km" : "h"}`
                      : fmtDate(x.nextService),
                  ],
                  [
                    "Test and tag",
                    x.tagDue === null ? "Not required" : fmtDate(x.tagDue),
                  ],
                  [
                    "Last pre-start",
                    x.lastPrestart ? fmtDate(x.lastPrestart) : "None yet",
                  ],
                  ["Type", plantTypeOf(x)?.label ?? x.kind],
                  ["Operators", `${x.operators?.length ?? 0} chosen`],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-ink-soft">{k}</dt>
                  <dd className="text-sm font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            {x.status === "Out of service" && (
              <p className="border-t border-line px-5 py-3 text-sm">
                <span className="font-semibold">Out of service: </span>
                {x.defect || "A defect was reported."}
              </p>
            )}
            {x.status !== "Off site" && daysUntil(x.nextService) < 0 && (
              <p className="border-t border-line px-5 py-3 text-sm font-semibold">
                Service overdue by {-daysUntil(x.nextService)} days.
              </p>
            )}
          </Card>
        )}

        {o.status === "Approved" && o.docs.some((d) => d.later) && (
          <Card>
            <CardHead
              title="Commissioning paperwork"
              sub="Upload this once the plant has been installed. The builder verifies it, and the plant cannot be used until then."
            />
            <ul className="divide-y divide-line">
              {o.docs
                .filter((d) => d.later)
                .map((d) => (
                  <li key={d.id} className="space-y-3 px-5 py-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="min-w-0 flex-1 text-sm font-semibold">
                        {d.kind}
                      </span>
                      <Pill tone={d.verified ? "ok" : d.files?.length ? "neutral" : "owed"}>
                        {d.verified
                          ? "Verified"
                          : d.files?.length
                            ? "Waiting for the builder"
                            : "To upload"}
                      </Pill>
                    </div>
                    <AttachField
                      files={d.files ?? []}
                      disabled={d.verified}
                      label="Attach commissioning paperwork"
                      onChange={(files) => p.setPlantDocFiles(x.id, d.id, files)}
                    />
                  </li>
                ))}
            </ul>
          </Card>
        )}

        {o.status === "Approved" && (
          <PlantRequiredDocs
            plantId={x.id}
            title="Asked for by the builder"
            sub="The builder asks for these on top of the standard documents. This plant keeps working, but cannot move to a site that asks for one until it is on file."
            hideWhenMet
          />
        )}

        <Card>
          <CardHead title="Documents" />
          <ul className="divide-y divide-line">
            {o.docs.map((d) => (
              <li key={d.id} className="space-y-2 px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="min-w-0 flex-1 text-sm font-semibold">
                    {d.kind}
                  </span>
                  {d.expires ? (
                    <ExpiryPill expires={d.expires} warn={p.warn} />
                  ) : (
                    <Pill tone="neutral">No expiry</Pill>
                  )}
                  <Pill tone={d.verified ? "ok" : "neutral"}>
                    {d.verified ? "Verified" : "Not checked yet"}
                  </Pill>
                  {o.status === "Approved" && !d.later && d.expires && (
                    <PlantDocRenew plantId={x.id} docId={d.id} label={d.kind} />
                  )}
                </div>
                <AttachmentStrip files={d.files} />
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
