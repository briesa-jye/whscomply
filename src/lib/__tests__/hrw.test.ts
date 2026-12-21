import { describe, expect, it } from "vitest";
import { CARD_KINDS, JURISDICTIONS, LICENCE_CLASSES, ROLES, type RoleDef } from "../hrw-data";
import { classesIssuedBy, classesNotIssuable, daysBetween, effectiveClasses, expiryAlert, hrwNeed, isRoleSatisfied, jurisdictionDef, licenceProblems, licenceState, roleDef, roleStatus, type HrwLicence } from "../hrw";

const TODAY = "2026-12-21";
const role = (id: string) => roleDef(id)!;
const ok = (id: string, held: string[], tonnes?: number) => isRoleSatisfied(role(id), held, { tonnes }).satisfied;

/** a licence that has been checked and is in date */
const lic = (classes: string[], over: Partial<HrwLicence> = {}): HrwLicence => ({
  number: "WP123456",
  state: "NSW",
  classes,
  expires: "2030-06-30",
  status: "current",
  verification: { by: "Sam Kowalski", at: "2026-12-01", method: "sighted_original" },
  ...over,
});

describe("the reference data", () => {
  it("has the 30 classes: 29 national and TV from Victoria", () => {
    expect(LICENCE_CLASSES).toHaveLength(30);
    expect(new Set(LICENCE_CLASSES.map((c) => c.code)).size).toBe(30);
    expect(LICENCE_CLASSES.filter((c) => c.jurisdictions === "ALL")).toHaveLength(29);
    expect(LICENCE_CLASSES.find((c) => c.code === "TV")?.jurisdictions).toEqual(["VIC"]);
  });

  it("only mentions classes that exist", () => {
    const codes = new Set(LICENCE_CLASSES.map((c) => c.code));
    for (const c of LICENCE_CLASSES) for (const x of c.covers) expect(codes.has(x), `${c.code} covers ${x}`).toBe(true);
    for (const r of ROLES) {
      const h = r.hrw;
      if (!h) continue;
      for (const x of [h.minimum, ...h.accepted, ...(h.advancedAccepted ?? []), ...(h.byCapacity ?? []).flatMap((s) => s.accepted)]) expect(codes.has(x), `${r.id} uses ${x}`).toBe(true);
    }
  });

  it("never has a class cover itself, even through others", () => {
    for (const c of LICENCE_CLASSES) expect(effectiveClasses([c.code]).filter((x) => x === c.code)).toHaveLength(1);
    for (const c of LICENCE_CLASSES) for (const x of c.covers) expect(effectiveClasses([x]), `${x} must not cover ${c.code}`).not.toContain(c.code === x ? "" : c.code);
  });

  it("lists, for each role, at least every class that covers the minimum", () => {
    for (const r of ROLES) {
      const h = r.hrw;
      if (!h) continue;
      const covering = LICENCE_CLASSES.filter((c) => effectiveClasses([c.code]).includes(h.minimum)).map((c) => c.code);
      for (const code of covering) expect(h.accepted, `${r.id} should accept ${code}`).toContain(code);
      expect(h.accepted).toContain(h.minimum);
    }
  });

  it("only the telehandler accepts a class that does not cover its minimum, and that is TV", () => {
    for (const r of ROLES) {
      const h = r.hrw;
      if (!h) continue;
      const extra = h.accepted.filter((code) => !effectiveClasses([code]).includes(h.minimum));
      expect(extra, r.id).toEqual(r.id === "telehandler" ? ["TV"] : []);
    }
  });

  it("has unique role ids and names, and every card a role asks for is a named kind", () => {
    expect(new Set(ROLES.map((r) => r.id)).size).toBe(ROLES.length);
    expect(new Set(ROLES.map((r) => r.name.toLowerCase())).size).toBe(ROLES.length);
    const kinds = new Set<string>(Object.values(CARD_KINDS));
    for (const r of ROLES) for (const k of r.cards) expect(kinds.has(k), `${r.id}: ${k}`).toBe(true);
  });

  it("has 22 high risk work roles and the card roles besides", () => {
    expect(ROLES.filter((r) => r.group === "High risk work")).toHaveLength(22);
    for (const r of ROLES.filter((x) => x.group === "High risk work")) expect(r.hrw, r.id).toBeDefined();
    for (const r of ROLES.filter((x) => x.group === "Cards and competencies")) {
      expect(r.hrw, r.id).toBeUndefined();
      expect(r.cards.length, r.id).toBeGreaterThan(0);
    }
  });

  it("has the eight regulators, every one but Tasmania with a register address", () => {
    expect(JURISDICTIONS.map((j) => j.code)).toEqual(["NSW", "VIC", "QLD", "WA", "SA", "TAS", "NT", "ACT"]);
    expect(JURISDICTIONS.filter((j) => j.verifyUrl).map((j) => j.code)).toEqual(["NSW", "VIC", "QLD", "WA", "SA", "NT", "ACT"]);
    for (const j of JURISDICTIONS) if (j.verifyUrl) expect(j.verifyUrl).toMatch(/^https:\/\//);
    // Tasmania has no online check as supplied; the phone line is a note, not a link. South Australia is reached through its site.
    expect(jurisdictionDef("TAS")).toMatchObject({ verifyUrl: null, verifyNote: expect.stringContaining("1300 366 322") });
    expect(jurisdictionDef("SA")?.verifyNote).toMatch(/High Risk Work Licence Check/);
    expect(JURISDICTIONS.find((j) => j.code === "VIC")?.classesIssued).toBe(30);
  });

  it("finds a role by id, name or an older name", () => {
    expect(roleDef("dogger")?.id).toBe("dogger");
    expect(roleDef("  RIGGER ")?.id).toBe("rigger");
    expect(roleDef("Dogman")?.id).toBe("dogger");
    expect(roleDef("Crane operator")).toBeUndefined();
    expect(roleDef(undefined)).toBeUndefined();
  });
});

describe("what a class covers", () => {
  it("counts the classes below it, however far down", () => {
    expect(effectiveClasses(["RA"]).sort()).toEqual(["DG", "RA", "RB", "RI"]);
    expect(effectiveClasses(["SA"]).sort()).toEqual(["SA", "SB", "SI"]);
    expect(effectiveClasses(["C0"]).sort()).toEqual(["C0", "C1", "C2", "C6", "CN", "CV", "RS"]);
    expect(effectiveClasses(["BA"]).sort()).toEqual(["BA", "BS"]);
  });
  it("joins several classes and ignores codes it does not know", () => {
    expect(effectiveClasses(["SB", "LF", "NOPE"]).sort()).toEqual(["LF", "SB"]);
    expect(effectiveClasses([])).toEqual([]);
  });
  it("follows the data: a class added to covers is counted without any change to the rules", () => {
    const classes = LICENCE_CLASSES.map((c) => (c.code === "LF" ? { ...c, covers: ["LO"] } : c));
    expect(effectiveClasses(["LF"], classes).sort()).toEqual(["LF", "LO"]);
  });
});

describe("whether a role is satisfied", () => {
  it("RA satisfies Dogger and Rigger", () => {
    expect(isRoleSatisfied(role("dogger"), ["RA"])).toEqual({ satisfied: true, matchedClass: "RA" });
    expect(isRoleSatisfied(role("rigger"), ["RA"])).toEqual({ satisfied: true, matchedClass: "RA" });
  });
  it("a higher rigging class stands in for a lower one, and a lower one does not stand in for a higher", () => {
    expect(ok("rigger", ["RI"])).toBe(true);
    expect(ok("dogger", ["RB"])).toBe(true);
    expect(ok("rigger", ["DG"])).toBe(false);
    expect(isRoleSatisfied(role("rigger"), ["DG"]).missing).toEqual(["RB", "RI", "RA"]);
  });
  it("SI satisfies Scaffolder, and SB alone does not satisfy a role set to need SI", () => {
    expect(ok("scaffolder", ["SI"])).toBe(true);
    const needsSI: RoleDef = { ...role("scaffolder"), hrw: { minimum: "SI", accepted: ["SI", "SA"] } };
    expect(isRoleSatisfied(needsSI, ["SB"]).satisfied).toBe(false);
    expect(isRoleSatisfied(needsSI, ["SB"]).missing).toEqual(["SI", "SA"]);
    expect(isRoleSatisfied(needsSI, ["SI"]).satisfied).toBe(true);
    expect(isRoleSatisfied(needsSI, ["SB", "SA"])).toEqual({ satisfied: true, matchedClass: "SA" });
  });
  it("C6 satisfies a vehicle loading crane, a non-slewing mobile crane, a reach stacker and a slewing crane up to 60 t, but not over 60 t", () => {
    for (const id of ["vehicle-loading-crane", "non-slewing-mobile-crane", "reach-stacker"]) expect(ok(id, ["C6"]), id).toBe(true);
    expect(ok("slewing-mobile-crane", ["C6"])).toBe(true);
    expect(ok("slewing-mobile-crane", ["C6"], 20)).toBe(true);
    expect(ok("slewing-mobile-crane", ["C6"], 60)).toBe(true);
    expect(ok("slewing-mobile-crane", ["C6"], 61)).toBe(false);
    expect(ok("slewing-mobile-crane", ["C6"], 100)).toBe(false);
    expect(ok("slewing-mobile-crane", ["C1"], 100)).toBe(true);
    expect(ok("slewing-mobile-crane", ["C1"], 101)).toBe(false);
    expect(ok("slewing-mobile-crane", ["C0"], 250)).toBe(true);
    expect(ok("slewing-mobile-crane", ["C2"], 21)).toBe(false);
    expect(ok("slewing-mobile-crane", ["C2"], 20)).toBe(true);
  });
  it("a tower crane class does not stand in for a mobile crane, or the other way", () => {
    expect(ok("slewing-mobile-crane", ["CT"])).toBe(false);
    expect(ok("tower-crane", ["C0"])).toBe(false);
    expect(ok("self-erecting-tower-crane", ["CT"])).toBe(false);
  });
  it("LF does not satisfy Order picker, and LO does not satisfy Forklift", () => {
    expect(ok("order-picker", ["LF"])).toBe(false);
    expect(ok("forklift", ["LO"])).toBe(false);
    expect(ok("forklift", ["LF"])).toBe(true);
    expect(ok("order-picker", ["LO"])).toBe(true);
  });
  it("HP satisfies Materials hoist, and HM does not satisfy Personnel and materials hoist", () => {
    expect(ok("materials-hoist", ["HP"])).toBe(true);
    expect(ok("personnel-materials-hoist", ["HM"])).toBe(false);
    expect(ok("personnel-materials-hoist", ["HP"])).toBe(true);
  });
  it("a boiler with an economiser or more than one fuel needs BA", () => {
    expect(isRoleSatisfied(role("boiler"), ["BS"], {}).satisfied).toBe(true);
    expect(isRoleSatisfied(role("boiler"), ["BS"], { advancedBoiler: true }).satisfied).toBe(false);
    expect(isRoleSatisfied(role("boiler"), ["BA"], { advancedBoiler: true }).satisfied).toBe(true);
    expect(isRoleSatisfied(role("boiler"), ["BA"], {}).satisfied).toBe(true);
  });
  it("a telehandler over 3 t needs CN, a slewing class or TV, and at 3 t or less needs no HRW class", () => {
    for (const c of ["CN", "C2", "C0", "TV"]) expect(ok("telehandler", [c], 5), c).toBe(true);
    expect(ok("telehandler", ["LF"], 5)).toBe(false);
    expect(ok("telehandler", ["LF"], 3)).toBe(true);
    expect(hrwNeed(role("telehandler"), { tonnes: 3 })).toBeNull();
    expect(hrwNeed(role("telehandler"), { tonnes: 3.1 })?.minimum).toBe("CN");
    // when the size is not known, the class is asked for
    expect(hrwNeed(role("telehandler"))?.minimum).toBe("CN");
    expect(ok("telehandler", [])).toBe(false);
  });
  it("a role with no HRW licence is satisfied by nothing at all", () => {
    expect(isRoleSatisfied(role("scissor-lift"), [])).toEqual({ satisfied: true });
    expect(isRoleSatisfied(role("excavator"), [])).toEqual({ satisfied: true });
  });
  it("a card with nothing on it, and an unknown role, satisfy nothing", () => {
    expect(ok("rigger", [])).toBe(false);
    expect(isRoleSatisfied("not a role", ["RB"]).satisfied).toBe(false);
    expect(ok("rigger", ["NOPE"])).toBe(false);
  });
  it("one card can satisfy several roles", () => {
    const card = ["RA", "C6", "SA"];
    for (const id of ["dogger", "rigger", "non-slewing-mobile-crane", "scaffolder", "reach-stacker"]) expect(ok(id, card), id).toBe(true);
    expect(ok("tower-crane", card)).toBe(false);
  });
});

describe("the telehandler, scissor lift and earthmoving roles ask for cards", () => {
  it("names the card each one needs", () => {
    expect(role("scissor-lift").cards).toEqual([CARD_KINDS.yellowCard]);
    expect(role("boom-ewp-under-11").cards).toEqual([CARD_KINDS.yellowCard]);
    expect(role("telehandler").cards).toEqual([CARD_KINDS.goldCard]);
    for (const id of ["excavator", "loader", "skid-steer", "dozer", "roller"]) expect(role(id).cards, id).toEqual([CARD_KINDS.vocEarthmoving]);
    expect(role("piling-rig").cards).toEqual([CARD_KINDS.vocPiling]);
  });
  it("a boom of 11 m or more is an HRW licence, and a boom under 11 m is a yellow card", () => {
    expect(role("boom-ewp-11").hrw?.minimum).toBe("WP");
    expect(role("boom-ewp-11").cards).toEqual([]);
    expect(role("boom-ewp-under-11").hrw).toBeUndefined();
  });
});

describe("where a licence is issued and where it is accepted", () => {
  it("TV can only be issued in Victoria, and every other class by every state", () => {
    expect(classesIssuedBy("VIC")).toHaveLength(30);
    expect(classesIssuedBy("NSW")).toHaveLength(29);
    expect(classesIssuedBy("NSW")).not.toContain("TV");
    expect(classesNotIssuable("NSW", ["RB", "TV"])).toEqual(["TV"]);
    expect(classesNotIssuable("VIC", ["TV"])).toEqual([]);
  });
  it("a TV licence issued in Victoria satisfies a telehandler for a worker based in New South Wales", () => {
    const tv = lic(["TV"], { state: "VIC" });
    expect(licenceProblems(tv)).toEqual([]);
    const r = roleStatus(role("telehandler"), [tv], TODAY, { tonnes: 6 });
    expect(r).toMatchObject({ state: "compliant", satisfied: true, matchedClass: "TV" });
    // the rule never looks at where the worker is based, only at the classes on a card that is in date and checked
    expect(roleStatus(role("telehandler"), [{ ...tv, state: "QLD" }], TODAY, { tonnes: 6 }).satisfied).toBe(true);
  });
  it("a licence from any state is accepted for any role", () => {
    for (const state of ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "NT", "ACT"]) expect(roleStatus(role("rigger"), [lic(["RB"], { state })], TODAY).satisfied, state).toBe(true);
  });
  it("finds the regulator for a state", () => {
    expect(jurisdictionDef("QLD")?.verifyUrl).toMatch(/^https:\/\/fswqap\.worksafe\.qld\.gov\.au/);
    expect(jurisdictionDef("XX")).toBeUndefined();
  });
});

