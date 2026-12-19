/**
 * The subcontractor passport: one compliance profile a subcontractor keeps once and shows to any builder.
 * Built from what the subcontractor already holds (documents, prequalification, crew and tickets), with a
 * single readiness result and a plain-text summary they can share. Pure functions.
 */

import { DOC_KINDS, expiryOf, hasWhiteCard, type Subcontractor, type Worker } from "./data";
import { fmtDate } from "./format";

export type PassportItem = {
  id: string;
  label: string;
  state: "ok" | "watch" | "missing";
  detail: string;
};

export type Passport = {
  /** 0 to 100: the share of items in order */
  score: number;
  level: "ready" | "nearly" | "not-ready";
  items: PassportItem[];
  crew: number;
};

/** Documents every builder asks for. The licence and safety policy count as one each. */
export const REQUIRED_DOCS = DOC_KINDS.filter((k) => k !== "Prequalification form");

export function passportFor(sub: Pick<Subcontractor, "docs" | "prequal">, crew: Pick<Worker, "tickets">[], warn = 30): Passport {
  const items: PassportItem[] = [];

  for (const kind of REQUIRED_DOCS) {
    const d = sub.docs.find((x) => x.kind === kind);
    if (!d) {
      items.push({ id: `doc-${kind}`, label: kind, state: "missing", detail: "Not on file." });
      continue;
    }
    const e = expiryOf(d.expires, warn);
    items.push(
      e === "expired"
        ? { id: `doc-${kind}`, label: kind, state: "missing", detail: `Expired ${fmtDate(d.expires!)}.` }
        : e === "soon"
          ? { id: `doc-${kind}`, label: kind, state: "watch", detail: `Expires ${fmtDate(d.expires!)}.` }
          : { id: `doc-${kind}`, label: kind, state: "ok", detail: d.expires ? `Valid to ${fmtDate(d.expires)}.` : "On file." },
    );
  }

  const pre = sub.prequal ?? [];
  if (pre.length) {
    const left = pre.filter((x) => !x.done).length;
    items.push(left ? { id: "prequal", label: "Prequalification", state: "watch", detail: `${left} of ${pre.length} checks left.` } : { id: "prequal", label: "Prequalification", state: "ok", detail: "All checks passed." });
  }

  if (crew.length) {
    const noCard = crew.filter((w) => !hasWhiteCard(w)).length;
    const lapsed = crew.filter((w) => w.tickets.some((t) => expiryOf(t.expires, warn) === "expired")).length;
    const soon = crew.filter((w) => w.tickets.some((t) => expiryOf(t.expires, warn) === "soon")).length;
    items.push(
      noCard
        ? { id: "crew", label: "Crew tickets", state: "missing", detail: `${noCard} of ${crew.length} without a white card.` }
        : lapsed
          ? { id: "crew", label: "Crew tickets", state: "missing", detail: `${lapsed} of ${crew.length} with an expired ticket.` }
          : soon
            ? { id: "crew", label: "Crew tickets", state: "watch", detail: `${soon} of ${crew.length} with a ticket expiring soon.` }
            : { id: "crew", label: "Crew tickets", state: "ok", detail: `${crew.length} workers, tickets valid.` },
    );
  } else {
    items.push({ id: "crew", label: "Crew tickets", state: "watch", detail: "No workers added yet." });
  }

  const points = items.reduce((a, i) => a + (i.state === "ok" ? 1 : i.state === "watch" ? 0.5 : 0), 0);
  const score = Math.round((points / items.length) * 100);
  const level = items.some((i) => i.state === "missing") ? "not-ready" : items.some((i) => i.state === "watch") ? "nearly" : "ready";
  return { score, level, items, crew: crew.length };
}

export const LEVEL_TEXT = { ready: "Ready to work", nearly: "Nearly ready", "not-ready": "Not ready" } as const;

/** What a subcontractor sends a builder: plain text that reads the same in an email or a message. */
export function passportText(name: string, trade: string, p: Passport, today: string): string {
  const mark = { ok: "OK", watch: "Check", missing: "Missing" } as const;
  return [
    `${name} (${trade}): compliance passport as at ${fmtDate(today)}`,
    `${LEVEL_TEXT[p.level]}, ${p.score}% in order`,
    "",
    ...p.items.map((i) => `${mark[i.state]}: ${i.label}. ${i.detail}`),
  ].join("\n");
}
