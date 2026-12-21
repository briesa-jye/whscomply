"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { AttachField } from "@/components/app/Attachments";
import { useStore } from "@/components/app/DemoStore";
import { btnDark, btnLight, Card, CardHead, EmptyState, Field, field, PageHeading, Pill } from "@/components/app/ui";
import { expiryOf } from "@/lib/data";
import type { Attachment } from "@/lib/files";
import { todayISO } from "@/lib/format";
import { plusDays } from "@/lib/quotes";
import { invite, subsForTrade, tradesInBook } from "@/lib/tenders";

export default function NewTenderPage() {
  const { leadId } = useParams<{ leadId: string }>();
  const s = useStore();
  const router = useRouter();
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
    const ids = requests.map((trade) => {
      const have = open(trade);
      if (have) {
        s.patch("tenders", have.id, { invites: invite(have.invites, chosen(trade).map((x) => x.id)), due }, { area: "Quotes", projectId: "", act: `asked more ${trade.toLowerCase()} businesses to price ${lead.name}`, to: "Invited" });
        return have.id;
      }
      return s.add(
        "tenders",
        { leadId: lead.id, trade, title: lead.name, scope: (scopes[trade] ?? "").trim(), due, createdOn: todayISO(), from: s.settings.company.name, files, invites: invite([], chosen(trade).map((x) => x.id)) },
        { area: "Quotes", projectId: "", act: `asked ${chosen(trade).length} ${trade.toLowerCase()} business${chosen(trade).length === 1 ? "" : "es"} to price ${lead.name}`, to: "Invited" },
      );
    });
    router.push(ids.length === 1 ? `/dashboard/quotes/tenders/${ids[0]}` : "/dashboard/quotes/tenders");
  };

  return (
    <>
      <PageHeading title="Ask trades to price" sub={`${lead.name} · ${lead.address || lead.client}`} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-5">
          <Card>
            <CardHead title="1. Which trades?" sub="From your subcontractor book" right={<Link href="/dashboard/subcontractors" className="text-xs font-semibold underline">Add a business</Link>} />
            {book.length === 0 ? (
              <EmptyState title="No subcontractors yet." body="Add your subcontractors first, then ask them to price." />
            ) : (
              <div className="flex flex-wrap gap-2 px-5 py-4">
                {book.map((b) => {
                  const on = trades.includes(b.trade);
                  return (
                    <button key={b.trade} type="button" aria-pressed={on} onClick={() => setTrades(flip(trades, b.trade))} className={`rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors ${on ? "border-ink bg-ink text-bg" : "border-line bg-surface hover:border-ink/40"}`}>
                      {b.trade} <span className={on ? "text-bg/60" : "text-ink-soft"}>{b.count}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {trades.map((trade) => (
            <Card key={trade}>
              <CardHead title={`2. ${trade}: who to ask`} sub="Untick anyone you would rather leave out" />
              <ul className="divide-y divide-line">
                {subsForTrade(s.subs, trade).map((x) => {
                  const lapsed = x.docs.some((d) => expiryOf(d.expires, s.settings.warnDays) === "expired");
                  return (
                    <li key={x.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-5 py-3 hover:bg-tint/60">
                        <input type="checkbox" checked={asked(trade, x.id) || !off.includes(x.id)} disabled={asked(trade, x.id)} onChange={() => setOff(flip(off, x.id))} className="h-4 w-4 accent-[var(--accent)]" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold">{x.name}</span>
                          <span className="block truncate text-xs text-ink-soft">
                            {[x.contact, x.phone, x.email || "no email on file"].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        {asked(trade, x.id) && <Pill tone="neutral">Already asked</Pill>}
                        {lapsed ? <Pill tone="red">Document expired</Pill> : !x.approved ? <Pill tone="amber">Not approved yet</Pill> : null}
                      </label>
                    </li>
                  );
                })}
              </ul>
              <div className="border-t border-line px-5 py-4">
                <Field label={`What should the ${trade.toLowerCase()} price cover?`}>
                  <textarea rows={3} value={scopes[trade] ?? ""} onChange={(e) => setScopes({ ...scopes, [trade]: e.target.value })} className={field} placeholder="The scope, quantities if you have them, and anything to allow for or leave out" />
                </Field>
              </div>
            </Card>
          ))}
        </div>

        <Card className="lg:sticky lg:top-4">
          <CardHead title="Send" />
          <div className="space-y-4 px-5 py-4">
            <Field label="Prices due">
              <input type="date" value={due} min={todayISO()} onChange={(e) => setDue(e.target.value)} className={field} />
            </Field>
            <div>
              <p className="mb-2 text-sm font-semibold">Plans and photos</p>
              <AttachField files={files} onChange={setFiles} label="Add drawings" />
            </div>
            <p className="text-sm text-ink-soft">
              {people ? `${people} business${people === 1 ? "" : "es"} across ${requests.length} trade${requests.length === 1 ? "" : "s"}. They see the job, the scope and your files, never the client or anyone else's price.` : "Choose a trade to start."}
            </p>
            <button type="button" disabled={!people || !due} onClick={send} className={`${btnDark} w-full justify-center disabled:cursor-not-allowed disabled:opacity-40`}>
              Send request
            </button>
            <button type="button" onClick={() => router.back()} className={`${btnLight} w-full justify-center`}>
              Cancel
            </button>
          </div>
        </Card>
      </div>
    </>
  );
}
