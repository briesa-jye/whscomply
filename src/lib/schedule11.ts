import { hCodes, type Chemical, type DgInfo } from "./data";

/**
 * Placard and manifest quantities for hazardous chemicals: Schedule 11, Table 11.1 of the
 * model WHS Regulations, as published by Safe Work Australia (the table also lists the ADG
 * equivalent of each row). South Australia has its own dangerous substances scheme.
 *
 * Quantities are totals for a workplace (here, one project site) in litres or kilograms, and the
 * duty starts when the total EXCEEDS the figure. A placard is needed above the placard quantity.
 * A manifest, and notice to the regulator, is needed above the manifest quantity.
 */
export type S11Item = {
  item: number;
  hazard: string;
  category: string;
  placard: number;
  manifest: number;
  /** the ADG class the row corresponds to */
  adg: string;
  /** gases are counted by water capacity in litres */
  gas?: boolean;
};

const row = (
  item: number,
  hazard: string,
  category: string,
  placard: number,
  manifest: number,
  adg: string,
  gas = false,
): S11Item => ({ item, hazard, category, placard, manifest, adg, gas });

export const S11_ITEMS: S11Item[] = [
  row(1, "Flammable gases", "Category 1A or 1B", 200, 5000, "2.1", true),
  row(2, "Gases under pressure", "Acute toxicity", 50, 500, "2.3", true),
  row(3, "Gases under pressure", "Skin corrosion", 50, 500, "2.3", true),
  row(4, "Gases under pressure", "Not specified elsewhere", 1000, 10000, "2.2", true),
  row(5, "Aerosols", "Category 1, 2 or 3", 5000, 10000, "2.1 or 2.2", true),
  row(6, "Flammable liquids", "Category 1", 50, 500, "3 (PG I)"),
  row(7, "Flammable liquids", "Category 2", 250, 2500, "3 (PG II)"),
  row(8, "Flammable liquids", "Category 3", 1000, 10000, "3 (PG III)"),
  row(10, "Flammable liquids", "Category 4", 10000, 100000, "Not ADG class 3"),
  row(11, "Self-reactive substances", "Type A", 5, 50, "Too dangerous to transport"),
  row(12, "Self-reactive substances", "Type B", 50, 500, "4.1 (Type B)"),
  row(13, "Self-reactive substances", "Type C to F", 250, 2500, "4.1 (Type C to F)"),
  row(14, "Flammable solids", "Category 1", 250, 2500, "4.1 (PG II)"),
  row(15, "Flammable solids", "Category 2", 1000, 10000, "4.1 (PG III)"),
  row(17, "Pyrophoric substances", "Category 1", 50, 500, "4.2 (PG I)"),
  row(18, "Self-heating substances", "Category 1", 250, 2500, "4.2 (PG II)"),
  row(19, "Self-heating substances", "Category 2", 1000, 10000, "4.2 (PG III)"),
  row(21, "Dangerous when wet", "Category 1", 50, 500, "4.3 (PG I)"),
  row(22, "Dangerous when wet", "Category 2", 250, 2500, "4.3 (PG II)"),
  row(23, "Dangerous when wet", "Category 3", 1000, 10000, "4.3 (PG III)"),
  row(25, "Oxidising substances", "Category 1", 50, 500, "5.1 (PG I)"),
  row(26, "Oxidising substances", "Category 2", 250, 2500, "5.1 (PG II)"),
  row(27, "Oxidising substances", "Category 3", 1000, 10000, "5.1 (PG III)"),
  row(29, "Organic peroxides", "Type A", 5, 50, "Too dangerous to transport"),
  row(30, "Organic peroxides", "Type B", 50, 500, "5.2 (Type B)"),
  row(31, "Organic peroxides", "Type C to F", 250, 2500, "5.2 (Type C to F)"),
  row(33, "Acute toxicity", "Category 1", 50, 500, "6.1 (PG I)"),
  row(34, "Acute toxicity", "Category 2", 250, 2500, "6.1 (PG II)"),
  row(35, "Acute toxicity", "Category 3", 1000, 10000, "6.1 (PG III)"),
  row(37, "Skin corrosion", "Category 1A", 50, 500, "8 (PG I)"),
  row(38, "Skin corrosion", "Category 1B", 250, 2500, "8 (PG II)"),
  row(39, "Skin corrosion", "Category 1C", 1000, 10000, "8 (PG III)"),
  row(40, "Corrosive to metals", "Category 1", 1000, 10000, "8 (PG III)"),
  row(42, "Unstable explosives", "", 5, 50, "Too dangerous to transport"),
];

