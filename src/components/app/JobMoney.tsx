"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useStore } from "@/components/app/DemoStore";
import { Modal } from "@/components/app/Modal";
import { btnDark, btnLight, Card, CardHead, EmptyState, Field, field, Pill, Progress, Segmented, type Tone } from "@/components/app/ui";
import { me, type Project } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import { download, fileSafe } from "@/lib/iso/markdown";
import {
  claimDocument, claimProblems, claimTotals, DEFAULT_BUDGET, isClaimed, isOverdue, itemForecast, itemsFromQuote, issued, jobFigures, newClaim, nextVariationNumber,
  owingOn, recordPayment, refreshDraft, retentionFor, sendClaim, variationDocument, withGst,
  type BudgetItem, type Claim, type DocParties, type JobBudget, type Variation,
} from "@/lib/job-money";
import { liveQuote, money, moneyShort } from "@/lib/quotes";
import { canDo } from "@/lib/roles";

const VIEWS = [{ value: "budget", label: "Budget" }, { value: "variations", label: "Variations" }, { value: "claims", label: "Progress claims" }] as const;
type View = (typeof VIEWS)[number]["value"];

const VAR_TONE: Record<Variation["status"], Tone> = { Draft: "neutral", Sent: "amber", Approved: "green", Rejected: "red" };
const small = `${btnLight} !px-3 !py-1.5 text-xs`;
const signed = (n: number) => (n < 0 ? `-${moneyShort(-n)}` : moneyShort(n));
const th = "px-3 py-2 text-right font-semibold first:pl-5 first:text-left last:pr-5";
const td = "px-3 py-3 text-right tabular-nums first:pl-5 first:text-left last:pr-5";
const uid = () => Math.random().toString(36).slice(2, 9);

