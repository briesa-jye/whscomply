"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AttachmentStrip } from "@/components/app/Attachments";
import { useStore } from "@/components/app/DemoStore";
import { useSendMessage } from "@/components/app/Inbox";
import { Cell } from "@/components/app/QuotesUi";
import { inviteTone, progressText, stateTone, useTradeToQuote } from "@/components/app/TenderUi";
import { btnDark, btnLight, Card, CardHead, EmptyState, PageHeading, Pill } from "@/components/app/ui";
import { me } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import { money } from "@/lib/quotes";
import { answer, invite, lowestPrice, ranked, subsForTrade, tenderEmail, tenderState, type Tender } from "@/lib/tenders";

export default function TenderPage() {
  const { id } = useParams<{ id: string }>();
  const s = useStore();
  if (!s.ready) return null;
  const t = s.tenders.find((x) => x.id === id);
  if (!t) return <EmptyState title="We could not find that request." body="It may have been deleted." />;
  return <Compare t={t} />;
}

function Compare({ t }: { t: Tender }) {
  const s = useStore();
  const router = useRouter();
  const message = useSendMessage();
  const { add, blocked, draft, lead } = useTradeToQuote(t);
  const state = tenderState(t, todayISO());
  const low = lowestPrice(t);
  const others = subsForTrade(s.subs, t.trade).filter((x) => !t.invites.some((i) => i.subId === x.id));
  const email = tenderEmail(t, s.subs, me.name, `${window.location.origin}/portal/pricing`, fmtDate(t.due));

  return (
    <>
      <PageHeading
        title={`${t.trade} prices`}
        sub={`${t.title} · ${progressText(t)} · due ${fmtDate(t.due)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={stateTone(state)}>{state}</Pill>
            {email.count > 0 && (
              <a href={email.href} className={btnLight}>
                Email {email.count === 1 ? "them" : `all ${email.count}`}
              </a>
            )}
            {draft && (
              <Link href={`/dashboard/quotes/${draft.id}`} className={btnLight}>
                Open quote {draft.number}
              </Link>
            )}
          </div>
        }
      />

      {blocked && <p className="mb-4 rounded-xl border border-line bg-tint px-4 py-3 text-sm text-ink-soft">{blocked}</p>}

      <Card>
        <ul className="divide-y divide-line">
          {ranked(t.invites).map((i) => {
            const sub = s.subs.find((x) => x.id === i.subId);
            const chosen = t.awardedSubId === i.subId;
            return (
              <li key={i.subId} className={`grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_11rem_10rem] sm:items-center ${chosen ? "bg-emerald-500/5" : ""}`}>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {sub?.name ?? "Removed business"}
                    <Pill tone={inviteTone(i.status)}>{i.status === "Invited" ? "Not opened" : i.status === "Declined" ? "Passed" : i.status === "Viewed" ? "Opened" : "Priced"}</Pill>
                    {chosen && <Pill tone="green">In the quote</Pill>}
                    {i.status === "Priced" && i.price === low && t.invites.filter((x) => x.status === "Priced").length > 1 && <Pill tone="neutral">Lowest</Pill>}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    {[sub?.contact, sub?.phone].filter(Boolean).join(" · ")}
                    {i.respondedOn ? ` · answered ${fmtDate(i.respondedOn)}${i.by === "builder" ? ", entered by you" : ""}` : ""}
                  </p>
                  <Link href={`/dashboard/inbox/sub_${i.subId}`} className="mt-1 inline-block text-xs font-semibold underline">
                    Message
                  </Link>
                  {i.note && <p className="mt-1.5 text-sm text-ink-soft">{i.note}</p>}
                </div>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-ink-soft">Price ex GST ($)</span>
                  <Cell key={`${i.subId}-${i.price ?? ""}`} label={`Price from ${sub?.name}`} number value={i.price ?? ""} className="text-right" onCommit={(v) => s.patch("tenders", t.id, { invites: answer(t.invites, i.subId, { price: Number(v), note: i.note ?? "" }, "builder", todayISO()) }, { area: "Quotes", projectId: "", act: `entered a price from ${sub?.name} for ${t.title}`, to: money(Number(v) || 0) })} />
                </label>
                <div className="sm:text-right">
                  {i.status === "Priced" && i.price !== undefined && (
                    <button type="button" disabled={!!blocked || !lead} onClick={() => add(i.subId, i.price!)} className={`${chosen ? btnLight : btnDark} !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40`}>
                      {chosen ? "Update quote" : "Use in quote"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHead title="What they were asked" />
          <div className="space-y-3 px-5 py-4 text-sm">
            <p className="whitespace-pre-line text-ink-soft">{t.scope || "No scope written."}</p>
            <AttachmentStrip files={t.files} />
          </div>
        </Card>
        <Card>
          <CardHead title={`Other ${t.trade.toLowerCase()} businesses`} sub="Not asked yet" />
          {others.length === 0 ? (
            <p className="px-5 py-4 text-sm text-ink-soft">Everyone in this trade has been asked.</p>
          ) : (
            <ul className="divide-y divide-line">
              {others.map((x) => (
                <li key={x.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                  <span className="min-w-0 flex-1 truncate font-semibold">{x.name}</span>
                  <button type="button" onClick={() => {
                      s.patch("tenders", t.id, { invites: invite(t.invites, [x.id]) }, { area: "Quotes", projectId: "", act: `asked ${x.name} to price ${t.title}`, to: "Invited" });
                      message({ kind: "sub", ref: x.id }, "builder", `Can you price the ${t.trade.toLowerCase()} works for ${t.title}? Prices are due ${fmtDate(t.due)}.`, { tenderId: t.id });
                    }} className={`${btnLight} !px-3 !py-1.5 text-xs`}>
                    Ask them
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <button
        type="button"
        onClick={() => {
          if (!window.confirm("Delete this price request and the prices in it?")) return;
          s.remove("tenders", t.id, { area: "Quotes", projectId: "", act: `deleted the ${t.trade} price request for ${t.title}`, to: "Deleted" });
          router.push("/dashboard/quotes/tenders");
        }}
        className="mt-5 text-xs font-semibold text-ink-soft underline hover:text-ink"
      >
        Delete this request
      </button>
    </>
  );
}