const BY_ITEM = new Map(S11_ITEMS.map((x) => [x.item, x]));
export const s11 = (n: number) => BY_ITEM.get(n);
export const s11Label = (n: number) => {
  const x = BY_ITEM.get(n);
  return x ? (x.category ? `${x.hazard}, ${x.category}` : x.hazard) : "";
};

/** "Any mix of chemicals from these items": the table's combined quantities. */
const MIXES: { items: number[]; placard: number; manifest: number; label: string }[] = [
  { items: [6, 7, 8], placard: 1000, manifest: 10000, label: "Flammable liquids, any mix of categories 1 to 3" },
  { items: [12, 13, 14, 15], placard: 1000, manifest: 10000, label: "Self-reactive and flammable solids, any mix" },
  { items: [17, 18, 19], placard: 1000, manifest: 10000, label: "Pyrophoric and self-heating, any mix" },
  { items: [21, 22, 23], placard: 1000, manifest: 10000, label: "Dangerous when wet, any mix" },
  { items: [25, 26, 27], placard: 1000, manifest: 10000, label: "Oxidising substances, any mix" },
  { items: [30, 31], placard: 250, manifest: 2500, label: "Organic peroxides, any mix" },
  { items: [33, 34, 35], placard: 1000, manifest: 10000, label: "Acute toxicity, any mix" },
  { items: [37, 38, 39, 40], placard: 1000, manifest: 10000, label: "Corrosives, any mix" },
  { items: [11, 29, 42], placard: 5, manifest: 50, label: "Self-reactive, organic peroxide and unstable explosives, any mix" },
];

const groupOf = (n: number) =>
  n === 1
    ? "flamGas"
    : n <= 4
      ? "gas"
      : n === 5
        ? "aerosol"
        : n <= 10
          ? "flamLiquid"
          : n <= 13
            ? "selfReactive"
            : n <= 15
              ? "flamSolid"
              : n === 17
                ? "pyro"
                : n <= 19
                  ? "selfHeat"
                  : n <= 23
                    ? "wet"
                    : n <= 27
                      ? "oxidiser"
                      : n <= 31
                        ? "peroxide"
                        : n <= 35
                          ? "toxic"
                          : n <= 39
                            ? "corrosive"
                            : n === 40
                              ? "metalCorrosive"
                              : "unstable";

/** The rows an ADG packing group points to, from the I, II and III rows. 0 means no such row. */
function byPg(pg: DgInfo["packingGroup"], rows: [number, number, number]): number[] {
  const all = rows.filter((x) => x > 0);
  const pick = pg === "I" ? rows[0] : pg === "II" ? rows[1] : pg === "III" ? rows[2] : 0;
  return pick > 0 ? [pick] : all;
}

/** Rows suggested by the ADG class and packing group in section 14. */
function fromAdg(d: DgInfo, codes: string[]): number[][] {
  if (d.dg !== true) return [];
  const sr = codes.includes("H240") || codes.includes("H241") || codes.includes("H242");
  switch (d.dgClass) {
    case "2.1":
      return [[1]];
    case "2.2":
      return [[4]];
    case "2.3":
      return [[2]];
    case "3":
      return [byPg(d.packingGroup, [6, 7, 8])];
    case "4.1":
      return sr ? [] : [byPg(d.packingGroup, [0, 14, 15])];
    case "4.2":
      return [byPg(d.packingGroup, [17, 18, 19])];
    case "4.3":
      return [byPg(d.packingGroup, [21, 22, 23])];
    case "5.1":
      return [byPg(d.packingGroup, [25, 26, 27])];
    case "5.2":
      return codes.some((c) => ["H240", "H241", "H242"].includes(c)) ? [] : [[30, 31]];
    case "6.1":
      return [byPg(d.packingGroup, [33, 34, 35])];
    case "8":
      return [byPg(d.packingGroup, [37, 38, 39])];
    default:
      return [];
  }
}