function Figure({ label, value, note, warn }: { label: string; value: string; note: string; warn?: boolean }) {
  return (
    <div className="bg-surface px-5 py-4">
      <p className="text-xs font-medium text-ink-soft">{label}</p>
      <p className="mt-1.5 font-display text-2xl font-extrabold tracking-tight tabular-nums">{value}</p>
      <p className={`mt-1 flex items-center gap-1.5 text-xs ${warn ? "font-semibold text-ink" : "text-ink-soft"}`}>
        {warn && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-600" />}
        {note}
      </p>
    </div>
  );
}

const Band = ({ children }: { children: React.ReactNode }) => <div className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">{children}</div>;

const Problems = ({ list }: { list: string[] }) =>
  list.length === 0 ? null : (
    <ul role="alert" className="mt-4 list-disc rounded-xl border border-accent bg-accent/10 py-3 pl-8 pr-4 text-sm">
      {list.map((x) => <li key={x}>{x}</li>)}
    </ul>
  );

/** A project's money: budget, variations and progress claims. */
export function JobMoney({ project, readOnly }: { project: Project; readOnly: boolean }) {
  const s = useStore();
  const [view, setView] = useState<View>("budget");
  const [setup, setSetup] = useState(false);
  const budget = s.jobBudgets.find((b) => b.projectId === project.id);
  const variations = s.variations.filter((v) => v.projectId === project.id);
  const claims = s.claims.filter((c) => c.projectId === project.id);
  const lead = s.leads.find((l) => l.projectId === project.id);
  const quote = lead && liveQuote(s.quotes, lead.id);
  const won = quote?.status === "Accepted" ? quote : undefined;
  const today = todayISO();
  const note = (act: string, to = "Saved") => ({ area: "Projects" as const, projectId: project.id, act, to });
  const parties: DocParties = { company: s.settings.company.name, abn: s.settings.company.abn, client: project.client, project: project.name, address: project.address };

  const create = (items: BudgetItem[]) => s.add("jobBudgets", { ...DEFAULT_BUDGET, projectId: project.id, items }, note(`set up the budget for ${project.name}`));

  if (!budget)
    return (
      <Card>
        <EmptyState
          title="No budget on this job yet."
          body={won ? `Start from accepted quote ${won.number}: each section becomes part of the contract, with its cost as the budget.` : "Add the parts of the contract and what each should cost you. Variations and progress claims work from these."}
          action={
            !readOnly && (
              <div className="flex flex-wrap justify-center gap-2">
                {won && <button type="button" className={btnDark} onClick={() => create(itemsFromQuote(won, () => `bi-${uid()}`))}>Use quote {won.number}</button>}
                <button type="button" className={won ? btnLight : btnDark} onClick={() => setSetup(true)}>Enter it by hand</button>
              </div>
            )
          }
        />
        {setup && <BudgetForm onClose={() => setSetup(false)} title={project.name} start={{ ...DEFAULT_BUDGET }} locked={[]} onSave={(b) => s.add("jobBudgets", { ...b, projectId: project.id }, note(`set up the budget for ${project.name}`))} />}
      </Card>
    );

  const f = jobFigures(budget, variations, claims, today);
  const overForecast = f.forecast > f.budget;

  return (
    <>
      <Band>
        <Figure label="Contract with variations" value={moneyShort(f.revised)} note={f.variations ? `${moneyShort(f.contract)} contract, ${signed(f.variations)} approved` : "No approved variations"} />
        <Figure label="Expected margin" value={signed(f.margin)} note={overForecast ? `${f.marginPct}%, costs ${moneyShort(f.forecast - f.budget)} over budget` : `${f.marginPct}% on budget`} warn={overForecast} />
        <Figure label="Claimed to date" value={moneyShort(f.claimed)} note={`${moneyShort(f.unclaimed)} still to claim, ${moneyShort(f.retention)} retained`} />
        <Figure label="Owed to you, inc. GST" value={moneyShort(f.owing)} note={f.overdue ? `${moneyShort(f.overdue)} overdue` : `${moneyShort(f.paid)} received`} warn={f.overdue > 0} />
      </Band>
      <p className="mt-2 text-xs text-ink-soft">Amounts are before GST unless marked.{f.pending ? ` ${signed(f.pending)} of variations are waiting on the client.` : ""}</p>

      <div className="my-5">
        <Segmented value={view} options={VIEWS.map((v) => ({ ...v, count: v.value === "variations" ? variations.length : v.value === "claims" ? claims.length : undefined }))} onChange={setView} label="Job money" />
      </div>

      {view === "budget" ? (
        <BudgetView budget={budget} variations={variations} claims={claims} readOnly={readOnly} name={project.name} />
      ) : view === "variations" ? (
        <Variations project={project} variations={variations} claims={claims} readOnly={readOnly} parties={parties} />
      ) : (
        <Claims project={project} budget={budget} variations={variations} claims={claims} readOnly={readOnly} parties={parties} />
      )}
    </>
  );
}

function BudgetView({ budget, variations, claims, readOnly, name }: { budget: JobBudget; variations: Variation[]; claims: Claim[]; readOnly: boolean; name: string }) {
  const s = useStore();
  const [editing, setEditing] = useState(false);
  const approved = variations.filter((v) => v.status === "Approved");
  const rows = [...budget.items, ...approved.map((v) => ({ id: v.id, name: `${v.number} ${v.title}`, value: v.price, budget: v.cost, spent: 0, forecast: v.cost }))];
  const total = (k: "value" | "budget" | "spent") => rows.reduce((n, r) => n + r[k], 0);
  const forecast = rows.reduce((n, r) => n + itemForecast(r), 0);
  // a part that has been claimed against cannot be removed, or the next claim would lose it
  const locked = issued(claims).flatMap((c) => c.lines.filter((l) => l.pct > 0).map((l) => l.refId));

  return (
    <Card>
      <CardHead title="Budget" sub="What each part is worth, what it should cost and what it has cost so far" right={!readOnly && <button type="button" className={small} onClick={() => setEditing(true)}>Edit budget</button>} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="text-xs text-ink-soft">
            <tr><th className={th}>Part of the job</th><th className={th}>Contract</th><th className={th}>Cost budget</th><th className={th}>Spent</th><th className={th}>Expected cost</th><th className={th}>Left</th></tr>
          </thead>
          <tbody className="divide-y divide-line border-t border-line">
            {rows.map((r) => {
              const cost = itemForecast(r);
              const left = r.budget - cost;
              return (
                <tr key={r.id}>
                  <td className={td}>
                    <span className="font-semibold">{r.name}</span>
                    <span className="mt-1.5 block max-w-[14rem]"><Progress pct={r.budget ? Math.min(100, Math.round((r.spent / r.budget) * 100)) : 0} tone={r.spent > r.budget ? "accent" : "ink"} /></span>
                  </td>
                  <td className={td}>{signed(r.value)}</td>
                  <td className={td}>{signed(r.budget)}</td>
                  <td className={td}>{signed(r.spent)}</td>
                  <td className={td}>{signed(cost)}</td>
                  <td className={`${td} ${left < 0 ? "font-bold text-red-700 dark:text-red-400" : ""}`}>{signed(left)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t border-line bg-tint/50 font-bold">
            <tr><td className={td}>Total</td><td className={td}>{signed(total("value"))}</td><td className={td}>{signed(total("budget"))}</td><td className={td}>{signed(total("spent"))}</td><td className={td}>{signed(forecast)}</td><td className={td}>{signed(total("budget") - forecast)}</td></tr>
          </tfoot>
        </table>
      </div>
      {editing && <BudgetForm onClose={() => setEditing(false)} title={name} start={budget} locked={locked} onSave={(b) => s.patch("jobBudgets", budget.id, b, { area: "Projects", projectId: budget.projectId, act: `changed the budget for ${name}`, to: "Saved" })} />}
    </Card>
  );
}

type BudgetDraft = Omit<JobBudget, "id" | "projectId">;

function BudgetForm({ start, locked, title, onSave, onClose }: { start: BudgetDraft; locked: string[]; title: string; onSave: (b: BudgetDraft) => void; onClose: () => void }) {
  const blank = (): BudgetItem => ({ id: `bi-${uid()}`, name: "", value: 0, budget: 0, spent: 0 });
  const [d, setD] = useState<BudgetDraft>(() => ({
    items: start.items.length ? start.items : [blank()],
    retentionPct: start.retentionPct, retentionCapPct: start.retentionCapPct, paymentDays: start.paymentDays, claimNote: start.claimNote,
  }));
  const [problems, setProblems] = useState<string[]>([]);
  const set = (id: string, patch: Partial<BudgetItem>) => setD((x) => ({ ...x, items: x.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
  const amount = (i: BudgetItem, k: "value" | "budget" | "spent", label: string) => (
    <Field label={label}><input type="number" min={0} step="0.01" inputMode="decimal" className={field} value={i[k] || ""} onChange={(e) => set(i.id, { [k]: Number(e.target.value) })} /></Field>
  );

  const save = (e: FormEvent) => {
    e.preventDefault();
    const items = d.items.filter((i) => i.name.trim() || i.value || i.budget || i.spent).map((i) => ({ ...i, name: i.name.trim() }));
    const bad = !items.length ? ["Add at least one part of the job."]
      : items.some((i) => !i.name) ? ["Give every part a name."]
      : items.some((i) => i.value < 0 || i.budget < 0 || i.spent < 0 || (i.forecast ?? 0) < 0) ? ["Amounts cannot be negative. Use a variation for a credit."] : [];
    if (bad.length) return setProblems(bad);
    onSave({ ...d, items });
    onClose();
  };

  return (
    <Modal title="Budget" sub={title} onClose={onClose} wide>
      <form onSubmit={save} noValidate>
        <ul className="space-y-3">
          {d.items.map((i, n) => (
            <li key={i.id} className="rounded-xl border border-line p-3">
              <div className="flex items-end gap-2">
                <Field label={`Part ${n + 1}`} className="flex-1"><input className={field} value={i.name} placeholder="For example, Concrete and structure" onChange={(e) => set(i.id, { name: e.target.value })} /></Field>
                {!locked.includes(i.id) && <button type="button" className={small} onClick={() => setD((x) => ({ ...x, items: x.items.filter((y) => y.id !== i.id) }))}>Remove</button>}
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-4">
                {amount(i, "value", "Contract price")}
                {amount(i, "budget", "Cost budget")}
                {amount(i, "spent", "Spent so far")}
                <Field label="Expected cost" hint="if different"><input type="number" min={0} step="0.01" className={field} value={i.forecast ?? ""} onChange={(e) => set(i.id, { forecast: e.target.value === "" ? undefined : Number(e.target.value) })} /></Field>
              </div>
            </li>
          ))}
        </ul>
        <button type="button" className={`${small} mt-3`} onClick={() => setD((x) => ({ ...x, items: [...x.items, blank()] }))}>Add a part</button>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Field label="Retention %" hint="of each claim"><input type="number" min={0} max={100} step="0.1" className={field} value={d.retentionPct} onChange={(e) => setD({ ...d, retentionPct: Number(e.target.value) })} /></Field>
          <Field label="Retention limit %" hint="of contract"><input type="number" min={0} max={100} step="0.1" className={field} value={d.retentionCapPct} onChange={(e) => setD({ ...d, retentionCapPct: Number(e.target.value) })} /></Field>
          <Field label="Days to pay"><input type="number" min={0} className={field} value={d.paymentDays} onChange={(e) => setD({ ...d, paymentDays: Number(e.target.value) })} /></Field>
        </div>
        <Field label="Wording on every claim" hint="optional" className="mt-3">
          <textarea rows={2} className={field} value={d.claimNote} onChange={(e) => setD({ ...d, claimNote: e.target.value })} />
        </Field>
        <p className="mt-1 text-xs text-ink-soft">Security of payment laws differ between states. Ask your lawyer what a claim must say, and check retention limits for home building work.</p>
        <Problems list={problems} />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className={btnLight} onClick={onClose}>Cancel</button>
          <button type="submit" className={btnDark}>Save budget</button>
        </div>
      </form>
    </Modal>
  );
}

function Variations({ project, variations, claims, readOnly, parties }: { project: Project; variations: Variation[]; claims: Claim[]; readOnly: boolean; parties: DocParties }) {
  const s = useStore();
  const [open, setOpen] = useState<Variation | "new" | null>(null);
  const [approving, setApproving] = useState<Variation | null>(null);
  const today = todayISO();
  const change = (v: Variation, patch: Partial<Variation>, act: string) => s.patch("variations", v.id, patch, { area: "Projects", projectId: project.id, act: `${act} variation ${v.number} on ${project.name}`, from: v.status, to: patch.status ?? v.status });
  const list = [...variations].sort((a, b) => b.number.localeCompare(a.number, undefined, { numeric: true }));

  return (
    <Card>
      <CardHead title="Variations" sub="Changes to the contract. Only approved ones count, and can be claimed." right={!readOnly && <button type="button" className={`${btnDark} !px-3 !py-1.5 text-xs`} onClick={() => setOpen("new")}>New variation</button>} />
      {list.length === 0 ? (
        <EmptyState title="No variations." body="Record extra or changed work here before it starts." />
      ) : (
        <ul className="divide-y divide-line">
          {list.map((v) => {
            const fixed = isClaimed(v, claims);
            return (
              <li key={v.id} className="px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="text-sm font-semibold"><span className="tabular-nums text-ink-soft">{v.number}</span> {v.title}</p>
                    {v.description && <p className="mt-0.5 text-xs text-ink-soft">{v.description}</p>}
                    <p className="mt-1.5 text-xs text-ink-soft">
                      {v.status === "Approved" ? `Approved by ${v.approvedBy} on ${fmtDate(v.decidedOn!)}` : v.status === "Sent" ? `With the client since ${fmtDate(v.sentOn!)}` : `Raised ${fmtDate(v.createdOn)}`}
                      {v.days ? ` · ${v.days} extra day${v.days === 1 ? "" : "s"}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="mb-1 font-display text-lg font-extrabold tabular-nums">{signed(v.price)}</p>
                    <Pill tone={VAR_TONE[v.status]}>{v.status === "Sent" ? "Waiting" : v.status}</Pill>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={small} onClick={() => download(`${fileSafe(`variation ${v.number} ${project.name}`)}.html`, "text/html", variationDocument(v, parties))}>Download</button>
                  {!readOnly && (v.status === "Draft" || v.status === "Rejected") && (
                    <>
                      <button type="button" className={small} onClick={() => setOpen(v)}>Edit</button>
                      <button type="button" className={small} onClick={() => change(v, { status: "Sent", sentOn: today }, "sent the client")}>Mark as sent</button>
                      <button type="button" className={small} onClick={() => window.confirm(`Delete ${v.number}?`) && s.remove("variations", v.id, { area: "Projects", projectId: project.id, act: `deleted variation ${v.number} on ${project.name}`, to: "Deleted" })}>Delete</button>
                    </>
                  )}
                  {!readOnly && v.status === "Sent" && (
                    <>
                      <button type="button" className={`${btnDark} !px-3 !py-1.5 text-xs`} onClick={() => setApproving(v)}>Record approval</button>
                      <button type="button" className={small} onClick={() => change(v, { status: "Rejected", decidedOn: today }, "recorded as declined")}>Declined</button>
                      <button type="button" className={small} onClick={() => change(v, { status: "Draft" }, "took back")}>Back to draft</button>
                    </>
                  )}
                  {!readOnly && v.status === "Approved" && !fixed && <button type="button" className={small} onClick={() => change(v, { status: "Draft", approvedBy: undefined, decidedOn: undefined }, "removed the approval of")}>Undo approval</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {open && <VariationForm project={project} current={open === "new" ? undefined : open} number={nextVariationNumber(variations)} onClose={() => setOpen(null)} />}
      {approving && <Approval v={approving} client={project.client} onClose={() => setApproving(null)} onSave={(approvedBy, decidedOn) => change(approving, { status: "Approved", approvedBy, decidedOn }, "recorded approval of")} />}
    </Card>
  );
}

function VariationForm({ project, current, number, onClose }: { project: Project; current?: Variation; number: string; onClose: () => void }) {
  const s = useStore();
  const [title, setTitle] = useState(current?.title ?? "");
  const [description, setDescription] = useState(current?.description ?? "");
  const [cost, setCost] = useState(current ? String(current.cost) : "");
  const [price, setPrice] = useState(current ? String(current.price) : "");
  const [days, setDays] = useState(String(current?.days ?? 0));
  const [problems, setProblems] = useState<string[]>([]);

  const save = (e: FormEvent) => {
    e.preventDefault();
    const bad = [!title.trim() && "Give the variation a title.", (price === "" || !Number.isFinite(Number(price))) && "Enter the price to the client. Use a minus for a credit."].filter((x): x is string => !!x);
    if (bad.length) return setProblems(bad);
    const rec = { title: title.trim(), description: description.trim(), cost: Number(cost) || 0, price: Number(price), days: Math.max(0, Math.round(Number(days) || 0)), status: "Draft" as const };
    const note = { area: "Projects" as const, projectId: project.id, act: `${current ? "changed" : "raised"} variation ${current?.number ?? number} on ${project.name}`, to: "Draft" };
    if (current) s.patch("variations", current.id, rec, note);
    else s.add("variations", { ...rec, projectId: project.id, number, createdOn: todayISO() }, note);
    onClose();
  };

  return (
    <Modal title={current ? `Edit ${current.number}` : `New variation ${number}`} sub={project.name} onClose={onClose}>
      <form onSubmit={save} noValidate className="space-y-3">
        <Field label="Title"><input className={field} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="What is changing, and why"><textarea rows={3} className={field} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Your cost" hint="before GST"><input type="number" step="0.01" className={field} value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
          <Field label="Price to client" hint="before GST"><input type="number" step="0.01" className={field} value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
          <Field label="Extra days"><input type="number" min={0} className={field} value={days} onChange={(e) => setDays(e.target.value)} /></Field>
        </div>
        {price !== "" && <p className="text-xs text-ink-soft">Client pays {money(withGst(Number(price) || 0))} including GST. Your margin is {money((Number(price) || 0) - (Number(cost) || 0))}.</p>}
        <Problems list={problems} />
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btnLight} onClick={onClose}>Cancel</button>
          <button type="submit" className={btnDark}>Save variation</button>
        </div>
      </form>
    </Modal>
  );
}

function Approval({ v, client, onSave, onClose }: { v: Variation; client: string; onSave: (by: string, on: string) => void; onClose: () => void }) {
  const [by, setBy] = useState("");
  const [on, setOn] = useState(todayISO());
  return (
    <Modal title={`Record approval of ${v.number}`} sub={`${v.title}, ${money(withGst(v.price))} including GST`} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!by.trim() || !on) return;
          onSave(by.trim(), on);
          onClose();
        }}
      >
        <Field label="Who at the client approved it" hint={client || undefined}><input required className={field} value={by} onChange={(e) => setBy(e.target.value)} /></Field>
        <Field label="Date approved"><input required type="date" className={field} value={on} onChange={(e) => setOn(e.target.value)} /></Field>
        <p className="text-xs text-ink-soft">Keep their email or signed copy. This records who approved it, entered by {me.name}.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className={btnLight} onClick={onClose}>Cancel</button>
          <button type="submit" className={btnDark}>Record approval</button>
        </div>
      </form>
    </Modal>
  );
}

function Claims({ project, budget, variations, claims, readOnly, parties }: { project: Project; budget: JobBudget; variations: Variation[]; claims: Claim[]; readOnly: boolean; parties: DocParties }) {
  const s = useStore();
  const [editing, setEditing] = useState<Claim | null>(null);
  const [paying, setPaying] = useState<Claim | null>(null);
  const today = todayISO();
  const draft = claims.find((c) => c.status === "Draft");
  const last = issued(claims).at(-1);
  const list = [...claims].sort((a, b) => b.number.localeCompare(a.number, undefined, { numeric: true }));
  const note = (act: string, to = "Saved") => ({ area: "Projects" as const, projectId: project.id, act, to });
  const open = (c: Claim) => setEditing(refreshDraft(c, budget, variations, claims));
  const start = () => {
    const rec = newClaim(project.id, budget, variations, claims, today);
    const id = s.add("claims", rec, note(`started progress claim ${rec.number} on ${project.name}`));
    setEditing({ ...rec, id });
  };

  return (
    <Card>
      <CardHead title="Progress claims" sub="Claim the share of each part that is complete" right={!readOnly && !draft && <button type="button" className={`${btnDark} !px-3 !py-1.5 text-xs`} onClick={start}>New claim</button>} />
      {list.length === 0 ? (
        <EmptyState title="Nothing claimed yet." body="Start a claim and enter how complete each part is." />
      ) : (
        <ul className="divide-y divide-line">
          {list.map((c) => {
            const t = claimTotals(c.status === "Draft" ? refreshDraft(c, budget, variations, claims) : c);
            const late = isOverdue(c, today);
            return (
              <li key={c.id} className="px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">{c.number}</p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {c.status === "Draft" ? "Not sent" : c.status === "Paid" ? `Paid ${fmtDate(c.paidOn!)}` : `Due ${fmtDate(c.dueOn!)}${c.paid ? `, ${money(c.paid)} received` : ""}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="mb-1 font-display text-lg font-extrabold tabular-nums">{money(t.total)}</p>
                    <Pill tone={c.status === "Paid" ? "green" : late ? "red" : c.status === "Sent" ? "amber" : "neutral"}>{late ? "Overdue" : c.status === "Sent" ? "Awaiting payment" : c.status}</Pill>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={small} onClick={() => download(`${fileSafe(`claim ${c.number} ${project.name}`)}.html`, "text/html", claimDocument(c.status === "Draft" ? refreshDraft(c, budget, variations, claims) : c, budget, parties))}>Download</button>
                  {!readOnly && c.status === "Draft" && (
                    <>
                      <button type="button" className={`${btnDark} !px-3 !py-1.5 text-xs`} onClick={() => open(c)}>Continue</button>
                      <button type="button" className={small} onClick={() => window.confirm(`Delete draft ${c.number}?`) && s.remove("claims", c.id, note(`deleted draft claim ${c.number} on ${project.name}`))}>Delete</button>
                    </>
                  )}
                  {c.status === "Sent" && owingOn(c) > 0 && <button type="button" className={small} onClick={() => setPaying(c)}>Record payment</button>}
                  {!readOnly && c.status === "Sent" && !c.paid && c.id === last?.id && !draft && (
                    <button type="button" className={small} onClick={() => s.patch("claims", c.id, { status: "Draft", sentOn: undefined, dueOn: undefined }, note(`took back claim ${c.number} on ${project.name}`))}>Back to draft</button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing && <ClaimForm start={editing} budget={budget} variations={variations} claims={claims} project={project} onClose={() => setEditing(null)} />}
      {paying && (
        <Payment
          claim={paying}
          onClose={() => setPaying(null)}
          onSave={(amount, on) => s.patch("claims", paying.id, recordPayment(paying, amount, on), note(`recorded ${money(amount)} received on claim ${paying.number}, ${project.name}`))}
        />
      )}
    </Card>
  );
}

function ClaimForm({ start, budget, variations, claims, project, onClose }: { start: Claim; budget: JobBudget; variations: Variation[]; claims: Claim[]; project: Project; onClose: () => void }) {
  const s = useStore();
  const [c, setC] = useState(start);
  const [problems, setProblems] = useState<string[]>([]);
  const revised = jobFigures(budget, variations, claims, todayISO()).revised;
  const before = issued(claims.filter((x) => x.id !== start.id)).at(-1);
  const t = claimTotals(c);
  const setPct = (refId: string, pct: number) =>
    setC((x) => {
      const lines = x.lines.map((l) => (l.refId === refId ? { ...l, pct } : l));
      const gross = claimTotals({ lines, retention: 0, previous: 0 }).gross;
      return { ...x, lines, retention: retentionFor(budget, gross, revised) };
    });
  const save = (send: boolean) => {
    if (send) {
      const bad = claimProblems(c, claims);
      if (bad.length) return setProblems(bad);
    }
    const { id, ...rest } = c;
    s.patch("claims", id, send ? { ...rest, ...sendClaim(c, budget, todayISO()) } : rest, { area: "Projects", projectId: project.id, act: `${send ? "issued" : "saved"} progress claim ${c.number} on ${project.name}`, to: send ? "Sent" : "Draft" });
    onClose();
  };
  const row = (label: string, value: number, strong = false) => (
    <div className={`flex justify-between gap-4 ${strong ? "border-t border-line pt-2 text-base font-extrabold" : ""}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value < 0 ? `-${money(-value)}` : money(value)}</dd>
    </div>
  );

  return (
    <Modal title={`Progress claim ${c.number}`} sub={project.name} onClose={onClose} wide>
      <Field label="Claim date" className="max-w-[14rem]"><input type="date" className={field} value={c.date} onChange={(e) => setC({ ...c, date: e.target.value })} /></Field>
      <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
        {c.lines.map((l) => {
          const was = before?.lines.find((x) => x.refId === l.refId)?.pct ?? 0;
          return (
            <li key={l.refId} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1 basis-48">
                <p className="text-sm font-semibold">{l.name}</p>
                <p className="text-xs text-ink-soft">{signed(l.value)} · {was}% claimed before</p>
              </div>
              <label className="flex items-center gap-2 text-xs text-ink-soft">
                <input type="number" min={was} max={100} step="1" aria-label={`${l.name}, percent complete`} className={`${field} !mt-0 w-24 text-right tabular-nums`} value={l.pct} onChange={(e) => setPct(l.refId, Number(e.target.value))} />
                % done
              </label>
              <p className="w-28 text-right text-sm font-semibold tabular-nums">{signed((l.value * l.pct) / 100)}</p>
            </li>
          );
        })}
      </ul>
      <Field label="Retention held after this claim" hint="lower it to release retention" className="mt-4 max-w-[18rem]">
        <input type="number" min={0} step="0.01" className={field} value={c.retention} onChange={(e) => setC({ ...c, retention: Number(e.target.value) })} />
      </Field>
      <dl className="mt-4 space-y-1.5 rounded-xl bg-tint/60 p-4 text-sm">
        {row("Work to date", t.gross)}
        {row("Less retention held", -t.retention)}
        {row("Less previously claimed", -t.previous)}
        {row("This claim before GST", t.exGst)}
        {row("GST", t.gst)}
        {row("Amount payable", t.total, true)}
      </dl>
      <Problems list={problems} />
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className={btnLight} onClick={() => save(false)}>Save draft</button>
        <button type="button" className={btnDark} onClick={() => save(true)}>Issue claim</button>
      </div>
      <p className="mt-2 text-right text-xs text-ink-soft">Issuing locks the figures and starts the {budget.paymentDays} days to pay. It does not send anything: download it and send it to your client.</p>
    </Modal>
  );
}

function Payment({ claim, onSave, onClose }: { claim: Claim; onSave: (amount: number, on: string) => void; onClose: () => void }) {
  const owing = owingOn(claim);
  const [amount, setAmount] = useState(String(owing));
  const [on, setOn] = useState(todayISO());
  return (
    <Modal title={`Payment received on ${claim.number}`} sub={`${money(owing)} owing, including GST`} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!(Number(amount) > 0) || !on) return;
          onSave(Number(amount), on);
          onClose();
        }}
      >
        <Field label="Amount received"><input required type="number" min={0.01} step="0.01" className={field} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Date received"><input required type="date" className={field} value={on} onChange={(e) => setOn(e.target.value)} /></Field>
        <div className="flex justify-end gap-2">
          <button type="button" className={btnLight} onClick={onClose}>Cancel</button>
          <button type="submit" className={btnDark}>Record payment</button>
        </div>
      </form>
    </Modal>
  );
}

/** Every live job's money in one list, on the quotes overview. */
export function JobMoneyOverview() {
  const s = useStore();
  if (!canDo(s.members, "approve")) return null;
  const today = todayISO();
  const rows = s.projects
    .filter((p) => !p.closedAt)
    .map((p) => {
      const b = s.jobBudgets.find((x) => x.projectId === p.id);
      return { p, f: b && jobFigures(b, s.variations.filter((v) => v.projectId === p.id), s.claims.filter((c) => c.projectId === p.id), today) };
    });
  if (!rows.length) return null;

  return (
    <Card className="mt-5">
      <CardHead title="Job money" sub="Variations and progress claims on your live jobs" />
      <ul className="divide-y divide-line">
        {rows.map(({ p, f }) => (
          <li key={p.id}>
            <Link href={`/dashboard/projects/${p.id}?tab=money`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 transition-colors hover:bg-ink/[0.03]">
              <span className="min-w-0 flex-1 basis-48">
                <span className="block truncate text-sm font-semibold">{p.name}</span>
                <span className="block text-xs text-ink-soft">{f ? `${moneyShort(f.claimed)} of ${moneyShort(f.revised)} claimed` : "No budget yet"}</span>
                {f && <span className="mt-1.5 block max-w-xs"><Progress pct={f.revised ? Math.min(100, Math.round((f.claimed / f.revised) * 100)) : 0} /></span>}
              </span>
              {f && f.pending !== 0 && <Pill tone="amber">{signed(f.pending)} awaiting approval</Pill>}
              {f && f.overdue > 0 ? <Pill tone="red">{moneyShort(f.overdue)} overdue</Pill> : f && f.owing > 0 ? <Pill>{moneyShort(f.owing)} owing</Pill> : null}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
