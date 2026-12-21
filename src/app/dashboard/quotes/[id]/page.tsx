"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { Select } from "@/components/app/Select";
import { Cell, quoteTone, ShareSheet, uid, useSales } from "@/components/app/QuotesUi";
import { TradePrices } from "@/components/app/TenderUi";
import { btnDark, btnLight, Card, CardHead, EmptyState, Field, field, Pill } from "@/components/app/ui";
import { fmtDate, todayISO } from "@/lib/format";
import {
  canSend,
  clientAmounts,
  COST_TYPES,
  isExpired,
  lineFromRate,
  lineTotal,
  marginPct,
  money,
  newLine,
  quoteIssues,
  quoteTotals,
  revise,
  sectionsOf,
  UNITS,
  validUntil,
  type CostType,
  type Quote,
  type QuoteLine,
} from "@/lib/quotes";

export default function QuotePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { s, makeProject, acceptQuote, markSent } = useSales();
  const q = s.quotes.find((x) => x.id === id);
  const [picker, setPicker] = useState(false);
  const [find, setFind] = useState("");
  const [target, setTarget] = useState("");
  const [accepting, setAccepting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [by, setBy] = useState("");
  const today = todayISO();

  if (!s.ready) return null;
  if (!q)
    return (
      <EmptyState
        title="Quote not found."
        body="It may have been deleted."
        action={
          <Link href="/dashboard/quotes/list" className={btnLight}>
            Back to quotes
          </Link>
        }
      />
    );

  const lead = s.leads.find((l) => l.id === q.leadId);
  const locked = q.status !== "Draft";
  const t = quoteTotals(q);
  const sections = sectionsOf(q);
  const issues = quoteIssues(q);
  const sectionNames = sections.map((x) => x.name);
  const to = target && sectionNames.includes(target) ? target : (sectionNames.at(-1) ?? "Preliminaries");
  const note = (act: string, status: string, from?: string) => ({ area: "Quotes" as const, projectId: "", act, to: status, from });

  const patch = (p: Partial<Quote>) => s.patch("quotes", q.id, p);
  const setLines = (lines: QuoteLine[]) => patch({ lines });
  const editLine = (lid: string, p: Partial<QuoteLine>) => setLines(q.lines.map((l) => (l.id === lid ? { ...l, ...p } : l)));
  const num = (v: string) => Math.max(0, Number(v.replace(/[$,\s]/g, "")) || 0);

  const send = () => {
    markSent(q);
    setSharing(true);
  };
  const accept = () => {
    acceptQuote(q, by.trim() || lead?.contact || lead?.client || "The client", "builder");
    setAccepting(false);
  };
  const decline = () => {
    s.patch("quotes", q.id, { status: "Declined", decidedOn: today }, note(`recorded quote ${q.number} as declined`, "Declined", q.status));
  };
  const makeRevision = () => {
    const next = revise(q, today, () => uid());
    s.patch("quotes", q.id, { status: "Superseded" });
    const nid = s.add("quotes", next, note(`revised quote ${q.number}`, "Draft", q.status));
    router.push(`/dashboard/quotes/${nid}`);
  };

  const rates = s.rates.filter((r) => `${r.code} ${r.description}`.toLowerCase().includes(find.toLowerCase())).slice(0, 12);

  return (
    <>
      <div className="print:hidden">
        <p className="mb-2 text-sm">
          <Link href="/dashboard/quotes/list" className="font-semibold text-ink-soft underline-offset-2 hover:underline">
            Quotes
          </Link>
          <span className="text-ink-soft"> / {q.number}</span>
        </p>
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-semibold tracking-[-0.02em]">{q.number}</h1>
              <span className="text-sm text-ink-soft">revision {q.revision}</span>
              <Pill tone={quoteTone(q.status)}>{isExpired(q, today) ? "Expired" : q.status}</Pill>
            </div>
            <p className="mt-1 text-sm text-ink-soft">
              {lead?.name} · {lead?.client}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => window.print()} className={btnLight}>
              <Icon name="download" className="h-4 w-4" /> Print or save as PDF
            </button>
            {q.status === "Draft" && (
              <button type="button" disabled={!canSend(q)} onClick={send} className={`${btnDark} disabled:cursor-not-allowed disabled:opacity-40`}>
                Send to client
              </button>
            )}
            {(q.status === "Sent" || q.status === "Accepted") && (
              <button type="button" onClick={() => setSharing(true)} className={q.status === "Sent" ? btnDark : btnLight}>
                <Icon name="arrow" className="h-4 w-4 -rotate-45" /> Client link
              </button>
            )}
            {q.status === "Sent" && (
              <>
                <button type="button" onClick={() => setAccepting(true)} className={btnLight}>
                  Client accepted by phone
                </button>
                <button type="button" onClick={decline} className={btnLight}>
                  Client declined
                </button>
              </>
            )}
            {(q.status === "Sent" || q.status === "Declined") && (
              <button type="button" onClick={makeRevision} className={btnLight}>
                Revise
              </button>
            )}
            {q.status === "Accepted" && lead && !lead.projectId && (
              <button type="button" onClick={() => makeProject(lead)} className={btnDark}>
                Create project
              </button>
            )}
            {q.status === "Accepted" && lead?.projectId && (
              <Link href={`/dashboard/projects/${lead.projectId}`} className={btnLight}>
                Open the project
              </Link>
            )}
          </div>
        </div>

        {accepting && (
          <div className="mb-5 flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-tint px-4 py-3.5">
            <Field label="Who accepted it for the client?" className="min-w-60 flex-1">
              <input value={by} onChange={(e) => setBy(e.target.value)} placeholder={lead?.contact || "Name"} className={field} />
            </Field>
            <button type="button" onClick={accept} className={btnDark}>
              Record acceptance
            </button>
            <button type="button" onClick={() => setAccepting(false)} className={btnLight}>
              Cancel
            </button>
          </div>
        )}

        {locked && q.status !== "Superseded" && (
          <p className="mb-5 rounded-xl border border-line bg-tint px-4 py-3 text-sm text-ink-soft">
            This quote has gone to the client, so it can not be changed.{q.status !== "Accepted" && " Press Revise to make a new version."}
            {q.status === "Sent" && ` The price holds until ${fmtDate(validUntil(q))}.`}
            {q.status === "Accepted" && ` Accepted${q.acceptedBy ? ` by ${q.acceptedBy}` : ""} on ${fmtDate(q.decidedOn ?? today)}.`}
          </p>
        )}
        {q.status === "Superseded" && <p className="mb-5 rounded-xl border border-line bg-tint px-4 py-3 text-sm text-ink-soft">A newer revision replaced this one. It is kept as a record.</p>}

        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHead title="Details" />
            <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
              <Field label="Quote title" className="sm:col-span-2">
                <input key={q.title} defaultValue={q.title} disabled={locked} onBlur={(e) => e.currentTarget.value !== q.title && patch({ title: e.currentTarget.value })} className={field} />
              </Field>
              <Field label="A message to the client (shown at the top of their quote)" className="sm:col-span-2">
                <textarea key={q.message} rows={3} defaultValue={q.message ?? ""} disabled={locked} onBlur={(e) => e.currentTarget.value !== (q.message ?? "") && patch({ message: e.currentTarget.value })} className={field} placeholder="Thanks for the chance to quote. Here is what we have allowed for, and what happens next." />
              </Field>
              <Field label="Price holds for (days)">
                <input key={q.validDays} type="number" min="1" defaultValue={q.validDays} disabled={locked} onBlur={(e) => patch({ validDays: Math.max(1, Number(e.currentTarget.value) || 30) })} className={field} />
              </Field>
              <Field label="Margin added on cost (%)">
                <input key={q.markupPct} type="number" min="0" step="0.5" defaultValue={q.markupPct} disabled={locked} onBlur={(e) => patch({ markupPct: Math.max(0, Number(e.currentTarget.value) || 0) })} className={field} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHead title="Price" />
            <dl className="space-y-2 px-5 py-4 text-sm">
              {[
                ["Cost", money(t.cost)],
                [`Margin (${q.markupPct}%)`, money(t.markup)],
                ["Price before GST", money(t.exGst)],
                ["GST", money(t.gst)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <dt className="text-ink-soft">{k}</dt>
                  <dd className="tabular-nums">{v}</dd>
                </div>
              ))}
              <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
                <dt>Total</dt>
                <dd className="tabular-nums">{money(t.total)}</dd>
              </div>
              <p className="text-xs text-ink-soft">Margin is {marginPct(t)}% of the price before GST.</p>
            </dl>
          </Card>
        </div>

        <Card className="mt-5">
          <CardHead
            title="Items"
            sub="Group the work in sections. Everything is added up as you type."
            right={
              !locked && (
                <button type="button" onClick={() => setPicker((v) => !v)} className={`${btnLight} !px-3 !py-1.5 text-xs`}>
                  Rate library
                </button>
              )
            }
          />
          {picker && !locked && (
            <div className="border-b border-line bg-tint/60 px-5 py-4">
              <div className="mb-3 flex flex-wrap items-end gap-3">
                <Field label="Search rates" className="min-w-52 flex-1">
                  <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Slab, framing, scaffold" className={field} />
                </Field>
                <Field label="Add to section" className="min-w-52">
                  <Select value={to} onChange={(e) => setTarget(e.target.value)} className={field}>
                    {(sectionNames.length ? sectionNames : ["Preliminaries"]).map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </Select>
                </Field>
              </div>
              {rates.length === 0 ? (
                <p className="text-sm text-ink-soft">No rate matches. Add rates in the rate library.</p>
              ) : (
                <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
                  {rates.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                      <span className="w-8 shrink-0 text-xs text-ink-soft">{r.code}</span>
                      <span className="min-w-0 flex-1 truncate">{r.description}</span>
                      <span className="tabular-nums text-ink-soft">
                        {money(r.rate)} / {r.unit}
                      </span>
                      <button type="button" onClick={() => setLines([...q.lines, lineFromRate(r, to, uid())])} className={`${btnLight} !px-3 !py-1 text-xs`}>
                        Add
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
                <tr>
                  <th scope="col" className="py-2.5 pl-5 pr-2 font-medium">Description</th>
                  <th scope="col" className="w-20 px-1 py-2.5 font-medium">Code</th>
                  <th scope="col" className="w-20 px-1 py-2.5 text-right font-medium">Qty</th>
                  <th scope="col" className="w-28 px-1 py-2.5 font-medium">Unit</th>
                  <th scope="col" className="w-28 px-1 py-2.5 text-right font-medium">Rate</th>
                  <th scope="col" className="w-32 px-1 py-2.5 font-medium">Type</th>
                  <th scope="col" className="w-32 px-2 py-2.5 text-right font-medium">Cost</th>
                  <th scope="col" className="w-10 py-2.5 pr-3"><span className="sr-only">Remove</span></th>
                </tr>
              </thead>
              {sections.map((sec) => (
                <tbody key={sec.name} className="border-b border-line last:border-0">
                  <tr className="bg-tint/70">
                    <td colSpan={6} className="py-1.5 pl-3 pr-2">
                      <Cell
                        label="Section name"
                        value={sec.name}
                        disabled={locked}
                        className="font-bold"
                        onCommit={(v) => v.trim() && setLines(q.lines.map((l) => (l.section === sec.name ? { ...l, section: v.trim() } : l)))}
                      />
                    </td>
                    <td className="px-2 py-1.5 text-right font-bold tabular-nums">{money(sec.total)}</td>
                    <td />
                  </tr>
                  {sec.lines.map((l) => (
                    <tr key={l.id} className="border-t border-line/60">
                      <td className="py-0.5 pl-3 pr-1"><Cell label="Description" value={l.description} disabled={locked} placeholder="What is being priced" onCommit={(v) => editLine(l.id, { description: v })} /></td>
                      <td className="px-0.5"><Cell label="Cost code" value={l.code} disabled={locked} onCommit={(v) => editLine(l.id, { code: v })} /></td>
                      <td className="px-0.5"><Cell label="Quantity" number value={l.qty} disabled={locked} onCommit={(v) => editLine(l.id, { qty: num(v) })} /></td>
                      <td className="px-0.5">
                        <Select aria-label="Unit" value={l.unit} disabled={locked} onChange={(e) => editLine(l.id, { unit: e.target.value })} className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm hover:border-line">
                          {(UNITS.includes(l.unit) ? UNITS : [...UNITS, l.unit]).map((u) => (
                            <option key={u}>{u}</option>
                          ))}
                        </Select>
                      </td>
                      <td className="px-0.5"><Cell label="Rate" number value={l.rate} disabled={locked} onCommit={(v) => editLine(l.id, { rate: num(v) })} /></td>
                      <td className="px-0.5">
                        <Select aria-label="Cost type" value={l.type} disabled={locked} onChange={(e) => editLine(l.id, { type: e.target.value as CostType })} className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm hover:border-line">
                          {COST_TYPES.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </Select>
                      </td>
                      <td className="px-2 text-right tabular-nums">{money(lineTotal(l))}</td>
                      <td className="pr-3 text-right">
                        {!locked && (
                          <button type="button" aria-label="Remove this line" onClick={() => setLines(q.lines.filter((x) => x.id !== l.id))} className="rounded-md p-1.5 text-ink-soft hover:bg-tint hover:text-ink">
                            <Icon name="close" className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!locked && (
                    <tr>
                      <td colSpan={8} className="py-1.5 pl-5">
                        <button type="button" onClick={() => setLines([...q.lines.slice(0, q.lines.map((l) => l.section).lastIndexOf(sec.name) + 1), newLine(sec.name, uid()), ...q.lines.slice(q.lines.map((l) => l.section).lastIndexOf(sec.name) + 1)])} className="text-xs font-semibold text-ink-soft hover:text-ink">
                          + Add item
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              ))}
            </table>
          </div>
          {!locked && (
            <div className="border-t border-line px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  const name = `Section ${sections.length + 1}`;
                  setLines([...q.lines, newLine(name, uid())]);
                }}
                className="text-sm font-semibold underline underline-offset-2"
              >
                Add a section
              </button>
            </div>
          )}
        </Card>

        <TradePrices leadId={q.leadId} className="mt-5" />

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHead title="Terms" />
            <div className="px-5 py-4">
              <textarea key={q.terms} rows={5} defaultValue={q.terms} disabled={locked} onBlur={(e) => e.currentTarget.value !== q.terms && patch({ terms: e.currentTarget.value })} className={field} aria-label="Terms" />
            </div>
          </Card>
          <Card>
            <CardHead title="Not included" />
            <div className="px-5 py-4">
              <textarea key={q.exclusions} rows={5} defaultValue={q.exclusions} disabled={locked} onBlur={(e) => e.currentTarget.value !== q.exclusions && patch({ exclusions: e.currentTarget.value })} className={field} aria-label="Exclusions" />
            </div>
          </Card>
        </div>

        {q.status === "Draft" && issues.length > 0 && (
          <Card className="mt-5">
            <CardHead title="Check before sending" />
            <ul className="list-disc space-y-1 px-9 py-4 text-sm text-ink-soft">
              {issues.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </Card>
        )}
        {q.status === "Draft" && (
          <p className="mt-4 text-xs text-ink-soft">Send to client marks the quote as sent, moves the job to Quoted and gives you a link the client can read and accept. You can also print it or save it as a PDF.</p>
        )}
      </div>

      {sharing && <ShareSheet q={q} onClose={() => setSharing(false)} />}
      <QuoteDocument q={q} />
    </>
  );
}

/** The quote as the client sees it. Hidden on screen, it is the only thing printed. */
function QuoteDocument({ q }: { q: Quote }) {
  const { s } = useSales();
  const lead = s.leads.find((l) => l.id === q.leadId);
  const t = quoteTotals(q);
  const c = s.settings.company;
  const amt = clientAmounts(q);
  return (
    <div className="iso-doc hidden print:block">
      <h1>Quote {q.number}</h1>
      <p>
        <strong>{c.name}</strong>
        {c.abn ? ` · ABN ${c.abn}` : ""}
        <br />
        {[c.phone, c.email].filter(Boolean).join(" · ")}
      </p>
      <p>
        <strong>Prepared for:</strong> {lead?.client}
        {lead?.contact && lead.contact !== lead.client ? `, ${lead.contact}` : ""}
        <br />
        {lead?.address && (
          <>
            <strong>Site:</strong> {lead.address}
            <br />
          </>
        )}
        <strong>Date:</strong> {fmtDate(q.issuedOn)} · <strong>Valid until:</strong> {fmtDate(validUntil(q))}
        {q.revision > 1 ? ` · Revision ${q.revision}` : ""}
      </p>
      <h2>{q.title}</h2>
      {sectionsOf(q).map((sec) => (
        <div key={sec.name}>
          <h3>{sec.name}</h3>
          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th>Qty</th>
                <th>Unit</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {sec.lines.map((l) => (
                <tr key={l.id}>
                  <td>{l.description}</td>
                  <td>{l.qty}</td>
                  <td>{l.unit}</td>
                  <td>{money(amt[l.id] ?? 0)}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={3}><strong>{sec.name} total</strong></td>
                <td><strong>{money(sec.lines.reduce((n, l) => n + (amt[l.id] ?? 0), 0))}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
      ))}
      <h2>Price</h2>
      <table>
        <tbody>
          <tr><td>Price before GST</td><td>{money(t.exGst)}</td></tr>
          <tr><td>GST</td><td>{money(t.gst)}</td></tr>
          <tr><td><strong>Total</strong></td><td><strong>{money(t.total)}</strong></td></tr>
        </tbody>
      </table>
      {q.exclusions && (<><h2>Not included</h2><p>{q.exclusions}</p></>)}
      {q.terms && (<><h2>Terms</h2><p>{q.terms}</p></>)}
      <h2>Acceptance</h2>
      <p>Accepted by: ______________________________ Date: ______________</p>
    </div>
  );
}
