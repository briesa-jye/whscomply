"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useStore } from "@/components/app/DemoStore";
import { useSales } from "@/components/app/QuotesUi";
import { decodeShare, sharedTotals, type SharedQuote } from "@/lib/quote-share";
import { fmtDate, todayISO } from "@/lib/format";
import { money } from "@/lib/quotes";
import { accountsOn, supabase } from "@/lib/supabase/client";

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

const Check = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

export function QuoteView() {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => "");
  const [res, setRes] = useState<{ hash: string; snap: SharedQuote | null } | null>(null);

  useEffect(() => {
    let live = true;
    decodeShare(hash).then((snap) => live && setRes({ hash, snap }));
    return () => {
      live = false;
    };
  }, [hash]);

  if (!res || res.hash !== hash) return <p className="p-10 text-center text-sm text-ink-soft">Loading your quote</p>;
  if (!res.snap)
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="font-display text-2xl font-extrabold">We could not open this quote</h1>
        <p className="mt-3 text-ink-soft">The link may be cut short or out of date. Ask the builder to send it again.</p>
      </div>
    );
  return <Quote q={res.snap} />;
}

function Quote({ q }: { q: SharedQuote }) {
  const s = useStore();
  const { acceptQuote } = useSales();
  const today = todayISO();
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [done, setDone] = useState<{ by: string; saved: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState(false);

  const t = sharedTotals(q);
  // when the link is opened in the builder's own browser the quote can be found and updated; elsewhere it can only be emailed back
  const mine = s.quotes.find((x) => x.id === q.id && x.number === q.number);

  const accepted = done ?? (mine?.status === "Accepted" && mine.revision === q.rev ? { by: mine.acceptedBy || "the client", saved: true } : null);
  const replaced = !!mine && (mine.revision > q.rev || mine.status === "Superseded");
  const closed = gone || mine?.status === "Declined";
  const expired = q.validUntil < today;
  const open = !accepted && !replaced && !closed && !expired;
  const c = q.company;

  const accept = async () => {
    const by = name.trim();
    if (!by || !agree || busy) return;
    if (mine && mine.status === "Sent") {
      acceptQuote(mine, by, "link");
      return setDone({ by, saved: true });
    }
    if (!accountsOn) return setDone({ by, saved: false });
    setBusy(true);
    const { data, error } = await supabase().rpc("accept_quote", { quote: q.id, number: q.number, revision: q.rev, name: by });
    setBusy(false);
    if (!error && data === "closed") return setGone(true);
    // a quote the server does not hold, or no connection: the client can still email it back
    setDone({ by, saved: !error && data === "accepted" });
  };

  const mail = `mailto:${c.email}?subject=${encodeURIComponent(`Accepted: quote ${q.number}`)}&body=${encodeURIComponent(`I, ${done?.by ?? name}, accept quote ${q.number} (${q.title}) for ${money(t.total)} including GST, on ${fmtDate(today)}.`)}`;

  return (
    <div className="min-h-screen bg-[oklch(0.972_0.004_90)] text-ink print:bg-white">
      <header className="bg-ink text-bg print:bg-white print:text-ink">
        <div className="mx-auto max-w-4xl px-5 pb-28 pt-8 sm:px-8 print:pb-8">
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="font-display text-lg font-extrabold tracking-tight">{c.name}</span>
            <span className="font-mono text-xs text-bg/60 print:text-ink-soft">
              {q.number}
              {q.rev > 1 ? ` · revision ${q.rev}` : ""}
            </span>
          </div>
          <p className="mt-14 font-mono text-xs uppercase tracking-[0.2em] text-accent">Quote</p>
          <h1 className="mt-3 max-w-2xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">{q.title}</h1>
          <p className="mt-5 text-bg/70 print:text-ink-soft">
            Prepared for <span className="font-semibold text-bg print:text-ink">{q.client.name}</span>
            {q.client.address ? ` · ${q.client.address}` : ""}
          </p>
        </div>
      </header>

      <main className="mx-auto -mt-20 max-w-4xl px-5 pb-20 sm:px-8 print:mt-0">
        <section className="grid gap-6 rounded-3xl border border-line bg-surface p-6 shadow-[0_30px_70px_-40px_oklch(0.23_0.02_255/0.5)] sm:grid-cols-[1fr_auto] sm:items-end sm:p-8">
          <div>
            <p className="text-sm font-medium text-ink-soft">Total including GST</p>
            <p className="mt-1 font-display text-5xl font-extrabold tabular-nums tracking-tight">{money(t.total)}</p>
            <p className="mt-3 text-sm text-ink-soft">
              Issued {fmtDate(q.issuedOn)} · {expired ? "expired" : "holds until"} {fmtDate(q.validUntil)}
            </p>
          </div>
          {open && (
            <a href="#accept" className="rounded-full bg-accent px-7 py-3.5 text-center text-base font-bold text-ink transition-colors hover:bg-accent/85 print:hidden">
              Accept this quote
            </a>
          )}
        </section>

        {replaced && <p className="mt-5 rounded-2xl border border-amber-400/50 bg-amber-50 px-5 py-4 text-sm text-amber-900">A newer version of this quote has been issued. Please ask {c.name} for the latest link.</p>}
        {closed && <p className="mt-5 rounded-2xl border border-line bg-surface px-5 py-4 text-sm text-ink-soft">This quote has been closed by {c.name}. Get in touch if you would like it opened again.</p>}
        {expired && !accepted && <p className="mt-5 rounded-2xl border border-amber-400/50 bg-amber-50 px-5 py-4 text-sm text-amber-900">This quote ran out on {fmtDate(q.validUntil)}. Please ask {c.name} to confirm the price.</p>}

        {q.message && (
          <section className="mt-8 rounded-3xl border border-line bg-surface p-6 sm:p-8">
            <p className="whitespace-pre-line text-lg leading-relaxed">{q.message}</p>
            <p className="mt-4 text-sm font-semibold text-ink-soft">{c.name}</p>
          </section>
        )}

        <section className="mt-8">
          <h2 className="font-display text-2xl font-extrabold tracking-tight">What is included</h2>
          <div className="mt-4 space-y-4">
            {q.sections.map((sec, i) => (
              <article key={`${sec.name}-${i}`} className="overflow-hidden rounded-3xl border border-line bg-surface">
                <header className="flex items-baseline justify-between gap-4 border-b border-line bg-tint/60 px-6 py-4">
                  <h3 className="font-display text-lg font-extrabold tracking-tight">{sec.name}</h3>
                  <span className="font-semibold tabular-nums">{money(t.sections[i].total)}</span>
                </header>
                <ul className="divide-y divide-line">
                  {sec.lines.map(([desc, qty, unit, amount], k) => (
                    <li key={k} className="flex items-baseline gap-4 px-6 py-3 text-sm">
                      <span className="min-w-0 flex-1">{desc}</span>
                      <span className="shrink-0 text-ink-soft">
                        {qty} {unit}
                      </span>
                      <span className="w-28 shrink-0 text-right tabular-nums">{money(amount)}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-3xl border border-line bg-surface p-6 sm:p-8">
          <dl className="space-y-2.5 text-base">
            <div className="flex justify-between"><dt className="text-ink-soft">Price before GST</dt><dd className="tabular-nums">{money(t.exGst)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-soft">GST</dt><dd className="tabular-nums">{money(t.gst)}</dd></div>
            <div className="flex justify-between border-t border-line pt-4 font-display text-2xl font-extrabold"><dt>Total</dt><dd className="tabular-nums">{money(t.total)}</dd></div>
          </dl>
        </section>

        {(q.exclusions || q.terms) && (
          <section className="mt-8 grid gap-4 sm:grid-cols-2">
            {q.exclusions && (
              <div className="rounded-3xl border border-line bg-surface p-6">
                <h3 className="font-display text-lg font-extrabold">Not included</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{q.exclusions}</p>
              </div>
            )}
            {q.terms && (
              <div className="rounded-3xl border border-line bg-surface p-6">
                <h3 className="font-display text-lg font-extrabold">Terms</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{q.terms}</p>
              </div>
            )}
          </section>
        )}

        <section id="accept" className="mt-8 scroll-mt-6 rounded-3xl border border-line bg-surface p-6 sm:p-8 print:hidden">
          {accepted ? (
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white"><Check /></span>
              <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight">{done && !done.saved ? "One last step" : "Quote accepted"}</h2>
              {done && !done.saved ? (
                <>
                  <p className="mx-auto mt-2 max-w-md text-ink-soft">Thank you, {done.by}. Send your acceptance to {c.name} so they can confirm your start date.</p>
                  <a href={mail} className="mt-5 inline-block rounded-full bg-ink px-6 py-3 text-sm font-bold text-bg hover:bg-ink/85">Email my acceptance</a>
                </>
              ) : (
                <p className="mx-auto mt-2 max-w-md text-ink-soft">
                  Thank you{accepted.by ? `, ${accepted.by}` : ""}. {c.name} has your acceptance and will be in touch to confirm your start date.
                </p>
              )}
              <button type="button" onClick={() => window.print()} className="mt-5 text-sm font-semibold underline underline-offset-2">Save a copy as PDF</button>
            </div>
          ) : open ? (
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight">Ready to go ahead?</h2>
              <p className="mt-1 text-ink-soft">Type your name to accept this quote for {money(t.total)} including GST.</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold">Your full name</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="w-full rounded-xl border border-line bg-bg px-4 py-3 text-base" placeholder={q.client.contact || q.client.name} />
                </label>
                <button type="button" disabled={!name.trim() || !agree || busy} onClick={() => void accept()} className="rounded-full bg-accent px-8 py-3.5 text-base font-bold text-ink hover:bg-accent/85 disabled:cursor-not-allowed disabled:opacity-40">
                  Accept quote
                </button>
              </div>
              <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm text-ink-soft">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
                <span>I have read this quote and its terms. Typing my name is my signature.</span>
              </label>
            </div>
          ) : (
            <p className="text-center text-ink-soft">This quote can not be accepted from here. Contact {c.name}.</p>
          )}
        </section>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-soft">
          <p>
            Questions? {c.phone && <a className="font-semibold text-ink underline" href={`tel:${c.phone.replace(/\s/g, "")}`}>{c.phone}</a>}
            {c.phone && c.email && " · "}
            {c.email && <a className="font-semibold text-ink underline" href={`mailto:${c.email}`}>{c.email}</a>}
          </p>
          <p>{c.name}{c.abn ? ` · ABN ${c.abn}` : ""}</p>
        </footer>
      </main>
    </div>
  );
}
