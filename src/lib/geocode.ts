/**
 * Finding a site from its address. NSW addresses are looked up in the state's own free address and property data,
 * which knows each house and its block. Everywhere else falls back to OpenStreetMap, which often only knows the street.
 */
import { insidePerimeter, metresToEdge, type LatLng } from "./geo";

export type Located = { at: LatLng; exact: boolean };

const STREET_TYPES: Record<string, string> = {
  ALY: "ALLEY", AV: "AVENUE", AVE: "AVENUE", BVD: "BOULEVARD", BLVD: "BOULEVARD", CCT: "CIRCUIT", CL: "CLOSE",
  CR: "CRESCENT", CRES: "CRESCENT", CT: "COURT", DR: "DRIVE", ESP: "ESPLANADE", GR: "GROVE", HWY: "HIGHWAY",
  LN: "LANE", PDE: "PARADE", PKWY: "PARKWAY", PL: "PLACE", RD: "ROAD", ST: "STREET", SQ: "SQUARE", TCE: "TERRACE",
  WY: "WAY",
};

/** The box around NSW and the ACT, where the state's aerial photos and property lines exist. */
export const inNsw = (p: LatLng) => p.lat > -37.6 && p.lat < -28.1 && p.lng > 140.9 && p.lng < 153.7;

/**
 * "2/63 Osborne Pde, Warilla NSW 2528" → "63 OSBORNE PARADE WARILLA", the way NSW writes an address.
 * Null when there is no street number, or the address is in another state.
 */
export function nswAddressKey(address: string): string | null {
  let s = address.toUpperCase().replace(/[.,]/g, " ");
  if (/\b(VIC|QLD|SA|WA|TAS|NT)\b\s*\d{0,4}\s*$/.test(s)) return null;
  s = s
    .replace(/\b(AUSTRALIA|NEW SOUTH WALES|NSW)\b/g, " ")
    .replace(/\s+\d{4}\s*$/, " ")
    .replace(/^\s*(UNIT|LEVEL|SHOP|SUITE)\s+\w+\s+/, "")
    .replace(/^\s*\w+\s*\/\s*/, "")
    .replace(/[^A-Z0-9' -]/g, " ")
    .trim();
  const words = s.split(/\s+/);
  if (words.length < 3 || !/^\d+[A-Z]?(-\d+[A-Z]?)?$/.test(words[0])) return null;
  // from the third word on, so the "St" in "St Kilda Road" stays as it is
  return words.map((w, i) => (i >= 2 ? (STREET_TYPES[w] ?? w) : w)).join(" ");
}

/** Drops corners that add nothing: repeats, and points within half a metre of the line between their neighbours. */
export function tidyRing(ring: LatLng[]): LatLng[] {
  let out = ring.filter((p, i) => {
    const q = ring[(i + 1) % ring.length];
    return ring.length < 2 || p.lat !== q.lat || p.lng !== q.lng;
  });
  for (let i = 0; out.length > 3 && i < out.length; ) {
    const before = out[(i + out.length - 1) % out.length];
    const after = out[(i + 1) % out.length];
    // a two-point "perimeter" is just the line between them
    if (metresToEdge(out[i], [before, after]) < 0.5) out = out.filter((_, k) => k !== i);
    else i++;
  }
  return out;
}

/**
 * Where a newly tapped corner goes: at the end while the shape is being started, and after that into whichever
 * side it is nearest, so the outline never crosses over itself.
 */
export function insertCorner(points: LatLng[], p: LatLng): LatLng[] {
  if (points.length < 3) return [...points, p];
  let best = points.length - 1;
  let bestAt = Infinity;
  points.forEach((a, i) => {
    const d = metresToEdge(p, [a, points[(i + 1) % points.length]]);
    if (d < bestAt - 0.01) {
      bestAt = d;
      best = i;
    }
  });
  return [...points.slice(0, best + 1), p, ...points.slice(best + 1)];
}

/** Metres from a point to a boundary, 0 when inside it. */
export const metresFromBoundary = (p: LatLng, ring: LatLng[]) => (insidePerimeter(p, ring) ? 0 : metresToEdge(p, ring));

const NSW_ADDRESSES = "https://portal.spatial.nsw.gov.au/server/rest/services/NSW_Geocoded_Addressing_Theme/FeatureServer/1/query";
const NSW_PARCELS = "https://portal.spatial.nsw.gov.au/server/rest/services/NSW_Land_Parcel_Property_Theme/FeatureServer";

type Geo = { features?: { geometry?: { type: string; coordinates: unknown } }[] };

async function json<T>(url: string, params: Record<string, string>): Promise<T> {
  const res = await fetch(`${url}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(12_000) });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as T;
}

const found = new Map<string, Located>();

async function fromNsw(address: string): Promise<Located | null> {
  const key = nswAddressKey(address);
  if (!key) return null;
  const data = await json<Geo>(NSW_ADDRESSES, {
    where: `address='${key.replace(/'/g, "''")}'`,
    outFields: "address",
    outSR: "4326",
    resultRecordCount: "1",
    f: "geojson",
  });
  const c = data.features?.[0]?.geometry?.coordinates as [number, number] | undefined;
  return c ? { at: { lat: c[1], lng: c[0] }, exact: true } : null;
}

async function fromOsm(address: string): Promise<Located | null> {
  const hits = await json<{ lat: string; lon: string; class?: string; type?: string }[]>("https://nominatim.openstreetmap.org/search", {
    format: "json",
    limit: "1",
    countrycodes: "au",
    q: address,
  });
  const h = hits[0];
  return h ? { at: { lat: Number(h.lat), lng: Number(h.lon) }, exact: h.class === "building" || h.type === "house" } : null;
}

/** The place an address is at, or null if nobody knows it. Throws only when no search service can be reached. */
export async function locate(address: string): Promise<Located | null> {
  const q = address.trim().replace(/\s+/g, " ");
  if (!q) return null;
  const cached = found.get(q.toLowerCase());
  if (cached) return cached;
  const hit = (await fromNsw(q).catch(() => null)) ?? (await fromOsm(q));
  if (hit) found.set(q.toLowerCase(), hit);
  return hit;
}

/** The outline of the NSW property at a point, ready to use as a site boundary. */
export async function propertyBoundary(at: LatLng): Promise<LatLng[] | null> {
  if (!inNsw(at)) return null;
  // the property layer covers a block made of several lots; the lot layer catches land with no property record
  for (const layer of ["12", "8"]) {
    const data = await json<Geo>(`${NSW_PARCELS}/${layer}/query`, {
      geometry: `${at.lng},${at.lat}`,
      geometryType: "esriGeometryPoint",
      inSR: "4326",
      spatialRel: "esriSpatialRelIntersects",
      outFields: "objectid",
      outSR: "4326",
      f: "geojson",
    });
    const g = data.features?.[0]?.geometry;
    if (!g) continue;
    const outer = (g.type === "MultiPolygon" ? (g.coordinates as number[][][][])[0][0] : (g.coordinates as number[][][])[0]) ?? [];
    const ring = tidyRing(outer.map(([lng, lat]) => ({ lat, lng })));
    if (ring.length >= 3) return ring;
  }
  return null;
}