/** Rows suggested by the GHS hazard statements in section 2. */
function fromGhs(d: DgInfo, codes: string[]): number[][] {
  const has = (...c: string[]) => c.some((x) => codes.includes(x));
  const peroxide = d.dg === true && d.dgClass === "5.2";
  const gas = has("H280", "H281") || d.dgClass.startsWith("2.");
  const out: number[][] = [];
  if (has("H200")) out.push([42]);
  if (has("H220")) out.push([1]);
  if (has("H222", "H223", "H229")) out.push([5]);
  if (has("H224")) out.push([6]);
  if (has("H225")) out.push([7]);
  if (has("H226")) out.push([8]);
  if (has("H227")) out.push([10]);
  if (has("H228")) out.push([14, 15]);
  // H240 to H242 are self-reactive substances or organic peroxides, the ADG class tells which
  const type = has("H240") ? 0 : has("H241") ? 1 : has("H242") ? 2 : -1;
  if (type >= 0) out.push(peroxide ? [[29, 30, 31][type]] : [[11, 12, 13][type]]);
  if (has("H250")) out.push([17]);
  if (has("H251")) out.push([18]);
  if (has("H252")) out.push([19]);
  if (has("H260")) out.push([21]);
  if (has("H261")) out.push([22, 23]);
  if (has("H270", "H280", "H281")) out.push([4]);
  if (has("H271")) out.push([25]);
  if (has("H272")) out.push([26, 27]);
  if (has("H290")) out.push([40]);
  if (gas && has("H330", "H331", "H332")) out.push([2]);
  else {
    if (has("H300", "H310", "H330")) out.push([33, 34]);
    if (has("H301", "H311", "H331")) out.push([35]);
  }
  if (gas && has("H314")) out.push([3]);
  else if (has("H314")) out.push([37, 38, 39]);
  return out;
}

export type ChemItem = {
  item: number;
  /** a category had to be assumed (the lowest, so the strictest) because the SDS data was not specific enough */
  assumed: boolean;
};

const strictest = (a: number, b: number) => {
  const x = BY_ITEM.get(a);
  const y = BY_ITEM.get(b);
  return x && y && (y.placard < x.placard || (y.placard === x.placard && y.manifest < x.manifest))
    ? b
    : a;
};

/**
 * Which Table 11.1 rows a chemical falls in. A chemical can fall in several, one per hazard
 * class. The category comes from the ADG packing group and the GHS statements. If the data does
 * not settle it (for example H225 says category 2 but a packing group is missing), the strictest
 * candidate is used and flagged as assumed, never the most lenient.
 */
export function chemicalS11(c: Pick<Chemical, "dg">): ChemItem[] | null {
  const d = c.dg;
  if (!d || (d.dg === null && hCodes(d.hStatements).length === 0)) return null;
  const codes = hCodes(d.hStatements);
  const groups = new Map<string, number[][]>();
  for (const cand of [...fromAdg(d, codes), ...fromGhs(d, codes)]) {
    if (cand.length === 0) continue;
    const g = groupOf(cand[0]);
    groups.set(g, [...(groups.get(g) ?? []), cand]);
  }
  const out: ChemItem[] = [];
  for (const cands of groups.values()) {
    const single = cands.filter((x) => x.length === 1).map((x) => x[0]);
    if (single.length > 0)
      out.push({ item: single.reduce(strictest), assumed: false });
    else
      out.push({
        item: [...new Set(cands.flat())].reduce(strictest),
        assumed: true,
      });
  }
  return out.sort((a, b) => a.item - b.item);
}

/**
 * The quantity written on the register, in litres or kilograms (counted alike, which suits
 * liquids and solids sold by the pack). "4 x 20 L" is 80 and "2 x 500 mL" is 1. Null when no
 * number with a unit can be found.
 */
export function parseQuantity(text: string): number | null {
  const re =
    /(\d+(?:\.\d+)?)\s*(?:x|×|\*)\s*(\d+(?:\.\d+)?)\s*(kg|g|t|ml|l|litres?|liters?)\b|(\d+(?:\.\d+)?)\s*(kg|g|t|ml|l|litres?|liters?)\b/g;
  const to = (u: string) =>
    u === "ml" || u === "g" ? 0.001 : u === "t" ? 1000 : 1;
  let total = 0;
  let found = false;
  for (const m of text.toLowerCase().replace(/,/g, "").matchAll(re)) {
    found = true;
    total += m[1]
      ? Number(m[1]) * Number(m[2]) * to(m[3])
      : Number(m[4]) * to(m[5]);
  }
  return found ? total : null;
}

