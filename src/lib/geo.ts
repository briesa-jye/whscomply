/** Site perimeters and "is this phone on site?". Pure functions, so a server can reuse them later. */

export type LatLng = { lat: number; lng: number };

/** A position from the phone. `accuracy` is the radius, in metres, the phone says it could be out by. */
export type Fix = LatLng & { accuracy: number };

/** A perimeter needs at least three corners to enclose anything. */
export const hasPerimeter = (p?: LatLng[]): p is LatLng[] => !!p && p.length >= 3;

/** GPS drifts, so a reading this close outside the line can still count, up to the phone's own stated error. */
export const EDGE_ALLOWANCE_M = 25;
/** A reading vaguer than this cannot say whether someone is on a building site. */
export const MAX_ACCURACY_M = 100;

const M_PER_DEG = 111_320;

/** Flat east/north metres from an origin. Accurate to well under a metre over the size of a site. */
const metresFrom = (o: LatLng, p: LatLng) => ({
  x: (p.lng - o.lng) * M_PER_DEG * Math.cos((o.lat * Math.PI) / 180),
  y: (p.lat - o.lat) * M_PER_DEG,
});

/** Ray casting: a point is inside when a line out from it crosses the edge an odd number of times. */
export function insidePerimeter(point: LatLng, perimeter: LatLng[]): boolean {
  if (!hasPerimeter(perimeter)) return false;
  const pts = perimeter.map((p) => metresFrom(point, p));
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > 0 !== b.y > 0 && a.x + ((0 - a.y) / (b.y - a.y)) * (b.x - a.x) > 0) inside = !inside;
  }
  return inside;
}

/** Shortest distance in metres from a point to the perimeter line. */
export function metresToEdge(point: LatLng, perimeter: LatLng[]): number {
  const pts = perimeter.map((p) => metresFrom(point, p));
  let best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[j];
    const b = pts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / len)) : 0;
    best = Math.min(best, Math.hypot(a.x + t * dx, a.y + t * dy));
  }
  return best;
}

export type Placement = { on: boolean; metres: number };

/** Whether a reading counts as on this site, and how far outside the line it is (0 when inside). */
export function placement(fix: Fix, perimeter: LatLng[]): Placement {
  if (!hasPerimeter(perimeter)) return { on: false, metres: Infinity };
  if (insidePerimeter(fix, perimeter)) return { on: true, metres: 0 };
  const metres = metresToEdge(fix, perimeter);
  return { on: metres <= Math.min(fix.accuracy, EDGE_ALLOWANCE_M), metres };
}

/** Every site with a perimeter, nearest first, with whether the reading is on it. */
export function sitesByDistance<T>(fix: Fix, sites: T[], perimeterOf: (s: T) => LatLng[] | undefined): ({ site: T } & Placement)[] {
  return sites
    .flatMap((site) => {
      const p = perimeterOf(site);
      return hasPerimeter(p) ? [{ site, ...placement(fix, p) }] : [];
    })
    .sort((a, b) => Number(b.on) - Number(a.on) || a.metres - b.metres);
}

export const fmtDistance = (m: number) => (m < 1000 ? `${Math.max(1, Math.round(m))} m` : `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)} km`);
