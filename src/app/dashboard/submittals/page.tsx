"use client";

import { EditButton } from "@/components/app/EditRecord";
import { Fragment, useState } from "react";
import { Icon } from "@/components/Icons";
import { AttachField, AttachmentStrip } from "@/components/app/Attachments";
import { useScope } from "@/components/app/DemoStore";
import { ExportButtons } from "@/components/app/ExportButtons";
import { Actions, fd, ProjectField, Shell } from "@/components/app/forms";
import { btnDark, btnLight, Card, Chips, EmptyState, Field, field, PageHeading, Pill } from "@/components/app/ui";
import { addDays, me, type Submittal, type SubmittalStatus } from "@/lib/data";
import type { Attachment } from "@/lib/files";
import { fmtDate, todayISO } from "@/lib/format";
import { advance, isFinal, nextSteps, nextSubmittalNumber, submittalAge, submittalCourt, submittalLate, submittalReport } from "@/lib/submittals";

const FILTERS = ["With reviewer", "With sender", "Decided", "All"] as const;
const tone = (s: SubmittalStatus) => (s === "Approved" || s === "Approved as noted" ? "ok" : s === "Rejected" || s === "Revise and resubmit" ? "owed" : "neutral");

function Row({ r }: { r: Submittal }) {
  const s = useScope();
  const today = todayISO();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [due, setDue] = useState(addDays(7));
  const [files, setFiles] = useState<Attachment[]>([]);
  const court = submittalCourt(r);
  const late = submittalLate(r, today);
  const steps = nextSteps(r.status);
  const project = s.projects.find((p) => p.id === r.projectId)?.name ?? "";

  const move = (to: SubmittalStatus) => {
    const sending = to === "Submitted";
    const next = advance(r, to, me.name, note.trim(), today, sending ? due : undefined);
    s.patch("submittals", r.id, { status: next.status, revision: next.revision, due: next.due, history: next.history, ...(files.length ? { [sending ? "files" : "responseFiles"]: [...((sending ? r.files : r.responseFiles) ?? []), ...files] } : {}) }, { area: "Submittals", projectId: r.projectId, act: `${sending ? "sent" : "moved"} ${r.number} ${sending ? "for review" : "to"}${sending ? "" : ` ${to}`}`, from: r.status, to });
    setNote("");
    setFiles([]);
  };

  return (
    <Fragment>
      <tr onClick={() => setOpen(!open)} className="cursor-pointer border-b border-line align-top transition-colors hover:bg-tint/60">
        <td className="py-3.5 pl-5 pr-3 font-mono text-sm font-semibold">{r.number}{r.revision > 1 && <span className="ml-1 text-xs font-normal text-ink-soft">rev {r.revision}</span>}</td>
        <td className="px-3 py-3.5">
          <button type="button" aria-expanded={open} className="text-left font-semibold">{r.title}</button>
          <span className="block text-xs text-ink-soft">{r.spec}{s.all && ` · ${project}`}</span>
        </td>
        <td className="px-3 py-3.5"><Pill tone={tone(r.status)}>{r.status}</Pill></td>
        <td className="px-3 py-3.5 max-md:hidden">
          <span className="block text-sm">{court.who}</span>
          {court.side !== "none" && <span className="block text-xs text-ink-soft">{court.side === "reviewer" ? "to review" : "to send"}</span>}
        </td>
        <td className="whitespace-nowrap px-3 py-3.5 pr-5 text-sm max-sm:hidden">
          {isFinal(r.status) ? <span className="text-ink-soft">{submittalAge(r, today)} days</span> : <>{fmtDate(r.due)}{late > 0 && <span className="block text-xs font-semibold text-red-600">{late} days late</span>}</>}
        </td>
      </tr>
      {open && (
        <tr className="border-b border-line bg-bg">
          <td colSpan={5} className="px-5 py-4">
            <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
              <div>
                <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-ink-soft">History</p>
                <ol className="space-y-2.5 border-l border-line pl-4 text-sm">
                  {r.history.map((h, i) => (
                    <li key={i} className="relative">
                      <span className="absolute -left-[1.3rem] top-1.5 h-2 w-2 rounded-full bg-ink" />
                      <b>{h.status}</b> <span className="text-ink-soft">by {h.by}, {fmtDate(h.at)}</span>
                      {h.note && <p className="text-ink-soft">{h.note}</p>}
                    </li>
                  ))}
                </ol>
                <p className="mt-3 text-xs text-ink-soft">Prepared by {r.from}. Reviewer: {r.reviewer}.</p>
                <div className="mt-2"><AttachmentStrip files={[...(r.files ?? []), ...(r.responseFiles ?? [])]} /></div>
              </div>
              <div className="space-y-3">
                {steps.length > 0 ? (
                  <>
                    <Field label="Note"><textarea rows={2} className={field} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Comments, conditions or what was changed" /></Field>
                    {steps.includes("Submitted") && <Field label="Review by"><input type="date" className={field} value={due} onChange={(e) => setDue(e.target.value)} /></Field>}
                    <AttachField compact label="Attach a file" files={files} onChange={setFiles} />
                    <div className="flex flex-wrap gap-2">
                      {steps.map((to) => (
                        <button key={to} type="button" onClick={() => move(to)} className={to === "Submitted" || to === "Approved" ? btnDark : btnLight}>
                          {to === "Submitted" ? (r.status === "Draft" ? "Send for review" : "Resubmit") : to}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="rounded-xl bg-surface px-3.5 py-3 text-sm text-ink-soft">This one is decided: {r.status.toLowerCase()}.</p>
                )}
                <EditButton coll="submittals" record={r as never} area="Submittals" what={`submittal ${r.number}`} fields={[{ key: "title", label: "Title", type: "text", required: true, wide: true }, { key: "spec", label: "Specification section", type: "text" }, { key: "from", label: "Prepared by", type: "person", required: true }, { key: "reviewer", label: "Reviewer", type: "person", required: true }, { key: "due", label: "Review by", type: "date", required: true }]} />
<button type="button" onClick={() => window.confirm("Delete this submittal and its history?") && s.remove("submittals", r.id)} className="text-xs font-semibold text-ink-soft underline hover:text-ink">Delete submittal</button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export default function SubmittalsPage() {
  const s = useScope();
  const today = todayISO();
  const [f, setF] = useState<(typeof FILTERS)[number]>("With reviewer");
  const [adding, setAdding] = useState(false);
  const [files, setFiles] = useState<Attachment[]>([]);

  const list = s.submittalsIn
    .filter((r) => f === "All" || (f === "With reviewer" ? submittalCourt(r).side === "reviewer" : f === "With sender" ? submittalCourt(r).side === "sender" : isFinal(r.status)))
    .sort((a, b) => b.number.localeCompare(a.number));
  const withReviewer = s.submittalsIn.filter((r) => submittalCourt(r).side === "reviewer").length;
  const withSender = s.submittalsIn.filter((r) => submittalCourt(r).side === "sender").length;
  const late = s.submittalsIn.filter((r) => submittalLate(r, today) > 0).length;
  const report = () => submittalReport(list, { today, scope: s.scopeLabel, all: s.all, project: (id) => s.projects.find((p) => p.id === id)?.name ?? "" });

  return (
    <>
      <PageHeading
        title="Submittals"
        sub="Product data, samples and shop drawings sent to the designer for approval before they are ordered or built. See whose turn it is and what is late."
        actions={
          <>
            <ExportButtons build={report} name="submittal-register" disabled={!list.length} />
            <button type="button" onClick={() => setAdding(true)} className={btnDark}>
              <Icon name="plus" className="h-4 w-4" /> New submittal
            </button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-3 gap-3">
        {[
          ["With reviewers", withReviewer, "Waiting on a decision"],
          ["To send or fix", withSender, "Drafts and ones asked to revise"],
          ["Overdue", late, "Past the review-by date"],
        ].map(([k, n, note]) => (
          <div key={k as string} className="rounded-2xl border border-line bg-surface px-4 py-3.5">
            <p className="text-xs font-medium text-ink-soft">{k}</p>
            <p className={`mt-1 font-display text-2xl font-extrabold tabular-nums ${k === "Overdue" && n ? "text-accent" : ""}`}>{n}</p>
            <p className="mt-0.5 hidden text-xs text-ink-soft sm:block">{note}</p>
          </div>
        ))}
      </div>
      <Card>
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
          <Chips value={f} options={[...FILTERS]} onChange={setF} label="Show" />
          <span className="text-xs text-ink-soft">{list.length} submittal{list.length === 1 ? "" : "s"}</span>
        </div>
        {list.length === 0 ? (
          <EmptyState title="No submittals here." body="Raise one when a product, sample or shop drawing needs approving before it is ordered." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
                <tr>
                  <th scope="col" className="py-3 pl-5 pr-3 font-medium">No.</th>
                  <th scope="col" className="px-3 py-3 font-medium">Submittal</th>
                  <th scope="col" className="px-3 py-3 font-medium">Status</th>
                  <th scope="col" className="px-3 py-3 font-medium max-md:hidden">With</th>
                  <th scope="col" className="px-3 py-3 pr-5 font-medium max-sm:hidden">Review by</th>
                </tr>
              </thead>
              <tbody>{list.map((r) => <Row key={r.id} r={r} />)}</tbody>
            </table>
          </div>
        )}
      </Card>

      {adding && (
        <Shell title="New submittal" sub="What needs approving, who prepared it and who approves it." onClose={() => setAdding(false)}>
          <form
            onSubmit={(e) => {
              const g = fd(e);
              const projectId = g("projectId");
              const sendNow = g("sendNow") === "on";
              const status: SubmittalStatus = sendNow ? "Submitted" : "Draft";
              s.add("submittals", { projectId, number: nextSubmittalNumber(s.submittals, projectId), title: g("title"), spec: g("spec"), from: g("from"), reviewer: g("reviewer"), due: g("due"), status, raisedOn: today, revision: 1, history: [{ at: today, by: me.name, status, note: sendNow ? "Sent for review." : "Started as a draft." }], files }, { area: "Submittals", projectId, act: `raised the submittal ${g("title")}`, to: status });
              setFiles([]);
              setAdding(false);
            }}
            className="grid gap-4 sm:grid-cols-2"
          >
            <Field label="Title" className="sm:col-span-2"><input name="title" required className={field} placeholder="Reinforcement shop drawings, Level 3 slab" /></Field>
            <ProjectField />
            <Field label="Specification section"><input name="spec" className={field} placeholder="03 30 00 Concrete" /></Field>
            <Field label="Prepared by"><input name="from" required className={field} placeholder="Subcontractor or supplier" /></Field>
            <Field label="Approved by"><input name="reviewer" required className={field} placeholder="Architect or engineer" /></Field>
            <Field label="Review by"><input name="due" type="date" required defaultValue={addDays(10)} className={field} /></Field>
            <div className="sm:col-span-2"><AttachField label="Attach the drawings or data" files={files} onChange={setFiles} /></div>
            <label className="flex cursor-pointer items-center gap-2 text-sm sm:col-span-2"><input name="sendNow" type="checkbox" defaultChecked className="h-4 w-4 accent-[var(--accent)]" /> Send it for review now</label>
            <div className="sm:col-span-2"><Actions onClose={() => setAdding(false)} submit="Raise submittal" /></div>
          </form>
        </Shell>
      )}
    </>
  );
}
