import type { Project, Subcontractor } from "../data";
import { adapterFor, factorSetFor } from "./jurisdictions";
import { classOf, currentEmissions, diversion, materialOf, round } from "./services";
import type { EnvState, WasteMovement } from "./types";

export type Block =
  | { kind: "text"; text: string }
  | { kind: "table"; heading: string; columns: string[]; rows: string[][] };

export type Report = { id: string; title: string; subtitle: string; blocks: Block[] };

export const REPORTS = [
  { id: "project", title: "Project waste report", sub: "Every load, with totals and diversion." },
  { id: "levy", title: "Levy and cost summary", sub: "Estimated levy against what the facility invoiced, and disposal cost." },
  { id: "diligence", title: "Lawful-disposal due-diligence report", sub: "Every load with its checks and evidence." },
  { id: "diversion", title: "Diversion and emissions summary", sub: "For client, tender and sustainability reporting." },
  { id: "audit", title: "Audit bundle", sub: "Everything above plus the rules used, for an ISO 14001 audit or a regulator request." },
] as const;

const t = (n: number | null, dp = 2) => (n === null ? "" : String(round(n, dp)));
const money = (n: number | null) => (n === null ? "not available" : `$${n.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

export function buildReport(
  id: (typeof REPORTS)[number]["id"],
  env: EnvState,
  ctx: { projects: Project[]; subs: Subcontractor[]; scopeId: string; asAt: string; target?: number | null },
): Report {
  const a = adapterFor(env.config.jurisdiction);
  const set = factorSetFor(env.config.factorSetId);
  const all = ctx.scopeId === "all";
  const loads = env.movements.filter((m) => !m.deletedAt && (all || m.projectId === ctx.scopeId));
  const pName = (pid: string) => ctx.projects.find((p) => p.id === pid)?.name ?? "";
  const mName = (m: WasteMovement) => materialOf(a, m.materialId)?.name ?? m.materialId;
  const fName = (m: WasteMovement) => env.facilities.find((f) => f.id === m.facilityId)?.name ?? "Not recorded";
  const cName = (m: WasteMovement) => m.carrierName || "Own vehicles";
  const cls = (m: WasteMovement) => {
    const c = env.classifications.find((x) => x.id === m.classificationId);
    const code = c?.confirmedClass ?? m.classCode;
    return `${classOf(a, code)?.name ?? code}${c?.confirmedClass ? "" : " (suggested)"}`;
  };
  const scope = all ? "All projects" : pName(ctx.scopeId);
  const note = (text: string): Block => ({ kind: "text", text });
  const disclaimer = note(`${a.disclaimer} Figures marked as estimates are estimates. As at ${ctx.asAt}.`);
  const d = diversion(env.movements.filter((m) => all || m.projectId === ctx.scopeId), ctx.target);
  const unverifiedNote = note(
    "Some rates, thresholds and emission factors used are not yet verified against their sources. The Rules and rates page lists each one with its source and status.",
  );

  const loadTable = (): Block => ({
    kind: "table",
    heading: "Loads",
    columns: ["Date", ...(all ? ["Project"] : []), "Material", "Class", "Tonnes", "Weight basis", "Destination", "Facility", "Carrier", "Ticket", "Status"],
    rows: loads.map((m) => [m.date, ...(all ? [pName(m.projectId)] : []), mName(m), cls(m), t(m.tonnes, 3), m.tonnesBasis, m.destination, fName(m), cName(m), m.ticketNo, m.status]),
  });

  const diversionBlocks = (): Block[] => [
    { kind: "table", heading: "Diversion from landfill", columns: ["Measure", "Value"], rows: [
      ["Total waste (t)", t(d.totalT, 3)], ["Landfill (t)", t(d.landfillT, 3)], ["Recycled (t)", t(d.recycledT, 3)], ["Reused (t)", t(d.reusedT, 3)],
      ["Transfer station, outcome not known (t)", t(d.transferT, 3)], ["Diverted from landfill", `${d.divertedPct}%`],
      ...(d.variance !== null ? [["Target", `${ctx.target}% (${d.variance >= 0 ? "+" : ""}${d.variance} points)`]] : []),
      ["Share of weight that is estimated, not weighed", `${d.estimatedShare}%`],
    ] },
    { kind: "table", heading: "By material", columns: ["Material", "Tonnes"], rows: d.byMaterial.map((x) => [materialOf(a, x.id)?.name ?? x.id, t(x.tonnes, 3)]) },
  ];

  const em = currentEmissions(env.emissions).filter((e) => loads.some((m) => m.id === e.movementId));
  const emBlock = (): Block[] => [
    { kind: "table", heading: "Emissions estimate", columns: ["Measure", "kg CO2-e"], rows: [
      ["Waste treatment", t(em.reduce((s, e) => s + e.wasteKg, 0), 1)], ["Transport (where distance recorded)", t(em.reduce((s, e) => s + e.transportKg, 0), 1)], ["Total", t(em.reduce((s, e) => s + e.totalKg, 0), 1)],
    ] },
    note(`Method: ${set.scope}. Waste weight by treatment times a factor, plus distance times weight times a transport factor where the distance was recorded. Factor set: ${set.name} (${set.status}). Only verified loads are counted (${em.length} of ${loads.length}). These are estimates and are not audited figures.${set.status === "draft" ? " The factors in this set are placeholders and must be replaced from the published tables before use in reporting." : ""}`),
  ];

  const levyTable = (): Block => ({
    kind: "table",
    heading: "Levy and cost",
    columns: ["Date", "Material", "Tonnes", "Levy estimate", "Levy invoiced", "Cost"],
    rows: loads.map((m) => [m.date, mName(m), t(m.tonnes, 3), m.levyEstimate === null ? (m.levyLiable ? "rate not loaded" : "not liable") : money(m.levyEstimate), m.levyInvoiced === null ? "" : money(m.levyInvoiced), m.cost === null ? "" : money(m.cost)]),
  });

  const diligence = (): Block[] =>
    loads.map((m) => ({
      kind: "table" as const,
      heading: `${m.date} · ${mName(m)} · ${t(m.tonnes, 3)} t · ${m.status}${m.verifiedBy ? ` · verified by ${m.verifiedBy} ${m.verifiedAt ?? ""}` : ""}`,
      columns: ["Check", "Result", "Why", "Next step"],
      rows: (m.checks?.items ?? []).map((i) => [i.label, i.level, i.reason, i.next ?? ""]).concat([["Evidence", "", m.files.length ? m.files.map((f) => f.name).join(", ") : "No docket attached", ""]]),
    }));

  const bundle = (): Block[] => [
    { kind: "table", heading: "Facilities", columns: ["Name", "Licence", "Accepts", "Verified"], rows: env.facilities.filter((f) => !f.deletedAt).map((f) => [f.name, f.licenceNo, f.accepts.map((c) => classOf(a, c)?.name ?? c).join("; "), f.verifiedAt ? `${f.verifiedAt} by ${f.verifiedBy}` : "Not verified"]) },
    { kind: "table", heading: "Carriers", columns: ["Carrier", "ABN checked", "EPA licence", "Expires"], rows: env.carriers.map((c) => [ctx.subs.find((s) => s.id === c.subId)?.name ?? c.subId, c.abnCheckedAt ? `${c.abnCheckedAt} (${c.abnActive ? "active" : "not active"})` : "Not checked", c.eplNo || "None recorded", c.eplExpires ?? ""]) },
    { kind: "table", heading: "Class confirmations", columns: ["Load", "Suggested", "Confirmed", "By", "When"], rows: loads.map((m) => { const c = env.classifications.find((x) => x.id === m.classificationId); return [`${m.date} ${mName(m)}`, classOf(a, c?.suggestedClass ?? "")?.name ?? "", c?.confirmedClass ? classOf(a, c.confirmedClass)?.name ?? c.confirmedClass : "Not confirmed", c?.confirmedBy ?? "", c?.confirmedAt ?? ""]; }) },
    { kind: "table", heading: "Tracking records", columns: ["Load", "Required", "EPA reference", "Confirmed by"], rows: loads.map((m) => { const tr = env.tracking.find((x) => x.id === m.trackingId); return [`${m.date} ${mName(m)}`, tr?.required ? "Yes" : "No", tr?.externalRef ?? "", tr?.confirmedBy ?? ""]; }) },
    { kind: "table", heading: "Edits", columns: ["Load", "Revision", "When", "By", "What changed"], rows: loads.flatMap((m) => m.revisions.map((r) => [`${m.date} ${mName(m)}`, String(r.rev), r.at, r.by, r.summary])) },
    { kind: "table", heading: "Rules used", columns: ["Item", "Source", "Verified"], rows: [
      ...a.levyRates.map((r) => [`Levy ${r.area} ${r.effectiveFrom} to ${r.effectiveTo ?? "now"}: $${r.ratePerTonne}/t`, r.source.doc, r.source.verified ? "Yes" : "No"]),
      ...a.tracking.map((r) => [`Tracking: ${r.requirement}`, r.source.doc, r.source.verified ? "Yes" : "No"]),
      [`Emission factors: ${set.name}`, set.source.doc, set.source.verified ? "Yes" : "No"],
    ] },
    note(`Records are kept for at least ${env.config.retentionYears} years by default. Edits create a new revision and the earlier version is kept. Deleted loads stay on record, marked deleted.`),
  ];

  const R: Record<string, () => Block[]> = {
    project: () => [loadTable(), ...diversionBlocks()],
    levy: () => [levyTable(), note("Levy figures are estimates. The facility invoices the actual levy. A blank estimate means no rate is loaded for that date, or the load is not levy-liable.")],
    diligence,
    diversion: () => [...diversionBlocks(), ...emBlock()],
    audit: () => [loadTable(), ...diversionBlocks(), levyTable(), ...emBlock(), ...diligence(), ...bundle()],
  };
  const meta = REPORTS.find((r) => r.id === id)!;
  return { id, title: meta.title, subtitle: `${scope} · as at ${ctx.asAt}`, blocks: [...R[id](), unverifiedNote, disclaimer] };
}

const q = (s: string) => `"${s.replace(/"/g, '""')}"`;

/** One CSV for the whole report: each table follows its heading, separated by a blank line. */
export function reportCsv(r: Report) {
  const lines: string[] = [q(r.title), q(r.subtitle), ""];
  for (const b of r.blocks) {
    if (b.kind === "text") lines.push(q(b.text), "");
    else lines.push(q(b.heading), b.columns.map(q).join(","), ...b.rows.map((row) => row.map(q).join(",")), "");
  }
  return lines.join("\n");
}
