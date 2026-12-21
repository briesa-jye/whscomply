"use client";

import { Card, CardHead } from "@/components/app/ui";
import { fmtDate } from "@/lib/format";
import type { Holder } from "@/lib/shared-with";

/**
 * Who holds a worker's or subcontractor's record. Read only for now: stopping sharing needs the person to have an account,
 * which comes with live data. Says so, rather than pretending to work.
 */
export function SharedWith({ holders }: { holders: Holder[] }) {
  return (
    <Card>
      <CardHead title="Shared with" sub="The builders that hold your record. Each builder checks your licences and cards for itself, and none can see another builder's checks." />
      {holders.length === 0 ? (
        <p className="px-5 py-4 text-sm text-ink-soft">No builder holds this record yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {holders.map((h) => (
            <li key={h.name} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <span>
                <span className="font-semibold">{h.name}</span>
                {h.since && <span className="block text-sm text-ink-soft">Since {fmtDate(h.since.slice(0, 10))}</span>}
              </span>
              <button type="button" disabled className="rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink-soft opacity-60" title="Available once you have your own account">
                Stop sharing
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-line px-5 py-3 text-xs text-ink-soft">
        You can stop sharing once you have your own account, which comes when WHSCOMPLY moves from the demo to live data. Until then, ask the builder to remove you.
      </p>
    </Card>
  );
}