describe("the state of a licence on a day", () => {
  it("is compliant when it has been checked and is in date", () => {
    expect(licenceState(lic(["RB"]), TODAY)).toBe("compliant");
  });
  it("an expired licence satisfies nothing", () => {
    const old = lic(["RA", "C0", "SA"], { expires: "2026-12-20" });
    expect(licenceState(old, TODAY)).toBe("expired");
    for (const r of ROLES.filter((x) => x.hrw)) expect(roleStatus(r, [old], TODAY).satisfied, r.id).toBe(false);
    expect(roleStatus(role("rigger"), [old], TODAY).state).toBe("expired");
    // the last day it is valid is the day it expires
    expect(licenceState(lic(["RB"], { expires: TODAY }), TODAY)).toBe("compliant");
  });
  it("a licence marked expired is expired even if its date is still ahead", () => {
    expect(licenceState(lic(["RB"], { status: "expired" }), TODAY)).toBe("expired");
  });
  it("is not a pass until someone has checked it", () => {
    expect(licenceState(lic(["RB"], { verification: undefined }), TODAY)).toBe("pending_verification");
    expect(licenceState(lic(["RB"], { status: "pending_verification" }), TODAY)).toBe("pending_verification");
    expect(roleStatus(role("rigger"), [lic(["RB"], { verification: undefined })], TODAY).satisfied).toBe(false);
  });
  it("accepts a licence that was on file before checks were recorded, and says so", () => {
    const old = lic(["RB"], { verification: undefined, carriedOver: true });
    expect(licenceState(old, TODAY)).toBe("compliant");
    expect(roleStatus(role("rigger"), [old], TODAY).licence?.carriedOver).toBe(true);
  });
  it("a licence with no expiry date cannot pass", () => {
    expect(licenceState(lic(["RB"], { expires: null }), TODAY)).toBe("pending_verification");
  });
  it("a rejected licence satisfies nothing", () => {
    expect(roleStatus(role("rigger"), [lic(["RB"], { status: "rejected" })], TODAY)).toMatchObject({ state: "rejected", satisfied: false });
  });
  it("an interim_application_lodged licence is an interim state, not a pass, for 60 days", () => {
    const l = lic(["RB"], { status: "interim_application_lodged", assessmentDate: "2026-11-01", expires: null, verification: undefined });
    expect(licenceState(l, "2026-12-21")).toBe("interim_application_lodged");
    expect(licenceState({ ...l, assessmentDate: "2026-10-22" }, "2026-12-21")).toBe("interim_application_lodged"); // day 60
    const r = roleStatus(role("rigger"), [l], "2026-12-21");
    expect(r).toMatchObject({ state: "interim_application_lodged", satisfied: false, interim: true });
  });
  it("an interim_application_lodged licence older than 60 days reverts to non-compliant", () => {
    const l = lic(["RB"], { status: "interim_application_lodged", assessmentDate: "2026-10-21", expires: null, verification: undefined });
    expect(daysBetween("2026-10-21", TODAY)).toBe(61);
    expect(licenceState(l, TODAY)).toBe("interim_lapsed");
    expect(roleStatus(role("rigger"), [l], TODAY)).toMatchObject({ state: "interim_lapsed", satisfied: false });
    expect(roleStatus(role("rigger"), [l], TODAY).interim).toBeUndefined();
    // and with no assessment date it cannot show it is inside the 60 days
    expect(licenceState({ ...l, assessmentDate: undefined }, TODAY)).toBe("interim_lapsed");
  });
  it("training under supervision is interim and not a pass", () => {
    const l = lic(["RB"], { status: "interim_training", expires: null, verification: undefined, supervisor: { name: "Pat Nguyen", licenceNumber: "RB998877" }, assessmentDate: "2026-12-01" });
    expect(roleStatus(role("rigger"), [l], TODAY)).toMatchObject({ state: "interim_training", satisfied: false, interim: true });
  });
});

