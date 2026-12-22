import { expiryOf, PREQUAL_ITEMS, type Subcontractor } from "./data";

export type SubOverview = {
  /** how the contractor stands: lapsed paperwork outranks everything */
  level: "lapsed" | "approved" | "pending";
  label: "Paperwork lapsed" | "Approved" | "Pending";
  docs: number;
  lapsed: number;
  soon: number;
  prequalDone: number;
  prequalTotal: number;
  /** the line under the name: what needs attention, or that nothing does */
  summary: string;
};

/** A contractor's prequalification checks. One saved without a list shows the standard ones, all done if it was approved. */
export function prequalOf(x: Pick<Subcontractor, "prequal" | "approved">) {
  return x.prequal ?? PREQUAL_ITEMS.map((text, n) => ({ id: `q${n}`, text, done: x.approved }));
}

/** The brief overview for a list of contractors: status, documents that are lapsed or running out, and prequalification. */
export function subOverview(x: Pick<Subcontractor, "approved" | "docs" | "prequal">, warnDays: number): SubOverview {
  const states = x.docs.map((d) => expiryOf(d.expires, warnDays));
  const lapsed = states.filter((s) => s === "expired").length;
  const soon = states.filter((s) => s === "soon").length;
  const q = prequalOf(x);
  const prequalDone = q.filter((i) => i.done).length;
  const level = lapsed ? "lapsed" : x.approved ? "approved" : "pending";
  const parts: string[] = [];
  if (lapsed) parts.push(`${lapsed} ${lapsed === 1 ? "document" : "documents"} lapsed`);
  if (soon) parts.push(`${soon} running out`);
  if (!x.approved && prequalDone < q.length) parts.push(`${prequalDone} of ${q.length} prequalification checks done`);
  if (x.docs.length === 0) parts.push("no documents on file");
  return {
    level,
    label: level === "lapsed" ? "Paperwork lapsed" : level === "approved" ? "Approved" : "Pending",
    docs: x.docs.length,
    lapsed,
    soon,
    prequalDone,
    prequalTotal: q.length,
    summary: parts.length ? parts.join(", ") : "Documents current",
  };
}
