"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Select } from "@/components/app/Select";
import { useStore } from "@/components/app/DemoStore";
import { Actions, fd, Shell } from "@/components/app/forms";
import { btnDark, btnLight, Chips, Field, field, Pill, type Tone } from "@/components/app/ui";
import { me } from "@/lib/data";
import { todayISO } from "@/lib/format";
import {
  DEFAULT_EXCLUSIONS,
  DEFAULT_TERMS,
  LEAD_SOURCES,
  LEAD_STAGES,
  moneyShort,
  newLine,
  nextQuoteNumber,
  projectFromLead,
  quoteTotals,
  type Lead,
  type LeadStage,
  type QuoteStatus,
} from "@/lib/quotes";

export const uid = () => Math.random().toString(36).slice(2, 9);

export const quoteTone = (s: QuoteStatus): Tone => (s === "Accepted" ? "green" : s === "Sent" ? "amber" : s === "Declined" ? "red" : "neutral");
export const stageTone = (s: LeadStage): Tone => (s === "Won" ? "green" : s === "Lost" ? "red" : s === "Quote sent" || s === "Negotiating" ? "amber" : "neutral");

/** A box in a table that keeps what is typed and saves it when you leave it. */
export function Cell({
  value,
  onCommit,
  number,
  disabled,
  className = "",
  placeholder,
  label,
}: {
  value: string | number;
  onCommit: (v: string) => void;
  number?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  label: string;
}) {
  return (
    <input
      key={String(value)}
      defaultValue={value}
      aria-label={label}
      disabled={disabled}
      placeholder={placeholder}
      inputMode={number ? "decimal" : undefined}
      onBlur={(e) => e.currentTarget.value !== String(value) && onCommit(e.currentTarget.value)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className={`w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm hover:border-line focus:border-ink-soft focus:bg-surface focus:outline-none disabled:hover:border-transparent ${number ? "text-right tabular-nums" : ""} ${className}`}
    />
  );
}

const note = (act: string, to: string, from?: string) => ({ area: "Quotes" as const, projectId: "", act, to, from });

/** Everything that changes a lead or a quote, in one place, so each change is logged the same way. */
export function useSales() {
  const s = useStore();
  const router = useRouter();

  const setStage = (lead: Lead, stage: LeadStage, reason?: string) => {
    if (lead.stage === stage && reason === undefined) return;
    s.patch("leads", lead.id, { stage, ...(stage === "Lost" ? { lostReason: reason ?? lead.lostReason ?? "" } : {}) }, note(`moved ${lead.name}`, stage, lead.stage));
  };

  const newQuote = (lead: Lead) => {
    const number = nextQuoteNumber(s.quotes);
    const id = s.add(
      "quotes",
      {
        leadId: lead.id,
        number,
        revision: 1,
        title: lead.name,
        status: "Draft",
        issuedOn: todayISO(),
        validDays: 30,
        lines: [newLine("Preliminaries", uid())],
        markupPct: 15,
        terms: DEFAULT_TERMS,
        exclusions: DEFAULT_EXCLUSIONS,
      },
      note(`started quote ${number} for ${lead.name}`, "Draft"),
    );
    if (lead.stage === "Lead") s.patch("leads", lead.id, { stage: "Quoting" });
    router.push(`/dashboard/quotes/${id}`);
  };

  const makeProject = (lead: Lead) => {
    const id = s.addProject(projectFromLead(lead, me.name));
    if (!id) {
      window.alert("Only an Admin can create projects. Ask an Admin to create it from this job.");
      return;
    }
    s.patch("leads", lead.id, { projectId: id, stage: "Won" }, note(`made a project from ${lead.name}`, "Won"));
    router.push(`/dashboard/projects/${id}`);
  };

  return { s, setStage, newQuote, makeProject };
}

/** The form for a new lead, or for changing one. Changing one also shows its stage, quotes and the project it became. */
export function LeadSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { s, setStage, newQuote, makeProject } = useSales();
  const lead = id ? s.leads.find((l) => l.id === id) : undefined;
  const mine = lead ? s.quotes.filter((q) => q.leadId === lead.id).sort((a, b) => b.number.localeCompare(a.number)) : [];
  const [reason, setReason] = useState(lead?.lostReason ?? "");

  return (
    <Shell title={lead ? lead.name : "New lead"} sub={lead ? `${lead.client} · added ${lead.createdOn}` : "A job you are chasing. Quote it when you are ready."} onClose={onClose}>
      {lead && (
        <div className="mb-6 space-y-5">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">Stage</p>
            <Chips value={lead.stage} options={[...LEAD_STAGES]} onChange={(st) => setStage(lead, st)} label="Stage" />
            {lead.stage === "Lost" && (
              <div className="mt-3 flex gap-2">
                <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why was it lost? Price, timing, went elsewhere" className={field} />
                <button type="button" onClick={() => setStage(lead, "Lost", reason)} className={btnLight}>
                  Save reason
                </button>
              </div>
            )}
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Quotes</p>
              <button type="button" onClick={() => newQuote(lead)} className={`${btnLight} !px-3 !py-1.5 text-xs`}>
                New quote
              </button>
            </div>
            {mine.length === 0 ? (
              <p className="text-sm text-ink-soft">No quote yet.</p>
            ) : (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {mine.map((q) => (
                  <li key={q.id}>
                    <Link href={`/dashboard/quotes/${q.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-tint">
                      <span className="font-semibold">{q.number}</span>
                      <span className="text-ink-soft">rev {q.revision}</span>
                      <Pill tone={quoteTone(q.status)}>{q.status}</Pill>
                      <span className="ml-auto tabular-nums">{moneyShort(quoteTotals(q).total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {lead.stage === "Won" && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-tint px-4 py-3 text-sm">
              {lead.projectId ? (
                <>
                  <span>This job is now a project.</span>
                  <Link href={`/dashboard/projects/${lead.projectId}`} className="font-semibold underline">
                    Open the project
                  </Link>
                </>
              ) : (
                <>
                  <span>Won. Start the project with the client, address and job name filled in.</span>
                  <button type="button" onClick={() => makeProject(lead)} className={`${btnDark} !px-3 !py-1.5 text-xs`}>
                    Create project
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <form
        onSubmit={(e) => {
          const g = fd(e);
          const rec = {
            name: g("name"),
            client: g("client"),
            contact: g("contact"),
            phone: g("phone"),
            email: g("email"),
            address: g("address"),
            source: g("source") || "Other",
            value: Number(g("value")) || 0,
            owner: g("owner") || me.name,
            due: g("due"),
            notes: g("notes"),
          };
          if (lead) s.patch("leads", lead.id, rec, note(`updated ${rec.name}`, lead.stage));
          else s.add("leads", { ...rec, stage: "Lead", createdOn: todayISO() }, note(`added the lead ${rec.name}`, "Lead"));
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <Field label="Job" className="sm:col-span-2">
          <input name="name" required defaultValue={lead?.name} className={field} placeholder="Rear extension, 14 Bay Street" />
        </Field>
        <Field label="Client">
          <input name="client" required defaultValue={lead?.client} className={field} />
        </Field>
        <Field label="Contact person">
          <input name="contact" defaultValue={lead?.contact} className={field} />
        </Field>
        <Field label="Phone">
          <input name="phone" defaultValue={lead?.phone} className={field} />
        </Field>
        <Field label="Email">
          <input name="email" type="email" defaultValue={lead?.email} className={field} />
        </Field>
        <Field label="Site address" className="sm:col-span-2">
          <input name="address" defaultValue={lead?.address} className={field} />
        </Field>
        <Field label="Where it came from">
          <Select name="source" defaultValue={lead?.source ?? "Referral"} className={field}>
            {LEAD_SOURCES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </Field>
        <Field label="Expected value before GST ($)">
          <input name="value" type="number" min="0" step="1" defaultValue={lead?.value ?? ""} className={field} />
        </Field>
        <Field label="Owner">
          <input name="owner" defaultValue={lead?.owner ?? me.name} className={field} />
        </Field>
        <Field label="Follow up on">
          <input name="due" type="date" defaultValue={lead?.due} className={field} />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <textarea name="notes" rows={3} defaultValue={lead?.notes} className={field} />
        </Field>
        <div className="flex items-center justify-between gap-3 sm:col-span-2">
          {lead ? (
            <button
              type="button"
              onClick={() => {
                if (!window.confirm("Delete this lead and its quotes?")) return;
                mine.forEach((q) => s.remove("quotes", q.id));
                s.remove("leads", lead.id, note(`deleted the lead ${lead.name}`, "Deleted", lead.stage));
                onClose();
              }}
              className="text-xs font-semibold text-ink-soft underline hover:text-ink"
            >
              Delete lead
            </button>
          ) : (
            <span />
          )}
          <div className="w-full sm:w-auto">
            <Actions onClose={onClose} submit={lead ? "Save changes" : "Add lead"} />
          </div>
        </div>
      </form>
    </Shell>
  );
}
