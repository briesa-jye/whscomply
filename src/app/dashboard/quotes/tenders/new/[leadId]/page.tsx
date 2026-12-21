"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { AttachField } from "@/components/app/Attachments";
import { useStore } from "@/components/app/DemoStore";
import { useSendMessage } from "@/components/app/Inbox";
import { btnDark, btnLight, Card, EmptyState, field, Pill } from "@/components/app/ui";
import { Icon } from "@/components/Icons";
import { expiryOf, initialsOf } from "@/lib/data";
import type { Attachment } from "@/lib/files";
import { fmtDate, todayISO } from "@/lib/format";
import { plusDays } from "@/lib/quotes";
import { invite, subsForTrade, tradesInBook } from "@/lib/tenders";

/** Trades as a drop-down you can search and tick more than one in. */
function TradePicker({ book, value, onChange }: { book: { trade: string; count: number }[]; value: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState("");
  const shown = book.filter((b) => b.trade.toLowerCase().includes(find.toLowerCase()));
  const flip = (trade: string) => onChange(value.includes(trade) ? value.filter((x) => x !== trade) : [...value, trade]);
  return (
    <div className="relative" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`${field} flex items-center justify-between gap-3 text-left`}>
        <span className={`truncate ${value.length ? "font-semibold" : "text-ink-soft"}`}>{value.length === 0 ? "Choose trades" : value.length <= 2 ? value.join(", ") : `${value.length} trades selected`}</span>
        <Icon name="arrow" className={`h-4 w-4 shrink-0 text-ink-soft transition-transform ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close" tabIndex={-1} className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-line bg-surface shadow-2xl">
            {book.length > 5 && (
              <div className="border-b border-line p-2">
                <input autoFocus value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search trades" aria-label="Search trades" className={field} />
              </div>
            )}
            <ul role="listbox" aria-multiselectable="true" aria-label="Trades" className="max-h-72 overflow-y-auto p-1.5" data-lenis-prevent>
              {shown.map((b) => (
                <li key={b.trade} role="option" aria-selected={value.includes(b.trade)}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-ink/[0.05]">
                    <input type="checkbox" checked={value.includes(b.trade)} onChange={() => flip(b.trade)} className="h-4 w-4 accent-[var(--accent)]" />
                    <span className="flex-1">{b.trade}</span>
                    <span className="text-xs tabular-nums text-ink-soft">
                      {b.count} business{b.count === 1 ? "" : "es"}
                    </span>
                  </label>
                </li>
              ))}
              {shown.length === 0 && <li className="px-3 py-4 text-center text-sm text-ink-soft">No trade by that name.</li>}
            </ul>
            <div className="flex items-center justify-between border-t border-line px-3 py-2">
              <button type="button" onClick={() => onChange([])} className="text-xs font-semibold text-ink-soft hover:text-ink">
                Clear
              </button>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-bg">
                Done
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function NewTenderPage() {
  const { leadId } = useParams<{ leadId: string }>();
  const s = useStore();
  const router = useRouter();
  const message = useSendMessage();
  const [trades, setTrades] = useState<string[]>([]);
  const [off, setOff] = useState<string[]>([]);
  const [scopes, setScopes] = useState<Record<string, string>>({});
  const [due, setDue] = useState(() => plusDays(todayISO(), 7));
  const [files, setFiles] = useState<Attachment[]>([]);
  if (!s.ready) return null;
  const lead = s.leads.find((l) => l.id === leadId);
  if (!lead) return <EmptyState title="We could not find that job." body="It may have been deleted. Go back to the pipeline." />;

  const book = tradesInBook(s.subs);
  // a business is asked once per job and trade; asking more of them joins the request already there
  const open = (trade: string) => s.tenders.find((t) => t.leadId === lead.id && t.trade === trade && !t.awardedSubId);
  const asked = (trade: string, subId: string) => !!open(trade)?.invites.some((i) => i.subId === subId);
  const chosen = (trade: string) => subsForTrade(s.subs, trade).filter((x) => !off.includes(x.id) && !asked(trade, x.id));
  const people = trades.reduce((n, t) => n + chosen(t).length, 0);
  const requests = trades.filter((t) => chosen(t).length > 0);
  const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

  const send = () => {
    const note = (trade: string) => `Can you price the ${trade.toLowerCase()} works for ${lead.name}? Prices are due ${fmtDate(due)}.`;
    const tell = (trade: string, tenderId: string) => chosen(trade).forEach((x) => message({ kind: "sub", ref: x.id }, "builder", note(trade), { tenderId }));
    const ids = requests.map((trade) => {
      const have = open(trade);
      if (have) {
        s.patch("tenders", have.id, { invites: invite(have.invites, chosen(trade).map((x) => x.id)), due }, { area: "Quotes", projectId: "", act: `asked more ${trade.toLowerCase()} businesses to price ${lead.name}`, to: "Invited" });
        tell(trade, have.id);
        return have.id;
      }
      const id = s.add(
        "tenders",
        { leadId: lead.id, trade, title: lead.name, scope: (scopes[trade] ?? "").trim(), due, createdOn: todayISO(), from: s.settings.company.name, files, invites: invite([], chosen(trade).map((x) => x.id)) },
        { area: "Quotes", projectId: "", act: `asked ${chosen(trade).length} ${trade.toLowerCase()} business${chosen(trade).length === 1 ? "" : "es"} to price ${lead.name}`, to: "Invited" },
      );
      tell(trade, id);
      return id;
    });
    router.push(ids.length === 1 ? `/dashboard/quotes/tenders/${ids[0]}` : "/dashboard/quotes/tenders");
  };

  const recipients = requests.flatMap((trade) => chosen(trade));
  const soon = [3, 7, 14].map((n) => ({ n, date: plusDays(todayISO(), n), label: n === 3 ? "3 days" : n === 7 ? "1 week" : "2 weeks" }));

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/dashboard/quotes/tenders" className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-ink">
        <Icon name="arrow" className="h-3.5 w-3.5 rotate-180" /> Trade pricing
      </Link>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Ask trades to price</h1>
      <p className="mt-1 text-sm text-ink-soft">
        <span className="font-semibold text-ink">{lead.name}</span>
        {lead.address && lead.address !== lead.name ? ` · ${lead.address}` : ""}
      </p>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* not clipped, so the trades drop-down can open past the card */}
        <Card className="!overflow-visible">
          <div className="p-5 sm:p-6">
            <div className="mb-2 flex items-baseline justify-between">
              <p className="text-sm font-semibold">Trades</p>
              <Link href="/dashboard/subcontractors" className="text-xs font-semibold text-ink-soft underline hover:text-ink">
                Add a business
              </Link>
            </div>
            {book.length === 0 ? <p className="text-sm text-ink-soft">Add your subcontractors first, then ask them to price.</p> : <TradePicker book={book} value={trades} onChange={setTrades} />}
          </div>

          {trades.length === 0 && <p className="border-t border-line px-6 py-14 text-center text-sm text-ink-soft">Choose a trade and the businesses in your book show here.</p>}

          {trades.map((trade) => (
            <section key={trade} aria-label={trade} className="border-t border-line p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-lg font-extrabold tracking-tight">{trade}</h2>
                <button type="button" onClick={() => setTrades(trades.filter((x) => x !== trade))} className="text-xs font-semibold text-ink-soft hover:text-ink">
                  Remove
                </button>
              </div>
              <ul className="mt-3 space-y-2">
                {subsForTrade(s.subs, trade).map((x) => {
                  const lapsed = x.docs.some((d) => expiryOf(d.expires, s.settings.warnDays) === "expired");
                  const done = asked(trade, x.id);
                  const on = !done && !off.includes(x.id);
                  return (
                    <li key={x.id}>
                      <label className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors ${done ? "border-line opacity-60" : on ? "cursor-pointer border-ink/40 bg-ink/[0.03]" : "cursor-pointer border-line hover:border-ink/25"}`}>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink/10 text-xs font-bold">{initialsOf(x.name)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{x.name}</span>
                          <span className="block truncate text-xs text-ink-soft">{[x.contact, x.phone, x.email || "no email on file"].filter(Boolean).join(" · ")}</span>
                        </span>
                        {done ? <Pill tone="neutral">Already asked</Pill> : lapsed ? <Pill tone="red">Document expired</Pill> : !x.approved ? <Pill tone="amber">Not approved</Pill> : null}
                        <input type="checkbox" checked={done || on} disabled={done} onChange={() => setOff(flip(off, x.id))} className="h-4 w-4 accent-[var(--accent)]" />
                      </label>
                    </li>
                  );
                })}
              </ul>
              <label className="mt-4 block">
                <span className="mb-1.5 block text-sm font-semibold">What should the price cover?</span>
                <textarea rows={3} value={scopes[trade] ?? ""} onChange={(e) => setScopes({ ...scopes, [trade]: e.target.value })} className={field} placeholder="Scope, quantities, and anything to allow for or leave out" />
              </label>
            </section>
          ))}
        </Card>

        <Card className="lg:sticky lg:top-4">
          <div className="space-y-5 p-5">
            <div>
              <p className="mb-2 text-sm font-semibold">Prices due</p>
              <div className="mb-2 grid grid-cols-3 gap-1.5">
                {soon.map((o) => (
                  <button key={o.n} type="button" aria-pressed={due === o.date} onClick={() => setDue(o.date)} className={`rounded-lg border py-1.5 text-xs font-semibold transition-colors ${due === o.date ? "border-ink bg-ink text-bg" : "border-line hover:border-ink/40"}`}>
                    {o.label}
                  </button>
                ))}
              </div>
              <input type="date" value={due} min={todayISO()} onChange={(e) => setDue(e.target.value)} className={field} aria-label="Prices due date" />
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold">Plans and photos</p>
              <AttachField files={files} onChange={setFiles} label="Add drawings" />
            </div>
            <div className="border-t border-line pt-4">
              <p className="text-sm font-semibold">
                {people ? `Sending to ${people} business${people === 1 ? "" : "es"}` : "Nobody selected yet"}
              </p>
              {recipients.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm text-ink-soft">
                  {recipients.map((x) => (
                    <li key={x.id} className="truncate">
                      {x.name}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-xs text-ink-soft">It lands in their inbox. They never see your client or each other.</p>
            </div>
            <div className="space-y-2">
              <button type="button" disabled={!people || !due} onClick={send} className={`${btnDark} w-full justify-center disabled:cursor-not-allowed disabled:opacity-40`}>
                Send request
              </button>
              <button type="button" onClick={() => router.back()} className={`${btnLight} w-full justify-center`}>
                Cancel
              </button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
