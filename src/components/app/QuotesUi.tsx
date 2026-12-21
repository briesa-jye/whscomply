"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Select } from "@/components/app/Select";
import { useStore } from "@/components/app/DemoStore";
import { TradePrices } from "@/components/app/TenderUi";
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
  plannedFinish,
  PROJECT_TYPES,
  projectFromLead,
  quoteTotals,
  stageAfter,
  startGaps,
  validUntil,
  type Lead,
  type LeadStage,
  liveQuote,
  type Quote,
  type QuoteStatus,
} from "@/lib/quotes";
import { encodeShare, shareUrl, snapshot } from "@/lib/quote-share";
import { fmtDate } from "@/lib/format";

export const uid = () => Math.random().toString(36).slice(2, 9);

export const quoteTone = (s: QuoteStatus): Tone => (s === "Accepted" ? "green" : s === "Sent" ? "amber" : s === "Declined" ? "red" : "neutral");
export const stageTone = (s: LeadStage): Tone => (s === "Accepted" || s === "Job in progress" ? "green" : s === "Lost" ? "red" : s === "Quoted" ? "amber" : "neutral");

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

  const stageOf = (stage: LeadStage) => (stage === "Accepted" ? "Accepted" : "Job in progress");

  /**
   * Makes sure a won job is a real project, so it shows on the normal dashboard. Accepted jobs are projects that are
   * starting; jobs in progress are live. Returns the project's id, or "" when the person may not create projects.
   */
  const ensureProject = (lead: Lead, status: "Starting" | "Live", silent = false) => {
    const stage = stageOf(status === "Starting" ? "Accepted" : "Job in progress");
    if (lead.projectId && s.projects.some((p) => p.id === lead.projectId)) {
      const p = s.projects.find((x) => x.id === lead.projectId)!;
      if (p.status !== status) s.updateProject(p.id, { status }, "its status from the pipeline");
      return p.id;
    }
    const id = s.addProject({ ...projectFromLead(lead, me.name), status });
    if (!id) {
      if (!silent) window.alert("Only an Admin can create projects. Ask an Admin to move this job.");
      return "";
    }
    s.patch("leads", lead.id, { projectId: id }, note(`made a project from ${lead.name}`, stage));
    return id;
  };

  /** A quote the client has said yes to, whether they used the link, rang up or the builder dragged the card. */
  const acceptQuote = (q: Quote, by: string, how: "link" | "builder", opts?: { skipProject?: boolean }) => {
    s.patch(
      "quotes",
      q.id,
      { status: "Accepted", decidedOn: todayISO(), acceptedBy: by },
      note(how === "link" ? `the client accepted quote ${q.number} through the link` : `recorded quote ${q.number} as accepted`, "Accepted", q.status),
    );
    const lead = s.leads.find((l) => l.id === q.leadId);
    if (lead) {
      const next = stageAfter("Accepted", lead.stage);
      if (next !== lead.stage) s.patch("leads", lead.id, { stage: next });
      if (!opts?.skipProject && !lead.projectId) ensureProject(lead, "Starting", true);
    }
  };

  const markSent = (q: Quote) => {
    const today = todayISO();
    s.patch("quotes", q.id, { status: "Sent", sentOn: today, issuedOn: today }, note(`sent quote ${q.number}`, "Sent", "Draft"));
    const lead = s.leads.find((l) => l.id === q.leadId);
    if (lead) {
      const next = stageAfter("Sent", lead.stage);
      if (next !== lead.stage) s.patch("leads", lead.id, { stage: next });
    }
  };

  /** Moves a job to another stage. Returns false when it could not move, for example a live project can not go back to Lead. */
  const setStage = (lead: Lead, stage: LeadStage, reason?: string): boolean => {
    if (lead.stage === stage && reason === undefined) return true;
    const isProject = !!lead.projectId && s.projects.some((p) => p.id === lead.projectId);
    if (isProject && (stage === "Lead" || stage === "Quoted" || stage === "Lost")) {
      window.alert("This job is already a project. Close the project from its own page instead of moving it back.");
      return false;
    }
    if (stage === "Accepted" || stage === "Job in progress") {
      // moving a card to Accepted is the client saying yes by phone: the quote follows, and the project is created
      if (!ensureProject(lead, stage === "Accepted" ? "Starting" : "Live")) return false;
      const q = liveQuote(s.quotes, lead.id);
      if (stage === "Accepted" && q?.status === "Sent") acceptQuote(q, lead.contact || lead.client, "builder", { skipProject: true });
    }
    s.patch("leads", lead.id, { stage, ...(stage === "Lost" ? { lostReason: reason ?? lead.lostReason ?? "" } : {}) }, note(`moved ${lead.name}`, stage, lead.stage));
    return true;
  };

  const newQuote = (lead: Lead, lines?: Quote["lines"]) => {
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
        lines: lines ?? [newLine("Preliminaries", uid())],
        markupPct: 15,
        message: "",
        terms: DEFAULT_TERMS,
        exclusions: DEFAULT_EXCLUSIONS,
      },
      note(`started quote ${number} for ${lead.name}`, "Draft"),
    );
    router.push(`/dashboard/quotes/${id}`);
  };

  const makeProject = (lead: Lead) => {
    const id = ensureProject(lead, "Starting");
    if (!id) return;
    s.patch("leads", lead.id, { stage: "Accepted" }, note(`made a project from ${lead.name}`, "Accepted", lead.stage));
    router.push(`/dashboard/projects/${id}`);
  };

  return { s, setStage, newQuote, makeProject, acceptQuote, markSent, ensureProject };
}

