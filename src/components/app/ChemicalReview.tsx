"use client";

import Link from "next/link";
import { useState } from "react";
import { AttachmentStrip } from "./Attachments";
import { dgStatus, sdsExpiryStatus, sdsFileStatus } from "./ChemicalDetail";
import { useStore } from "./DemoStore";
import {
  btnDark,
  btnLight,
  Card,
  CardHead,
  EmptyState,
  PageHeading,
  Pill,
} from "./ui";
import {
  adgClassLabel,
  chemicalSds,
  dgCheck,
  hCodes,
  sdsExpires,
  sdsOld,
  SILICA_GUIDE,
} from "@/lib/data";
import { fmtDate } from "@/lib/format";

const BASE = "/dashboard/chemicals/onboarding";

/**
 * The builder's review of a chemical put forward for a site: check the safety data sheet and
 * its classification, tick it verified, then approve it onto the register or decline it. This is
 * the same path plant takes, and the same one a subcontractor's chemicals take.
 */
export function ChemicalReview({ id }: { id: string }) {
  const s = useStore();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");

  const back = (
    <Link href={BASE} className="mb-3 inline-block text-xs font-semibold underline">
      Back to chemical onboarding
    </Link>
  );
  if (!s.ready)
    return <p className="py-10 text-center text-sm text-ink-soft">Loading</p>;
  const c = s.chemicals.find((x) => x.id === id);
  const o = c?.onboarding;
  if (!c || !o)
    return (
      <>
        {back}
        <Card>
          <EmptyState
            title="This submission was not found."
            body="It may already be on the register, or was never put forward for approval."
          />
          {c && (
            <p className="px-5 pb-5 text-center text-sm">
              <Link
                href={`/dashboard/chemicals/${c.id}`}
                className="font-semibold underline"
              >
                Open it on the register
              </Link>
            </p>
          )}
        </Card>
      </>
    );

  const site = s.projects.find((p) => p.id === c.projectId)?.name ?? "Site";
  const file = sdsFileStatus(c);
  const expiry = sdsExpiryStatus(c);
  const dgs = dgStatus(c);
  const open = o.status === "Submitted";
  const check = dgCheck(c.dg);
  const blockers = [
    ...(c.files?.length ? [] : ["The SDS has no file attached"]),
    ...(sdsOld(c.sdsDate, c.sdsExpiry) ? ["The SDS has expired"] : []),
    ...(o.verified ? [] : ["Tick the SDS as verified"]),
  ];

  const row = (label: string, value: string) => (
    <div>
      <dt className="text-xs font-semibold text-ink-soft">{label}</dt>
      <dd className="mt-0.5 text-sm">{value}</dd>
    </div>
  );

  return (
    <>
      {back}
      <PageHeading
        title={c.name}
        sub={`${c.supplier} · ${site} · put forward by ${o.submittedBy}, ${fmtDate(o.submittedAt.slice(0, 10))}`}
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
            {o.status === "Submitted" ? "To review" : o.status}
          </Pill>
        }
      />
      <div className="grid max-w-3xl gap-6">
        <Card>
          <CardHead
            title="Safety data sheet"
            sub="Open it, check it is for this product and in date, then tick it as verified."
            right={
              <div className="flex flex-wrap justify-end gap-2">
                <Pill tone={file.tone}>{file.text}</Pill>
                <Pill tone={expiry.tone}>Expires {expiry.text}</Pill>
              </div>
            }
          />
          <div className="space-y-3 p-5">
            {c.files?.length ? (
              <AttachmentStrip files={c.files} />
            ) : (
              <p className="text-sm font-semibold">
                No safety data sheet file is attached.
              </p>
            )}
            {c.sdsDate && (
              <p className="text-xs text-ink-soft">
                Issued {fmtDate(c.sdsDate)}
                {sdsExpires(c.sdsDate, c.sdsExpiry) &&
                  ` · expires ${fmtDate(sdsExpires(c.sdsDate, c.sdsExpiry) ?? "")}`}
              </p>
            )}
            <label className="flex items-center gap-1.5 text-sm font-semibold">
              <input
                type="checkbox"
                checked={o.verified}
                disabled={!open || !c.files?.length}
                onChange={(e) => s.verifyChemical(c.id, e.target.checked)}
                className="accent-[var(--ink)]"
              />
              SDS verified
            </label>
          </div>
        </Card>

        <Card>
          <CardHead
            title="The chemical"
            right={<Pill tone={dgs.tone}>{dgs.text}</Pill>}
          />
          <dl className="grid gap-4 p-5 sm:grid-cols-2">
            {row("Hazard class", c.hazard)}
            {row("Quantity on site", c.quantity)}
            {row("Stored at", c.location)}
            {row("Project", site)}
            {c.dg &&
              row(
                "Dangerous good (ADG)",
                c.dg.dg
                  ? `Yes, ${adgClassLabel(c.dg.dgClass)}, UN ${c.dg.unNumber}${c.dg.packingGroup ? `, PG ${c.dg.packingGroup}` : ""}`
                  : "No",
              )}
            {c.dg &&
              row(
                "GHS",
                `${c.dg.signal === "None" ? "No signal word" : c.dg.signal}, ${hCodes(c.dg.hStatements).join(", ") || "no hazard statements"}`,
              )}
            {c.dg?.silica?.contains &&
              row(
                "Crystalline silica",
                `Yes, ${c.dg.silica.percent}. Dust from: ${c.dg.silica.work}`,
              )}
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold text-ink-soft">Controls</dt>
              <dd className="mt-0.5 text-sm">{c.controls}</dd>
            </div>
          </dl>
          {c.dg?.silica?.engineeredStone && (
            <p className="border-t border-line bg-accent/15 px-5 py-3 text-xs font-medium">
              Engineered stone. {SILICA_GUIDE.engineered}
            </p>
          )}
          {check && (
            <p className="border-t border-line bg-accent/15 px-5 py-3 text-xs font-medium">
              {check}
            </p>
          )}
        </Card>

        <Card>
          <CardHead
            title="Decision"
            sub="Approving places it on the chemicals register for the site."
          />
          <div className="space-y-3 p-5">
            {o.status === "Approved" && (
              <>
                <p className="text-sm">
                  Approved by {o.decidedBy}
                  {o.decidedAt &&
                    `, ${fmtDate(o.decidedAt.slice(0, 10))} ${o.decidedAt.slice(11)}`}
                  . It is on the register.
                </p>
                <Link
                  href={`/dashboard/chemicals/${c.id}`}
                  className="text-sm font-semibold underline"
                >
                  Open it on the register
                </Link>
              </>
            )}
            {o.status === "Declined" && (
              <>
                <p className="text-sm">
                  Declined by {o.decidedBy}.{" "}
                  <span className="font-semibold">Reason: </span>
                  {o.note || "No reason recorded."}
                </p>
                <Link
                  href={`${BASE}/item/${c.id}/edit`}
                  className={`${btnDark} inline-block`}
                >
                  Correct it and put it forward again
                </Link>
              </>
            )}
            {open && (
              <>
                {blockers.length > 0 && (
                  <ul className="space-y-1 rounded-xl bg-accent/15 px-4 py-3 text-sm font-medium">
                    {blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
                {declining && (
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      s.decideChemical(c.id, "Declined", reason);
                      setDeclining(false);
                    }}
                  >
                    <input
                      required
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      aria-label="Reason for declining"
                      placeholder="Reason"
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
                    onClick={() => setDeclining(!declining)}
                    className={btnLight}
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={blockers.length > 0 || chemicalSds(c) === "missing"}
                    onClick={() => s.decideChemical(c.id, "Approved")}
                    className={`${btnDark} disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    Approve onto the register
                  </button>
                </div>
              </>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
