import { describe, expect, it } from "vitest";
import { lotLabel, nswPrefix, photonHits, streetOf, titleCase } from "../address";

describe("address search", () => {
  it("searches NSW by street number and the start of the street", () => {
    expect(nswPrefix("22 shel")).toEqual({ unit: "", prefix: "22 SHEL" });
    expect(nswPrefix("2/63 Osborne Pde")).toEqual({ unit: "2/", prefix: "63 OSBORNE PARADE" });
    expect(nswPrefix("10 St Kilda Rd")?.prefix).toBe("10 ST KILDA ROAD");
    expect(nswPrefix("22 sh")).toBeNull();
    expect(nswPrefix("Shellharbour Road")).toBeNull();
  });
  it("writes what comes back the way people write it", () => {
    expect(titleCase("5 MCDONALD ST O'CONNOR")).toBe("5 McDonald St O'Connor");
    expect(streetOf("22 Shellharbour Road Port Kembla", "Port Kembla")).toBe("22 Shellharbour Road");
    expect(lotLabel("4//DP28027")).toBe("Lot 4 DP 28027");
    expect(lotLabel("4/1/DP12")).toBe("Lot 4 Section 1 DP 12");
    expect(lotLabel("")).toBe("");
  });
  it("reads other states from OpenStreetMap results, skipping anything without a street", () => {
    const at = { coordinates: [145, -37] as [number, number] };
    const hits = photonHits({
      features: [
        { geometry: at, properties: { housenumber: "22", street: "Collins Street", district: "Mentone", state: "VIC", postcode: "3194" } },
        { geometry: at, properties: { name: "A park", state: "Victoria" } },
      ],
    });
    expect(hits).toHaveLength(1);
    expect(hits[0].label).toBe("22 Collins Street, Mentone, VIC 3194");
  });
});
