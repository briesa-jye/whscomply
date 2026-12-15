import { describe, expect, it } from "vitest";
import { insertCorner, metresFromBoundary, nswAddressKey, tidyRing } from "../geocode";

describe("nswAddressKey", () => {
  it("writes an address the way NSW does", () => {
    expect(nswAddressKey("63 Osborne Parade Warilla NSW 2528")).toBe("63 OSBORNE PARADE WARILLA");
    expect(nswAddressKey("2/63 Osborne Pde, Warilla 2528")).toBe("63 OSBORNE PARADE WARILLA");
    expect(nswAddressKey("Level 2, 31 Harbour St, Sydney NSW 2000")).toBe("31 HARBOUR STREET SYDNEY");
    expect(nswAddressKey("12 St Kilda Rd Newtown")).toBe("12 ST KILDA ROAD NEWTOWN");
  });

  it("gives up without a street number or in another state", () => {
    expect(nswAddressKey("Osborne Parade Warilla")).toBeNull();
    expect(nswAddressKey("1 Collins St Melbourne VIC 3000")).toBeNull();
  });
});

const square = [
  { lat: -34.5, lng: 150.8 },
  { lat: -34.5, lng: 150.801 },
  { lat: -34.501, lng: 150.801 },
  { lat: -34.501, lng: 150.8 },
];

describe("boundary editing", () => {
  it("drops a corner that sits on a straight side", () => {
    const withExtra = [square[0], { lat: -34.5, lng: 150.8005 }, ...square.slice(1)];
    expect(tidyRing(withExtra)).toEqual(square);
    expect(tidyRing([...square, square[0]])).toHaveLength(4);
  });

  it("adds a corner into the nearest side", () => {
    const bump = { lat: -34.5005, lng: 150.8013 };
    expect(insertCorner(square, bump)[2]).toEqual(bump);
    expect(insertCorner(square.slice(0, 2), square[2])).toEqual(square.slice(0, 3));
  });

  it("measures how far a point is from a boundary", () => {
    expect(metresFromBoundary({ lat: -34.5005, lng: 150.8005 }, square)).toBe(0);
    expect(metresFromBoundary({ lat: -34.502, lng: 150.8005 }, square)).toBeGreaterThan(100);
  });
});
