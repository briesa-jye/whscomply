"use client";

import Link from "next/link";
import { useState } from "react";
import { AttachmentStrip } from "./Attachments";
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
  chemicalSds,
  daysUntil,
  sdsExpires,
  sdsExpiryTone,
  sdsProblems,
  type Chemical,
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

  const file = sdsFileStatus(c);
  const expiry = sdsExpiryStatus(c);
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
