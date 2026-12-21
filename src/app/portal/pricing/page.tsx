"use client";

import { useEffect, useState } from "react";
import { AttachmentStrip } from "@/components/app/Attachments";
import { useSendMessage } from "@/components/app/Inbox";
import { usePortal } from "@/components/portal/usePortal";
import { btnDark, btnLight, Card, EmptyState, Field, field, PageHeading, Pill } from "@/components/app/ui";
import { fmtDate, todayISO } from "@/lib/format";
import { money } from "@/lib/quotes";
import { answer, markViewed, tenderState, type Tender } from "@/lib/tenders";

export default function PortalPricingPage() {
  const p = usePortal();
  if (!p.ready) return null;
  const open = (t: Tender) => tenderState(t, todayISO()) === "Open";
  // those still to answer come first, soonest due at the top
  const list = [...p.priceRequests].sort((a, b) => Number(p.toPrice.includes(b)) - Number(p.toPrice.includes(a)) || a.due.localeCompare(b.due));

  return (
    <>
      <PageHeading title="Price requests" sub="Jobs builders have asked you to price. Only you and the builder see your price." />
      {list.length === 0 ? (
        <Card>
          <EmptyState title="Nothing to price yet." body="When a builder asks for your price, the job shows up here." />
        </Card>
      ) : (
        <div className="space-y-4">
          {list.map((t) => (
            <Request key={t.id} t={t} open={open(t)} />
          ))}
        </div>
      )}
    </>
  );
}

function Request({ t, open }: { t: Tender; open: boolean }) {
  const p = usePortal();
  const message = useSendMessage();
  const mine = t.invites.find((i) => i.subId === p.subId)!;
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(mine.price ? String(mine.price) : "");
  const [note, setNote] = useState(mine.note ?? "");
  const address = p.leads.find((l) => l.id === t.leadId)?.address;
  const answered = mine.status === "Priced" || mine.status === "Declined";

  // the builder sees that the request has been opened
  const unread = mine.status === "Invited";
  const { patch } = p;
  useEffect(() => {
    if (unread) patch("tenders", t.id, { invites: markViewed(t.invites, p.subId) });
  }, [unread, patch, t.id, t.invites, p.subId]);

  const save = (a: { price: number; note: string } | "Declined") => {
    p.patch("tenders", t.id, { invites: answer(t.invites, p.subId, a, "subcontractor", todayISO()) }, { area: "Quotes", projectId: "", act: `${p.sub?.name} ${a === "Declined" ? "passed on" : "priced"} ${t.title}`, to: a === "Declined" ? "Declined" : money(a.price) });
    message({ kind: "sub", ref: p.subId }, `sub:${p.subId}`, a === "Declined" ? `We will not be pricing ${t.title}.` : `Price sent: ${money(a.price)} before GST for ${t.title}.${a.note.trim() ? ` ${a.note.trim()}` : ""}`, { tenderId: t.id });
    setEditing(false);
  };

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-extrabold leading-snug">{t.title}</h2>
          <p className="mt-0.5 text-sm text-ink-soft">
            {t.from} · {t.trade}
            {address ? ` · ${address}` : ""}
          </p>
        </div>
        <Pill tone={mine.status === "Priced" ? "green" : mine.status === "Declined" ? "neutral" : open ? "amber" : "red"}>
          {mine.status === "Priced" ? "Price sent" : mine.status === "Declined" ? "You passed" : open ? `Due ${fmtDate(t.due)}` : "Closed"}
        </Pill>
      </div>
      <div className="grid gap-5 px-5 py-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-3 text-sm">
          <p className="whitespace-pre-line">{t.scope || "No scope written. Contact the builder for details."}</p>
          <AttachmentStrip files={t.files} />
        </div>
        {answered && !editing ? (
          <div className="rounded-xl bg-tint px-4 py-3 text-sm">
            {mine.status === "Priced" ? (
              <>
                <p className="font-display text-2xl font-extrabold tabular-nums">{money(mine.price!)}</p>
                <p className="text-xs text-ink-soft">before GST{mine.respondedOn ? `, sent ${fmtDate(mine.respondedOn)}` : ""}</p>
                {mine.note && <p className="mt-2 text-ink-soft">{mine.note}</p>}
              </>
            ) : (
              <p className="text-ink-soft">You told {t.from} you are not pricing this one.</p>
            )}
            {open && (
              <button type="button" onClick={() => setEditing(true)} className="mt-3 text-xs font-semibold underline">
                {mine.status === "Priced" ? "Change your price" : "Price it after all"}
              </button>
            )}
          </div>
        ) : open ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (Number(price) > 0) save({ price: Number(price), note });
            }}
            className="space-y-3"
          >
            <Field label="Your price before GST ($)">
              <input type="number" min="1" step="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} className={field} />
            </Field>
            <Field label="What it includes or leaves out">
              <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={field} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={btnDark}>
                Send price
              </button>
              <button type="button" onClick={() => save("Declined")} className={btnLight}>
                Not pricing this
              </button>
            </div>
          </form>
        ) : (
          <p className="rounded-xl bg-tint px-4 py-3 text-sm text-ink-soft">This request has closed.</p>
        )}
      </div>
    </Card>
  );
}
