"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { usePortal } from "@/components/portal/usePortal";
import { btnDark, btnLight, Card, CardHead, PageHeading, Pill } from "@/components/app/ui";
import { todayISO } from "@/lib/format";
import { SharedWith } from "@/components/app/SharedWith";
import { LEVEL_TEXT, passportFor, passportText } from "@/lib/passport";
import { holdersOf } from "@/lib/shared-with";
import { useStore } from "@/components/app/DemoStore";

const tone = { ready: "green", nearly: "amber", "not-ready": "red" } as const;
const itemTone = { ok: "green", watch: "amber", missing: "red" } as const;
const itemText = { ok: "In order", watch: "Check", missing: "Missing" } as const;

export default function PortalPassport() {
  const p = usePortal();
  const store = useStore();
  const [copied, setCopied] = useState(false);
  const pass = useMemo(() => (p.sub ? passportFor(p.sub, p.crew, p.warn) : null), [p.sub, p.crew, p.warn]);
  if (!p.sub || !pass) return null;
  const text = passportText(p.sub.name, p.sub.trade, pass, todayISO());
  const builders = new Set(p.myInvites.filter((i) => i.status === "Accepted").map((i) => i.from));

  return (
    <>
      <PageHeading
        title="My passport"
        sub="Your insurances, licences, prequalification and crew tickets in one profile. Keep it current once and send it to any builder who asks, instead of filling in their forms again."
        actions={
          <>
            <button type="button" onClick={() => void navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })} className={btnLight}>
              <Icon name="clip" className="h-4 w-4" /> {copied ? "Copied" : "Copy to send"}
            </button>
            <button type="button" onClick={() => window.print()} className={btnDark}>
              <Icon name="download" className="h-4 w-4" /> Print or save as PDF
            </button>
          </>
        }
      />
      <div className="iso-doc space-y-6">
        <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-line bg-surface p-5">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-line text-xl font-semibold tabular-nums" aria-label={`${pass.score} percent in order`}>
            {pass.score}%
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold">{p.sub.name}</p>
            <p className="text-sm text-ink-soft">{p.sub.trade} · {pass.crew} worker{pass.crew === 1 ? "" : "s"}{builders.size ? ` · working for ${builders.size} builder${builders.size === 1 ? "" : "s"}` : ""}</p>
          </div>
          <Pill tone={tone[pass.level]}>{LEVEL_TEXT[pass.level]}</Pill>
        </div>

        <Card>
          <CardHead title="What a builder sees" sub="Each line is checked from the documents, prequalification and crew you keep in WHSCOMPLY" />
          <ul className="divide-y divide-line">
            {pass.items.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <span>
                  <span className="font-semibold">{i.label}</span>
                  <span className="block text-sm text-ink-soft">{i.detail}</span>
                </span>
                <span className="flex items-center gap-3">
                  <Pill tone={itemTone[i.state]}>{itemText[i.state]}</Pill>
                  {i.state !== "ok" && (
                    <Link href={i.id === "crew" ? "/portal/crew" : "/portal/compliance"} className="text-sm font-semibold underline print:hidden">Fix</Link>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <div className="print:hidden">
          <SharedWith holders={holdersOf(store.settings.company.name, p.myInvites)} />
        </div>
        <p className="text-xs text-ink-soft print:hidden">A passport link a builder can open on their own, and builders asking for it directly, come with accounts when WHSCOMPLY moves from the demo to live data. Until then, copy it or save it as a PDF and send that.</p>
      </div>
    </>
  );
}
