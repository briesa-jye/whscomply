"use client";

import Link from "next/link";
import { useState } from "react";
import { AttachmentStrip } from "./Attachments";
import { DgEntry } from "./DgEntry";
import { ChemicalThresholds } from "./StorageThresholds";
import { SdsEntry } from "./SdsEntry";
import { useStore } from "./DemoStore";
import { Modal } from "./Modal";
import {
  btnDark,
  btnLight,
  Card,
  CardHead,
  EmptyState,
  PageHeading,
  Pill,
  type Tone,
} from "./ui";
import {
  adgClassLabel,
  chemicalSds,
  daysUntil,
  dgCheck,
  dgProblems,
  dgState,
  dgSummary,
  SILICA_GUIDE,
  emptyDg,
  hCodes,
  onRegister,
  sdsExpires,
  sdsExpiryTone,
  sdsProblems,
  type Chemical,
  type DgInfo,
} from "@/lib/data";
import type { Attachment } from "@/lib/files";
import { fmtDate, todayISO } from "@/lib/format";

/** Whether the safety data sheet itself is on file. Shared by the register and this page. */
export function sdsFileStatus(c: Chemical): { tone: Tone; text: string } {
  switch (chemicalSds(c)) {
    case "missing":
      return { tone: "red", text: "Missing" };
    case "nofile":
      return { tone: "red", text: "Not attached" };
    default:
      return { tone: "green", text: "On file" };
  }
}

/** The expiry on its own: green while it has time, amber within 30 days, red once expired. */
export function sdsExpiryStatus(c: Chemical): { tone: Tone; text: string } {
  const e = sdsExpires(c.sdsDate, c.sdsExpiry);
  const tone = sdsExpiryTone(c.sdsDate, c.sdsExpiry);
  if (!e || !tone || chemicalSds(c) === "missing")
    return { tone: "neutral", text: "No SDS" };
  const n = daysUntil(e);
  if (tone === "red") return { tone, text: `${fmtDate(e)} · expired` };
  if (tone === "amber")
    return {
      tone,
      text:
        n === 0
          ? `${fmtDate(e)} · today`
          : `${fmtDate(e)} · ${n} day${n === 1 ? "" : "s"}`,
    };
  return { tone, text: fmtDate(e) };
}

/** The dangerous goods status for the register and this page. */
export function dgStatus(c: Chemical): { tone: Tone; text: string } {
  const st = dgState(c);
  if (st === "dg")
    return {
      tone: "solid",
      text: c.dg ? dgSummary(c.dg) || "Dangerous good" : "Dangerous good",
    };
  if (st === "not") return { tone: "neutral", text: "Not a dangerous good" };
  return { tone: "owed", text: "Not classified" };
}

