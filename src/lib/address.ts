/**
 * Address suggestions while a street address is typed. NSW comes from the state's own free data, which also knows the
 * suburb, postcode, council and lot of a property. Other states come from Photon, a search over OpenStreetMap.
 */
import type { LatLng } from "./geo";

export type AddressHit = {
  label: string;
  at: LatLng;
  source: "nsw" | "osm";
  street: string;
  suburb: string;
  state: string;
  postcode: string;
};

export type AddressFill = { address: string; suburb: string; state: string; postcode: string; council: string; lot: string };

const NSW = "https://portal.spatial.nsw.gov.au/server/rest/services";

const STREET_TYPES: Record<string, string> = {
  ALY: "ALLEY", AV: "AVENUE", AVE: "AVENUE", BVD: "BOULEVARD", BLVD: "BOULEVARD", CCT: "CIRCUIT", CL: "CLOSE",
  CR: "CRESCENT", CRES: "CRESCENT", CT: "COURT", DR: "DRIVE", ESP: "ESPLANADE", GR: "GROVE", HWY: "HIGHWAY",
  LN: "LANE", PDE: "PARADE", PKWY: "PARKWAY", PL: "PLACE", RD: "ROAD", ST: "STREET", SQ: "SQUARE", TCE: "TERRACE",
  WY: "WAY",
};

const UNIT = /^\s*((?:unit|shop|suite|level|lot)\s+\w+[\s,]+|\w+\s*\/\s*)/i;

