"use client";

import Link from "next/link";
import { useState } from "react";
import { AttachmentStrip } from "@/components/app/Attachments";
import { useStore } from "@/components/app/DemoStore";
import { Select } from "@/components/app/Select";
import { btnDark, btnLight, Card, CardHead, EmptyState, field, PageHeading, Pill } from "@/components/app/ui";
import { fmtDate } from "@/lib/format";
import type { VerificationMethod } from "@/lib/hrw";
import { jurisdictionDef } from "@/lib/hrw";
import { checkQueue, CARD_LABEL, type CheckItem } from "@/lib/hrw-worker";
import { canDo, NOT_ALLOWED } from "@/lib/roles";

const METHODS: { id: VerificationMethod; label: string }[] = [
  { id: "sighted_original", label: "I saw the original card" },
  { id: "online_register", label: "Checked on the regulator's register" },
  { id: "digital_licence", label: "Saw a digital licence" },
];

const kindName = (k: string) => (CARD_LABEL[k] ? CARD_LABEL[k][0].toUpperCase() + CARD_LABEL[k].slice(1) : k);

/** Where to check the card. Only the pages that have been confirmed are linked; for the rest it names the regulator. */
function RegisterNote({ state }: { state?: string }) {
  if (!state) return <span>Check it with the regulator that issued it.</span>;
  const j = jurisdictionDef(state);
  if (!j) return <span>Check it with the regulator that issued it.</span>;
  return j.verifyUrl ? (
    <span>
      <a href={j.verifyUrl} target="_blank" rel="noreferrer" className="font-semibold underline">
        Open the {j.code} register ({j.regulator})
      </a>
      {j.verifyNote ? <span className="block">{j.verifyNote}</span> : null}
    </span>
  ) : (
    <span>{j.verifyNote ?? `No register page is set up for ${j.code} yet. Check with ${j.regulator}.`}</span>
  );
}

function Row({ item, canCheck }: { item: CheckItem; canCheck: boolean }) {
  const s = useStore();
  const t = item.ticket;
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<VerificationMethod>("sighted_original");
  const [notes, setNotes] = useState("");
  const [rejecting, setRejecting] = useState(false);
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">
            {item.workerName}, {kindName(t.kind)}
          </span>
          <span className="block text-xs text-ink-soft">
            {t.state ? `${t.state} · ` : ""}
            {t.classes?.length ? `Class ${t.classes.join(", ")} · ` : ""}No. {t.number || "not entered"} ·{" "}
            {t.expires ? `expires ${fmtDate(t.expires)}` : "no expiry"}
          </span>
          {t.files?.length ? (
            <span className="mt-2 block">
              <AttachmentStrip files={t.files} />
            </span>
          ) : (
            <span className="mt-1 block text-xs font-semibold">No photo on file</span>
          )}
          <span className="mt-1 block text-xs text-ink-soft">
            <RegisterNote state={t.state} />
          </span>
        </span>
        <Pill tone={item.group === "new" ? "owed" : "neutral"}>{item.group === "new" ? "Waiting to be checked" : "Not verified yet"}</Pill>
        {canCheck && !open && (
          <button type="button" onClick={() => setOpen(true)} className={btnLight}>
            Check
          </button>
        )}
      </div>
      {open && (
        <form
          className="mt-3 grid gap-3 rounded-xl border border-line bg-tint p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const ok = rejecting ? s.rejectTicket(item.workerId, t.id, { method, notes }) : s.verifyTicket(item.workerId, t.id, { method, notes: notes.trim() || undefined });
            if (ok) setOpen(false);
          }}
        >
          <label className="text-sm font-medium">
            How did you check it?
            <Select value={method} onChange={(e) => setMethod(e.target.value as VerificationMethod)} className={field}>
              {METHODS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </Select>
          </label>
          <label className="text-sm font-medium">
            {rejecting ? "Why is it not valid?" : "Notes"} <span className="font-normal text-ink-soft">{rejecting ? "required" : "optional"}</span>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} required={rejecting} className={field} />
          </label>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={() => setRejecting(!rejecting)} className="mr-auto text-xs font-semibold underline">
              {rejecting ? "It is valid after all" : "It is not valid"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className={btnLight}>
              Cancel
            </button>
            <button type="submit" className={btnDark}>
              {rejecting ? "Mark as rejected" : "Mark as checked"}
            </button>
          </div>
        </form>
      )}
    </li>
  );
}

export default function LicenceChecksPage() {
  const s = useStore();
  const items = checkQueue(s.workers);
  const canCheck = canDo(s.members, "approve");
  const groups = [
    { id: "new" as const, title: "Waiting to be checked", sub: "Added since checks began. Until one is checked, the worker cannot sign on." },
    { id: "before" as const, title: "On file from before", sub: "Recorded before checks existed. They still count, and show as not verified yet." },
  ];
  return (
    <>
      <Link href="/dashboard/people" className="mb-3 inline-block text-xs font-semibold underline">
        Back to workers
      </Link>
      <PageHeading
        title="Licence checks"
        sub="The person conducting the business has to see a worker's high risk work licence or card before the work. Record who checked it, when and how."
      />
      {!canCheck && <p className="mb-4 rounded-xl bg-tint px-4 py-3 text-sm">{NOT_ALLOWED}</p>}
      {!s.ready ? (
        <p className="py-10 text-center text-sm text-ink-soft">Loading</p>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState title="Nothing waiting to be checked." body="Every high risk work licence and card on file has been checked." />
        </Card>
      ) : (
        groups.map((g) => {
          const rows = items.filter((i) => i.group === g.id);
          return rows.length ? (
            <div key={g.id} className="mb-6">
              <Card>
                <CardHead title={`${g.title} (${rows.length})`} sub={g.sub} />
                <ul className="divide-y divide-line">
                  {rows.map((i) => (
                    <Row key={i.ticket.id} item={i} canCheck={canCheck} />
                  ))}
                </ul>
              </Card>
            </div>
          ) : null;
        })
      )}
    </>
  );
}
