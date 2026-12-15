import { describe, expect, it } from "vitest";
import { hasPerimeter, insidePerimeter, metresToEdge, placement, sitesByDistance, type LatLng } from "../geo";

/* a square about 111 m north to south and 92 m east to west, in Sydney */
const square: LatLng[] = [
  { lat: -33.897, lng: 151.179 },
  { lat: -33.897, lng: 151.18 },
  { lat: -33.898, lng: 151.18 },
  { lat: -33.898, lng: 151.179 },
];
const centre = { lat: -33.8975, lng: 151.1795 };
/* about 11 m and 222 m north of the top edge */
const justOut = { lat: -33.8969, lng: 151.1795 };
const farOut = { lat: -33.895, lng: 151.1795 };

describe("site perimeter", () => {
  it("needs three corners", () => {
    expect(hasPerimeter(square.slice(0, 2))).toBe(false);
    expect(insidePerimeter(centre, square.slice(0, 2))).toBe(false);
    expect(placement({ ...centre, accuracy: 5 }, []).on).toBe(false);
  });

  it("tells inside from outside", () => {
    expect(insidePerimeter(centre, square)).toBe(true);
    expect(insidePerimeter(farOut, square)).toBe(false);
  });

  it("measures the distance to the line", () => {
    expect(metresToEdge(justOut, square)).toBeGreaterThan(10);
    expect(metresToEdge(justOut, square)).toBeLessThan(13);
  });

  it("allows GPS drift near the line, but no more than the phone's own error", () => {
    expect(placement({ ...justOut, accuracy: 20 }, square).on).toBe(true);
    expect(placement({ ...justOut, accuracy: 5 }, square).on).toBe(false);
    expect(placement({ ...farOut, accuracy: 90 }, square).on).toBe(false);
  });

  it("lists sites with the one you are on first, and skips sites with no perimeter", () => {
    const far = square.map((p) => ({ lat: p.lat + 0.1, lng: p.lng }));
    const got = sitesByDistance({ ...centre, accuracy: 10 }, [{ id: "none" }, { id: "far", p: far }, { id: "here", p: square }], (s) => ("p" in s ? s.p : undefined));
    expect(got.map((g) => g.site.id)).toEqual(["here", "far"]);
    expect(got[0].on).toBe(true);
    expect(got[1].metres).toBeGreaterThan(10_000);
  });
});