/** Recording or correcting the GHS and dangerous goods classification, from the SDS. */
function EditClass({ c, onClose }: { c: Chemical; onClose: () => void }) {
  const s = useStore();
  const [dg, setDg] = useState<DgInfo>(c.dg ?? emptyDg());
  const problems = dgProblems(dg);
  return (
    <Modal
      title={`Classify: ${c.name}`}
      sub="From the safety data sheet: GHS in section 2, dangerous goods (ADG) in section 14."
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (problems.length > 0) return;
          s.updateChemical(c.id, {
            dg: { ...dg, unNumber: dg.dg ? dg.unNumber.trim() : "" },
          });
          onClose();
        }}
        className="space-y-4"
      >
        <DgEntry value={dg} onChange={setDg} />
        {problems.length > 0 && (
          <div className="rounded-xl bg-accent/15 px-4 py-3 text-xs">
            <p className="font-semibold">Still needed:</p>
            <ul className="mt-1 list-inside list-disc">
              {problems.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnLight}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={problems.length > 0}
            className={`${btnDark} disabled:cursor-not-allowed disabled:opacity-40`}
          >
            Save the classification
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Recording a new safety data sheet: the file and its issue date are both required. */
function RenewSds({ c, onClose }: { c: Chemical; onClose: () => void }) {
  const s = useStore();
  const [files, setFiles] = useState<Attachment[]>([]);
  const [date, setDate] = useState(todayISO());
  const [stated, setStated] = useState("");
  const problems = sdsProblems(files, date || null, stated || null);
  return (
    <Modal
      title={`Record a new SDS: ${c.name}`}
      sub="Hold point: the new safety data sheet must be attached before it is recorded."
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (problems.length > 0) return;
          s.updateChemical(c.id, {
            hasSds: true,
            sdsDate: date,
            sdsExpiry: stated || null,
            files,
          });
          onClose();
        }}
        className="space-y-4"
      >
        <SdsEntry
          files={files}
          onFiles={setFiles}
          date={date}
          onDate={setDate}
          stated={stated}
          onStated={setStated}
          readNote="Upload the new SDS and the AI reads its dates."
        />
        {problems.length > 0 && (
          <div className="rounded-xl bg-accent/15 px-4 py-3 text-xs">
            <p className="font-semibold">Still needed:</p>
            <ul className="mt-1 list-inside list-disc">
              {problems.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnLight}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={problems.length > 0}
            className={`${btnDark} disabled:cursor-not-allowed disabled:opacity-40`}
          >
            Save the SDS
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function ChemicalDetail({ id }: { id: string }) {
  const s = useStore();
  const [renewing, setRenewing] = useState(false);
  const [classing, setClassing] = useState(false);
  const c = s.chemicals.find((x) => x.id === id);

  const back = (
    <Link
      href="/dashboard/chemicals"
      className="mb-3 inline-block text-xs font-semibold underline"
    >
      Back to hazardous chemicals
    </Link>
  );

  if (!c)
    return (
      <>
        {back}
        <Card>
          <EmptyState title="That chemical is not on the register." />
        </Card>
      </>
    );
  if (!onRegister(c))
    return (
      <>
        {back}
        <Card>
          <EmptyState
            title={
              c.onboarding?.status === "Declined"
                ? "This chemical was declined, so it is not on the register."
                : "This chemical is waiting for approval, so it is not on the register yet."
            }
          />
          <p className="px-5 pb-5 text-center text-sm">
            <Link
              href={`/dashboard/chemicals/onboarding/item/${c.id}`}
              className="font-semibold underline"
            >
              Open it in chemical onboarding
            </Link>
          </p>
        </Card>
      </>
    );

  const file = sdsFileStatus(c);
  const expiry = sdsExpiryStatus(c);
  const dgs = dgStatus(c);
  const dgCheckNote = dgCheck(c.dg);
  const sdsOk = chemicalSds(c) === "ok";
  const site = s.projects.find((p) => p.id === c.projectId)?.name ?? "Site";
  const owner = c.ownerId
    ? (s.subs.find((x) => x.id === c.ownerId)?.name ?? "Contractor")
    : "Company";
  const inUse = c.status === "In use";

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
        sub={`${c.supplier} · ${site}`}
        actions={
          inUse ? (
            <>
              <button
                type="button"
                onClick={() => setRenewing(true)}
                className={btnDark}
              >
                Record a new SDS
              </button>
              <button
                type="button"
                onClick={() => s.updateChemical(c.id, { status: "Removed" })}
                className={btnLight}
              >
                Removed from site
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => s.updateChemical(c.id, { status: "In use" })}
              className={btnLight}
            >
              Back in use
            </button>
          )
        }
      />
      <div className="grid max-w-3xl gap-6">
        <Card>
          <CardHead
            title="Safety data sheet"
            sub="Must be attached and in date. It counts as current for five years from issue, or to the expiry printed on it."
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
            {inUse && !sdsOk && (
              <button
                type="button"
                onClick={() => setRenewing(true)}
                className={`${btnDark} !px-3 !py-1.5 text-xs`}
              >
                {chemicalSds(c) === "old" || chemicalSds(c) === "soon"
                  ? "Record a new SDS"
                  : "Attach the SDS"}
              </button>
            )}
          </div>
        </Card>
        <Card>
          <CardHead
            title="GHS and dangerous goods"
            sub="GHS (SDS section 2) says how it is hazardous. The ADG (SDS section 14) says whether it is also a dangerous good, which changes how it is stored, labelled and moved."
            right={
              <div className="flex flex-wrap justify-end gap-2">
                <Pill tone={dgs.tone}>{dgs.text}</Pill>
                <button
                  type="button"
                  onClick={() => setClassing(true)}
                  className={`${btnLight} !px-3 !py-1.5 text-xs`}
                >
                  {c.dg?.dg == null ? "Classify" : "Edit"}
                </button>
              </div>
            }
          />
          {c.dg?.dg == null ? (
            <p className="p-5 text-sm text-ink-soft">
              This chemical has not been classified. Record its GHS signal word
              and hazard statements and say whether the SDS lists it as a
              dangerous good.
            </p>
          ) : (
            <dl className="grid gap-4 p-5 sm:grid-cols-2">
              {row("Dangerous good (ADG)", c.dg.dg ? "Yes" : "No")}
              {c.dg.dg && row("ADG class", adgClassLabel(c.dg.dgClass))}
              {c.dg.dg && row("UN number", `UN ${c.dg.unNumber}`)}
              {c.dg.dg && row("Packing group", c.dg.packingGroup || "Not shown")}
              {c.dg.dg &&
                c.dg.shippingName &&
                row("Proper shipping name", c.dg.shippingName)}
              {row("GHS signal word", c.dg.signal === "None" ? "None shown" : c.dg.signal)}
              {row(
                "GHS hazard statements",
                hCodes(c.dg.hStatements).join(", ") || "None recorded",
              )}
              {row(
                "Crystalline silica",
                c.dg.silica
                  ? c.dg.silica.contains
                    ? "Yes"
                    : "No"
                  : "Not recorded. Choose Edit to answer it",
              )}
            </dl>
          )}
          {dgCheckNote && (
            <p className="border-t border-line bg-accent/15 px-5 py-3 text-xs font-medium">
              {dgCheckNote}
            </p>
          )}
          {c.dg?.dg && (
            <p className="border-t border-line px-5 py-3 text-xs text-ink-soft">
              Dangerous goods must be stored to the ADG and the WHS Regulation.
              The placard and manifest quantities that apply to it are worked
              out below.
            </p>
          )}
        </Card>
        {c.dg?.silica?.contains && (
          <Card>
            <CardHead
              title="Crystalline silica"
              sub="Dust from working this product is a serious long-term lung hazard."
              right={<Pill tone="solid">Contains silica</Pill>}
            />
            <dl className="grid gap-4 p-5 sm:grid-cols-2">
              {row("Crystalline silica content", c.dg.silica.percent)}
              {row("Work that makes the dust", c.dg.silica.work)}
            </dl>
            {c.dg.silica.engineeredStone && (
              <p className="border-t border-line bg-accent/15 px-5 py-3 text-xs font-medium">
                Engineered stone. {SILICA_GUIDE.engineered}
              </p>
            )}
            <ul className="space-y-2 border-t border-line px-5 py-3 text-xs text-ink-soft">
              <li>{SILICA_GUIDE.controls}</li>
              <li>{SILICA_GUIDE.monitoring}</li>
            </ul>
          </Card>
        )}
        <ChemicalThresholds
          c={c}
          siteChemicals={s.chemicals.filter(
            (x) => x.projectId === c.projectId && onRegister(x),
          )}
        />
        <Card>
          <CardHead title="Details" />
          <dl className="grid gap-4 p-5 sm:grid-cols-2">
            {row("Hazard class", c.hazard)}
            {row("Status", c.status === "In use" ? "In use" : "Removed from site")}
            {row("Quantity on site", c.quantity)}
            {row("Stored at", c.location)}
            {row("Brought by", owner)}
            {row("Project", site)}
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold text-ink-soft">Controls</dt>
              <dd className="mt-0.5 text-sm">{c.controls}</dd>
            </div>
          </dl>
        </Card>
      </div>
      {renewing && <RenewSds c={c} onClose={() => setRenewing(false)} />}
      {classing && <EditClass c={c} onClose={() => setClassing(false)} />}
    </>
  );
}