describe("a role against everything a person holds", () => {
  it("picks the best state across their licences", () => {
    const expired = lic(["RB"], { expires: "2025-01-01" });
    const pending = lic(["RB"], { verification: undefined });
    const good = lic(["RI"]);
    expect(roleStatus(role("rigger"), [expired, pending], TODAY).state).toBe("pending_verification");
    expect(roleStatus(role("rigger"), [expired, pending, good], TODAY)).toMatchObject({ state: "compliant", matchedClass: "RI" });
    expect(roleStatus(role("rigger"), [], TODAY)).toMatchObject({ state: "missing", satisfied: false, missing: ["RB", "RI", "RA"] });
  });
  it("says the class is wrong when the licence is fine but does not cover the role", () => {
    expect(roleStatus(role("rigger"), [lic(["DG"])], TODAY)).toMatchObject({ state: "wrong_class", satisfied: false, missing: ["RB", "RI", "RA"] });
  });
  it("needs nothing for a role with no HRW licence, and for a telehandler at 3 t or less", () => {
    expect(roleStatus(role("scissor-lift"), [], TODAY)).toEqual({ state: "not_required", satisfied: true });
    expect(roleStatus(role("telehandler"), [], TODAY, { tonnes: 2 }).state).toBe("not_required");
    expect(roleStatus(role("telehandler"), [], TODAY, { tonnes: 4 }).state).toBe("missing");
  });
  it("reports the days left and the reminder band", () => {
    expect(roleStatus(role("rigger"), [lic(["RB"], { expires: "2027-01-10" })], TODAY)).toMatchObject({ daysLeft: 20, alert: 30 });
    expect(roleStatus(role("rigger"), [lic(["RB"], { expires: "2026-12-25" })], TODAY)).toMatchObject({ daysLeft: 4, alert: 7 });
    expect(roleStatus(role("rigger"), [lic(["RB"], { expires: "2029-12-25" })], TODAY).alert).toBeNull();
  });
  it("expiry reminders are at 90, 30 and 7 days", () => {
    expect([100, 91, 90, 31, 30, 8, 7, 0].map(expiryAlert)).toEqual([null, null, 90, 90, 30, 30, 7, 7]);
    expect(expiryAlert(-1)).toBeNull();
  });
});

describe("what a licence needs before it is saved", () => {
  it("lists what is missing", () => {
    expect(licenceProblems({})).toEqual(["Licence number", "Issuing state or territory", "The classes on the card", "Expiry date"]);
    expect(licenceProblems(lic(["RB"]))).toEqual([]);
  });
  it("does not accept a class the issuing state cannot issue, or one that is not on the list", () => {
    expect(licenceProblems(lic(["TV"], { state: "NSW" }))).toEqual(["TV cannot be issued by NSW"]);
    expect(licenceProblems(lic(["ZZ"]))).toEqual(["A class that is not on the list"]);
  });
  it("an interim licence needs its assessment date, and training needs the supervisor", () => {
    expect(licenceProblems(lic(["RB"], { status: "interim_application_lodged", expires: null }))).toEqual(["Date of the assessment"]);
    expect(licenceProblems(lic(["RB"], { status: "interim_training", expires: null, assessmentDate: "2026-12-01" }))).toEqual(["The supervisor's name and licence number"]);
    expect(licenceProblems(lic(["RB"], { status: "interim_training", expires: null, assessmentDate: "2026-12-01", supervisor: { name: "Pat", licenceNumber: "RB1" } }))).toEqual([]);
  });
});
