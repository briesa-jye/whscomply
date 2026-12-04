"use client";

import Link from "next/link";
import { useState } from "react";
import { AttachField, AttachmentStrip } from "./Attachments";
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
} from "./ui";
import { Field, field } from "./ui";
import { chemicalSds, sdsProblems, type Chemical } from "@/lib/data";
import type { Attachment } from "@/lib/files";
import { fmtDate, todayISO } from "@/lib/format";

/** The label and tone for a chemical's safety data sheet, shared by the register and this page. */
export function sdsLabel(c: Chemical): {
  tone: "ok" | "owed";
  text: string;
} {
  switch (chemicalSds(c)) {
    case "missing":
      return { tone: "owed", text: "SDS missing" };
    case "nofile":
      return { tone: "owed", text: "SDS not attached" };
    case "old":
      return { tone: "owed", text: "SDS over 5 years old" };
    default:
      return { tone: "ok", text: `SDS ${fmtDate(c.sdsDate ?? "")}` };
  }
}

/** Recording a new safety data sheet: the file and its issue date are both required. */
function RenewSds({ c, onClose }: { c: Chemical; onClose: () => void }) {
  const s = useStore();
  const [files, setFiles] = useState<Attachment[]>([]);
  const [date, setDate] = useState(todayISO());
  const problems = sdsProblems(files, date || null);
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
          s.updateChemical(c.id, { hasSds: true, sdsDate: date, files });
          onClose();
        }}
        className="space-y-4"
      >
        <div>
          <p className="mb-1 text-sm font-medium">The new SDS</p>
          <AttachField
            files={files}
            onChange={setFiles}
            label="Attach the SDS"
            accept="image/*,.pdf"
          />
        </div>
        <Field label="SDS issue date">
          <input
            type="date"
            required
            max={todayISO()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={field}
          />
        </Field>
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

  const sds = sdsLabel(c);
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
            sub="Must be attached and no more than five years old."
            right={<Pill tone={sds.tone}>{sds.text}</Pill>}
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
              </p>
            )}
            {inUse && sds.tone === "owed" && (
              <button
                type="button"
                onClick={() => setRenewing(true)}
                className={`${btnDark} !px-3 !py-1.5 text-xs`}
              >
                {chemicalSds(c) === "old"
                  ? "Record a current SDS"
                  : "Attach the SDS"}
              </button>
            )}
          </div>
        </Card>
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
    </>
  );
}