export type S11Status = "ok" | "near" | "placard" | "manifest";
const RANK: Record<S11Status, number> = { ok: 0, near: 1, placard: 2, manifest: 3 };

/** Within 80% of the placard quantity counts as nearing it. */
export const S11_NEAR = 0.8;

export const s11Status = (total: number, placard: number, manifest: number): S11Status =>
  total > manifest
    ? "manifest"
    : total > placard
      ? "placard"
      : total >= placard * S11_NEAR
        ? "near"
        : "ok";

export type S11Row = {
  key: string;
  label: string;
  items: number[];
  total: number;
  placard: number;
  manifest: number;
  status: S11Status;
  mix: boolean;
  gas: boolean;
  assumed: boolean;
  chemicals: { id: string; name: string; qty: number }[];
};

export type S11Site = {
  rows: S11Row[];
  status: S11Status;
  /** in use, classified, but the quantity has no readable number and unit */
  unreadable: Chemical[];
  /** in use, but not yet classified, so its hazard classes are not counted */
  unclassified: Chemical[];
};

/** The totals for one site: every in-use chemical added up against Table 11.1. */
export function siteS11(chemicals: Chemical[]): S11Site {
  const totals = new Map<
    number,
    { total: number; assumed: boolean; chems: S11Row["chemicals"] }
  >();
  const unreadable: Chemical[] = [];
  const unclassified: Chemical[] = [];
  for (const c of chemicals) {
    if (c.status !== "In use") continue;
    const items = chemicalS11(c);
    if (items === null) {
      unclassified.push(c);
      continue;
    }
    if (items.length === 0) continue;
    const qty = parseQuantity(c.quantity);
    if (qty === null) {
      unreadable.push(c);
      continue;
    }
    for (const it of items) {
      const t = totals.get(it.item) ?? { total: 0, assumed: false, chems: [] };
      t.total += qty;
      t.assumed ||= it.assumed;
      t.chems.push({ id: c.id, name: c.name, qty });
      totals.set(it.item, t);
    }
  }
  const rows: S11Row[] = [];
  for (const [item, t] of totals) {
    const x = BY_ITEM.get(item);
    if (!x) continue;
    rows.push({
      key: `i${item}`,
      label: s11Label(item),
      items: [item],
      total: t.total,
      placard: x.placard,
      manifest: x.manifest,
      status: s11Status(t.total, x.placard, x.manifest),
      mix: false,
      gas: !!x.gas,
      assumed: t.assumed,
      chemicals: t.chems,
    });
  }
  for (const m of MIXES) {
    const hit = m.items.filter((i) => totals.has(i));
    if (hit.length < 2) continue;
    // the mix rule only applies where none of the items is over its own quantity
    if (
      hit.some((i) => {
        const x = BY_ITEM.get(i);
        return !!x && (totals.get(i)?.total ?? 0) > x.placard;
      })
    )
      continue;
    // a chemical in two rows of one mix is only counted once
    const chemicals = [
      ...new Map(
        hit.flatMap((i) => totals.get(i)?.chems ?? []).map((c) => [c.id, c]),
      ).values(),
    ];
    const total = chemicals.reduce((n, c) => n + c.qty, 0);
    rows.push({
      key: `m${m.items[0]}`,
      label: m.label,
      items: hit,
      total,
      placard: m.placard,
      manifest: m.manifest,
      status: s11Status(total, m.placard, m.manifest),
      mix: true,
      gas: false,
      assumed: hit.some((i) => totals.get(i)?.assumed),
      chemicals,
    });
  }
  rows.sort((a, b) => RANK[b.status] - RANK[a.status] || a.items[0] - b.items[0]);
  const status = rows.reduce<S11Status>(
    (w, r) => (RANK[r.status] > RANK[w] ? r.status : w),
    "ok",
  );
  return { rows, status, unreadable, unclassified };
}

/** Plain words for what each level means. */
export const S11_DUTY: Record<S11Status, string> = {
  ok: "Below the placard quantity.",
  near: "Close to the placard quantity.",
  placard: "Above the placard quantity: placards are needed.",
  manifest:
    "Above the manifest quantity: placards, a manifest and notice to the regulator are needed.",
};