/** "2/63 osborne pde" → the unit "2/" and the start of the address the way NSW writes it, "63 OSBORNE PARADE". */
export function nswPrefix(typed: string): { unit: string; prefix: string } | null {
  const unit = typed.match(UNIT)?.[0] ?? "";
  const words = typed
    .slice(unit.length)
    .toUpperCase()
    .replace(/[.,]/g, " ")
    .replace(/\b(AUSTRALIA|NSW)\b|\b\d{4}\s*$/g, " ")
    .replace(/[^A-Z0-9' -]/g, " ")
    .trim()
    .split(/\s+/);
  // a street number and at least three letters of the street, or the list would be the whole state
  if (!/^\d+[A-Z]?(-\d+[A-Z]?)?$/.test(words[0]) || words.slice(1).join("").length < 3) return null;
  return { unit: unit.trim(), prefix: words.map((w, i) => (i >= 2 ? (STREET_TYPES[w] ?? w) : w)).join(" ") };
}

/** "22 MCDONALD ST O'CONNOR" → "22 McDonald St O'Connor". */
export const titleCase = (s: string) =>
  s
    .toLowerCase()
    .replace(/(^|[\s/'-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase())
    .replace(/\bMc([a-z])/g, (_, c: string) => `Mc${c.toUpperCase()}`)
    .replace(/'S\b/g, "'s");

/** "4//DP28027" → "Lot 4 DP28027", with the section when there is one. */
export function lotLabel(lotId: string) {
  const [lot, section, plan] = lotId.split("/");
  if (!lot || !plan) return "";
  return `Lot ${lot}${section ? ` Section ${section}` : ""} ${plan.replace(/^([A-Z]+)/, "$1 ")}`;
}

/** The street part of a full NSW address, once its suburb is known. */
export function streetOf(full: string, suburb: string) {
  const tail = ` ${suburb.toUpperCase()}`;
  return suburb && full.toUpperCase().endsWith(tail) ? full.slice(0, -tail.length) : full;
}

async function json<T>(url: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const limit = AbortSignal.timeout(8_000);
  const res = await fetch(`${url}?${new URLSearchParams(params)}`, { signal: signal ? AbortSignal.any([signal, limit]) : limit });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as T;
}

async function fromNsw(typed: string, signal?: AbortSignal): Promise<AddressHit[]> {
  const q = nswPrefix(typed);
  if (!q) return [];
  const data = await json<{ features?: { attributes: { address: string }; geometry: { x: number; y: number } }[] }>(
    `${NSW}/NSW_Geocoded_Addressing_Theme/FeatureServer/1/query`,
    { where: `address LIKE '${q.prefix.replace(/'/g, "''")}%'`, outFields: "address", outSR: "4326", resultRecordCount: "6", f: "json" },
    signal,
  );
  return (data.features ?? []).map((f) => {
    const unit = q.unit ? (q.unit.endsWith("/") ? q.unit.replace(/\s+/g, "") : `${titleCase(q.unit.replace(/,$/, ""))} `) : "";
    const full = unit + titleCase(f.attributes.address);
    return { label: `${full}, NSW`, at: { lat: f.geometry.y, lng: f.geometry.x }, source: "nsw", street: full, suburb: "", state: "NSW", postcode: "" };
  });
}

type Photon = {
  features?: {
    geometry: { coordinates: [number, number] };
    properties: { name?: string; housenumber?: string; street?: string; district?: string; city?: string; state?: string; postcode?: string; type?: string };
  }[];
};

const STATE_CODES: Record<string, string> = {
  "new south wales": "NSW", victoria: "VIC", queensland: "QLD", "western australia": "WA", "south australia": "SA",
  tasmania: "TAS", "australian capital territory": "ACT", "northern territory": "NT",
};

export function photonHits(data: Photon): AddressHit[] {
  return (data.features ?? []).flatMap((f) => {
    const p = f.properties;
    const road = p.street ?? (p.type === "street" ? p.name : undefined);
    const state = STATE_CODES[p.state?.toLowerCase() ?? ""] ?? p.state ?? "";
    if (!road || !state) return [];
    const street = [p.housenumber, road].filter(Boolean).join(" ");
    const suburb = p.district ?? p.city ?? "";
    const label = [street, suburb, [state, p.postcode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    return [{ label, at: { lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }, source: "osm" as const, street, suburb, state, postcode: p.postcode ?? "" }];
  });
}

const fromPhoton = async (typed: string, signal?: AbortSignal) =>
  photonHits(await json<Photon>("https://photon.komoot.io/api/", { q: typed, limit: "6", bbox: "112,-44,154,-9" }, signal));

/** Up to eight suggestions, NSW properties first. Throws only when neither service can be reached. */
export async function searchAddresses(typed: string, signal?: AbortSignal): Promise<AddressHit[]> {
  const q = typed.trim().replace(/\s+/g, " ");
  if (q.length < 5) return [];
  const [nsw, osm] = await Promise.allSettled([fromNsw(q, signal), fromPhoton(q, signal)]);
  if (nsw.status === "rejected" && osm.status === "rejected") throw new Error("Address search is not available.");
  const own = nsw.status === "fulfilled" ? nsw.value : [];
  const other = osm.status === "fulfilled" ? osm.value.filter((h) => !own.length || h.state !== "NSW") : [];
  const seen = new Set<string>();
  return [...own, ...other].filter((h) => !seen.has(h.label.toLowerCase()) && !!seen.add(h.label.toLowerCase())).slice(0, 8);
}

/** Everything about the picked address that can be filled in. Parts that cannot be found are left empty. */
export async function addressDetails(hit: AddressHit, signal?: AbortSignal): Promise<AddressFill> {
  const fill = { address: hit.street, suburb: hit.suburb, state: hit.state, postcode: hit.postcode, council: "", lot: "" };
  if (hit.source !== "nsw") return fill;
  const at = async <T>(layer: string): Promise<Partial<T>> => {
    const data = await json<{ features?: { attributes: T }[] }>(
      `${NSW}/${layer}/query`,
      { geometry: `${hit.at.lng},${hit.at.lat}`, geometryType: "esriGeometryPoint", inSR: "4326", spatialRel: "esriSpatialRelIntersects", outFields: "*", returnGeometry: "false", f: "json" },
      signal,
    ).catch(() => ({ features: [] }));
    return data.features?.[0]?.attributes ?? {};
  };
  const [place, area, lot] = await Promise.all([
    at<{ suburbname: string; postcode: number }>("NSW_Administrative_Boundaries_Theme/FeatureServer/2"),
    at<{ councilname: string }>("NSW_Administrative_Boundaries_Theme/FeatureServer/8"),
    at<{ lotidstring: string }>("NSW_Land_Parcel_Property_Theme/FeatureServer/8"),
  ]);
  const suburb = titleCase(place.suburbname ?? "");
  return {
    ...fill,
    address: streetOf(hit.street, suburb),
    suburb,
    postcode: place.postcode ? String(place.postcode) : "",
    council: titleCase(area.councilname ?? ""),
    lot: lotLabel(lot.lotidstring ?? ""),
  };
}
