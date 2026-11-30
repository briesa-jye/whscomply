import type { Subcontractor } from "../data";
import type { JurisdictionAdapter } from "./jurisdictions";
import type { Facility } from "./types";

export type DocketRead = {
  date: string;
  time: string;
  carrier: string;
  facility: string;
  material: string;
  quantity: number | null;
  unit: "t" | "m3" | "bin" | "";
  weighbridge: boolean;
  ticketNo: string;
  cost: number | null;
  levy: number | null;
  rego: string;
  confidence: Record<"date" | "carrier" | "facility" | "material" | "quantity" | "ticketNo" | "cost", number>;
};

/** Below this a field is shown as uncertain and needs a closer look. */
export const LOW_CONFIDENCE = 70;

const norm = (s: string) => s.toLowerCase().replace(/\(demo\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** The first listed item whose name appears in the text, or the text appears in the name. Returns "" when nothing fits. */
export function matchByName<T extends { id: string; name: string }>(text: string, list: T[]): string {
  const t = norm(text);
  if (!t) return "";
  return list.find((x) => norm(x.name) === t)?.id ?? list.find((x) => norm(x.name).includes(t) || t.includes(norm(x.name)))?.id ?? "";
}

/** Pick the material that best fits the words on the docket. A suggestion only. */
export function matchMaterial(text: string, a: JurisdictionAdapter): string {
  const t = norm(text);
  if (!t) return "";
  const words: [RegExp, string][] = [
    [/asbestos|acm|fibro/, "acm"], [/plasterboard|gyprock/, "plasterboard"], [/brick/, "brick"], [/concrete/, "concrete"], [/asphalt/, "asphalt"],
    [/contaminat/, "soil-contaminated"], [/soil|dirt|fill|clay|sand/, "soil-enm"], [/timber|wood/, "timber-clean"], [/steel|metal|iron|copper/, "metals"],
    [/glass/, "glass"], [/plastic/, "plastics"], [/cardboard|paper/, "cardboard"], [/green|garden|vegetation|tree/, "vegetation"], [/e waste|ewaste|electronic/, "ewaste"],
    [/paint|solvent|battery|batteries|chemical/, "hazardous-items"], [/mixed|general|c d|construction|demolition|waste/, "mixed"],
  ];
  const hit = words.find(([re]) => re.test(t))?.[1];
  return hit && a.materials.some((m) => m.id === hit) ? hit : "";
}

export function mapDocket(
  r: DocketRead,
  a: JurisdictionAdapter,
  facilities: Facility[],
  subs: Subcontractor[],
) {
  return {
    materialId: matchMaterial(r.material, a),
    facilityId: matchByName(r.facility, facilities.filter((f) => !f.deletedAt)),
    carrierId: matchByName(r.carrier, subs),
  };
}