const Heading = ({ children }: { children: React.ReactNode }) => <h3 className="mt-3 border-t border-line pt-5 text-xs font-semibold uppercase tracking-wide text-ink-soft first:mt-0 first:border-0 first:pt-0 sm:col-span-2">{children}</h3>;

/** The form for a new lead, or for changing one. Changing one also shows its stage, quotes and the project it became. */
export function LeadSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { s, setStage, newQuote, makeProject } = useSales();
  const lead = id ? s.leads.find((l) => l.id === id) : undefined;
  const mine = lead ? s.quotes.filter((q) => q.leadId === lead.id).sort((a, b) => b.number.localeCompare(a.number)) : [];
  const [reason, setReason] = useState(lead?.lostReason ?? "");
  const [kind, setKind] = useState<"Individual" | "Company">(lead?.clientType ?? "Individual");
  const won = lead?.stage === "Accepted" || lead?.stage === "Job in progress";
  const accepted = mine.find((q) => q.status === "Accepted");
  const gaps = lead && won ? startGaps(lead) : [];

  return (
    <Shell title={lead ? lead.name : "New lead"} sub={lead ? `${lead.client} · added ${fmtDate(lead.createdOn)}` : "Everything you need to know about the client and the job. Quote it when you are ready."} onClose={onClose}>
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
              <p className="text-sm text-ink-soft">No quote yet. Press New quote to price the job and send the client a link.</p>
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

          <TradePrices leadId={lead.id} />

          {won && (
            <div className="space-y-3 rounded-xl border border-line bg-tint px-4 py-3.5 text-sm">
              {accepted && (
                <p>
                  <span className="font-semibold">Accepted</span> by {accepted.acceptedBy || "the client"} on {fmtDate(accepted.decidedOn ?? lead.createdOn)}.
                </p>
              )}
              {lead.projectId ? (
                <p className="flex flex-wrap items-center gap-3">
                  <span>This job is now a project.</span>
                  <Link href={`/dashboard/projects/${lead.projectId}`} className="font-semibold underline">
                    Open the project
                  </Link>
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="min-w-0 flex-1">{gaps.length ? `Still to settle before starting: ${gaps.join(", ").toLowerCase()}. Fill them in below.` : "Ready to start. Create the project when you are."}</span>
                  <button type="button" onClick={() => makeProject(lead)} className={`${btnDark} !px-3 !py-1.5 text-xs`}>
                    Create project
                  </button>
                </div>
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
            clientType: kind,
            abn: kind === "Company" ? g("abn") : "",
            contact: g("contact"),
            phone: g("phone"),
            email: g("email"),
            address: g("address"),
            billingAddress: g("billingAddress"),
            projectType: g("projectType"),
            source: g("source") || "Other",
            value: Number(g("value")) || 0,
            owner: g("owner") || me.name,
            due: g("due"),
            notes: g("notes"),
            ...(won
              ? {
                  plannedStart: g("plannedStart"),
                  durationWeeks: Number(g("durationWeeks")) || 0,
                  manager: g("manager"),
                  contractSigned: g("contractSigned") === "on",
                  depositReceived: g("depositReceived") === "on",
                  startNotes: g("startNotes"),
                }
              : {}),
          };
          if (lead) {
            s.patch("leads", lead.id, rec, note(`updated ${rec.name}`, lead.stage));
            // the project follows the plan for its start
            if (won && lead.projectId && s.projects.some((p) => p.id === lead.projectId)) {
              const plan = rec as { plannedStart?: string; manager?: string };
              s.updateProject(lead.projectId, { ...(plan.plannedStart ? { start: plan.plannedStart } : {}), ...(plan.manager?.trim() ? { manager: plan.manager.trim() } : {}) }, "its start date and manager from the pipeline");
            }
          }
          else s.add("leads", { ...rec, stage: "Lead", createdOn: todayISO() }, note(`added the lead ${rec.name}`, "Lead"));
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <Heading>The client</Heading>
        <Field label="Client name">
          <input name="client" required defaultValue={lead?.client} className={field} placeholder="Priya and Daniel Shah, or a company" />
        </Field>
        <Field label="Client is">
          <Select value={kind} onChange={(e) => setKind(e.target.value as "Individual" | "Company")} className={field}>
            <option>Individual</option>
            <option>Company</option>
          </Select>
        </Field>
        <Field label="Contact person">
          <input name="contact" defaultValue={lead?.contact} className={field} />
        </Field>
        {kind === "Company" ? (
          <Field label="ABN">
            <input name="abn" defaultValue={lead?.abn} inputMode="numeric" className={field} placeholder="12 345 678 901" />
          </Field>
        ) : (
          <span className="max-sm:hidden" />
        )}
        <Field label="Phone">
          <input name="phone" defaultValue={lead?.phone} className={field} />
        </Field>
        <Field label="Email">
          <input name="email" type="email" defaultValue={lead?.email} className={field} />
        </Field>
        <Field label="Billing address (if not the site)" className="sm:col-span-2">
          <input name="billingAddress" defaultValue={lead?.billingAddress} className={field} />
        </Field>

        <Heading>The job</Heading>
        <Field label="Job" className="sm:col-span-2">
          <input name="name" required defaultValue={lead?.name} className={field} placeholder="Rear extension, 14 Bay Street" />
        </Field>
        <Field label="Type of work">
          <Select name="projectType" defaultValue={lead?.projectType ?? ""} className={field}>
            <option value="">Choose</option>
            {PROJECT_TYPES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </Field>
        <Field label="Expected value before GST ($)">
          <input name="value" type="number" min="0" step="1" defaultValue={lead?.value ?? ""} className={field} />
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
        <Field label="Owner">
          <input name="owner" defaultValue={lead?.owner ?? me.name} className={field} />
        </Field>
        <Field label="Follow up on">
          <input name="due" type="date" defaultValue={lead?.due} className={field} />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <textarea name="notes" rows={3} defaultValue={lead?.notes} className={field} />
        </Field>

        {won && (
          <>
            <Heading>Planning the start</Heading>
            <Field label="Estimated start">
              <input name="plannedStart" type="date" defaultValue={lead?.plannedStart} className={field} />
            </Field>
            <Field label="Estimated length (weeks)">
              <input name="durationWeeks" type="number" min="0" step="1" defaultValue={lead?.durationWeeks || ""} className={field} />
            </Field>
            <Field label="Project manager">
              <input name="manager" defaultValue={lead?.manager ?? me.name} className={field} />
            </Field>
            <Field label="Estimated finish">
              <input readOnly value={lead ? (plannedFinish(lead) ? fmtDate(plannedFinish(lead)) : "Set a start and length") : ""} className={`${field} bg-tint`} aria-label="Estimated finish" />
            </Field>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input name="contractSigned" type="checkbox" defaultChecked={lead?.contractSigned} className="h-4 w-4 accent-[var(--accent)]" /> Contract signed
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input name="depositReceived" type="checkbox" defaultChecked={lead?.depositReceived} className="h-4 w-4 accent-[var(--accent)]" /> Deposit received
            </label>
            <Field label="Notes for the start" className="sm:col-span-2">
              <textarea name="startNotes" rows={2} defaultValue={lead?.startNotes} className={field} placeholder="Access, neighbours, long-lead items, anything the site team needs" />
            </Field>
          </>
        )}

        <div className="flex items-center justify-between gap-3 sm:col-span-2">
          {lead ? (
            <button
              type="button"
              onClick={() => {
                if (!window.confirm("Delete this lead and its quotes?")) return;
                mine.forEach((q) => s.remove("quotes", q.id));
                s.tenders.filter((x) => x.leadId === lead.id).forEach((x) => s.remove("tenders", x.id));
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

/** The link to send the client, with ways to send it. Opening it marks nothing; the quote is already marked as sent. */
export function ShareSheet({ q, onClose }: { q: Quote; onClose: () => void }) {
  const s = useStore();
  const lead = s.leads.find((l) => l.id === q.leadId);
  const c = s.settings.company;
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState<"" | "link" | "tidy">("");

  useEffect(() => {
    let live = true;
    encodeShare(snapshot(q, lead, { name: c.name, abn: c.abn, email: c.email, phone: c.phone })).then((code) => live && setUrl(shareUrl(window.location.origin, code)));
    return () => {
      live = false;
    };
  }, [q, lead, c.name, c.abn, c.email, c.phone]);

  const flash = (what: "link" | "tidy") => {
    setCopied(what);
    window.setTimeout(() => setCopied(""), 2000);
  };
  const linkText = `View and accept quote ${q.number} from ${c.name}`;

  /** Pastes into an email or message as one short clickable line. Apps that only take plain text get the full link. */
  const copyTidy = async () => {
    const a = document.createElement("a");
    a.href = url;
    a.textContent = linkText;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([a.outerHTML], { type: "text/html" }), "text/plain": new Blob([url], { type: "text/plain" }) })]);
    } catch {
      await navigator.clipboard?.writeText(url);
    }
    flash("tidy");
  };

  const subject = `Quote ${q.number} for ${q.title}`;
  const body = `Hi ${lead?.contact || lead?.client || ""},\n\nHere is your quote from ${c.name}. You can read it and accept it online:\n\n${url}\n\nIt holds until ${fmtDate(validUntil(q))}. Call or reply if you have any questions.\n\nKind regards\n${me.name}\n${c.name}`;
  const mail = `mailto:${lead?.email ?? ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <Shell title="Send the quote" sub={`${q.number} for ${lead?.client ?? "the client"}. They get a page they can read and accept.`} onClose={onClose}>
      <div className="space-y-5">
        <Field label="Link for the client">
          <div className="flex gap-2">
            <input readOnly value={url || "Preparing the link"} onFocus={(e) => e.currentTarget.select()} className={`${field} min-w-0 flex-1 font-mono text-xs`} aria-label="Quote link" />
            <button
              type="button"
              disabled={!url}
              onClick={() => {
                void navigator.clipboard?.writeText(url);
                flash("link");
              }}
              className={`${btnDark} disabled:opacity-40`}
            >
              {copied === "link" ? "Copied" : "Copy link"}
            </button>
          </div>
        </Field>
        <div className="rounded-xl border border-line px-4 py-3">
          <p className="text-sm text-ink-soft">Sending your own email? Copy it as a short line that pastes in like this:</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-semibold underline underline-offset-2">{linkText}</span>
            <button type="button" disabled={!url} onClick={copyTidy} className={`${btnLight} disabled:opacity-40`}>
              {copied === "tidy" ? "Copied" : "Copy as short link"}
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={url ? mail : undefined} aria-disabled={!url} className={`${btnLight} ${url ? "" : "pointer-events-none opacity-40"}`}>
            Email it to {lead?.email ? lead.email : "the client"}
          </a>
          <a href={url || undefined} target="_blank" rel="noreferrer" aria-disabled={!url} className={`${btnLight} ${url ? "" : "pointer-events-none opacity-40"}`}>
            Preview what the client sees
          </a>
        </div>
        <ul className="space-y-1.5 rounded-xl border border-line bg-tint px-4 py-3 text-sm text-ink-soft">
          <li>The client sees prices with your margin built in, never your costs.</li>
          <li>When they press Accept, the job moves to Accepted. If they ring instead, drag the card there yourself.</li>
          <li>Demo: acceptance reaches your pipeline when the link is opened in this browser. Once your backend is connected it works from any device.</li>
        </ul>
        <div className="flex justify-end">
          <button type="button" onClick={onClose} className={btnLight}>
            Done
          </button>
        </div>
      </div>
    </Shell>
  );
}
