import { describe, expect, it } from "vitest";
import { addDays, approvalBlockers, roleBlockers, TICKET_KINDS, TICKET_KINDS_TO_PICK, type Ticket } from "../data";
import { todayISO } from "../format";
import { CARD_KINDS, HRW_LICENCE_KIND } from "../hrw-data";
import { checkText, hrwLicencesOf, isCardKind, isHrwKind, roleLicenceBlockers } from "../hrw-worker";
import { licenceState } from "../hrw";
import { onboardingBlockers, ticketNeeds, ticketGaps, WHITE_CARD } from "../worker-onboarding";
import { ALL_ROLE_NAMES, isListedRole } from "../worker-roles";

const today = todayISO();
const future = addDays(400, today);
const past = addDays(-30, today);
const file = [{ id: "f", name: "card.jpg", type: "image/jpeg", size: 1 }] as unknown as Ticket["files"];
const t = (kind: string, extra: Partial<Ticket> = {}): Ticket => ({
  id: `${kind}-${extra.number ?? ""}`,
  kind,
  number: "123",
  expires: kind === WHITE_CARD ? null : future,
  files: file,
  ...extra,
});
const checked = { by: "Sam", at: today, method: "sighted_original" as const };
const hrw = (classes: string[], extra: Partial<Ticket> = {}) =>
  t(HRW_LICENCE_KIND, { classes, state: "NSW", status: "current", verification: checked, ...extra });

describe("the national card on a worker's record", () => {
  it("is a ticket kind, but not one a person types in by hand", () => {
    expect(TICKET_KINDS).toContain(HRW_LICENCE_KIND);
    expect(TICKET_KINDS_TO_PICK).not.toContain(HRW_LICENCE_KIND);
    expect(TICKET_KINDS).toContain(CARD_KINDS.yellowCard);
    expect(TICKET_KINDS).toContain(CARD_KINDS.goldCard);
  });
  it("is clear when the card is checked and covers the role", () => {
    expect(roleBlockers({ role: "Rigger", tickets: [hrw(["RI"])] })).toEqual([]);
  });
  it("is not clear until someone has checked a new card", () => {
    const w = { role: "Rigger", tickets: [hrw(["RB"], { status: "pending_verification", verification: undefined })] };
    expect(roleBlockers(w)).toEqual(["High risk work licence not checked yet"]);
  });
  it("blocks a card of the wrong class and names what would do", () => {
    expect(roleBlockers({ role: "Rigger", tickets: [hrw(["SB"])] })).toEqual([
      "High risk work licence does not cover Rigger (RB, RI or RA needed)",
    ]);
  });
  it("blocks an expired card", () => {
    expect(roleBlockers({ role: "Rigger", tickets: [hrw(["RB"], { expires: past })] })).toEqual(["High risk work licence expired"]);
  });
  it("asks for a card when there is none", () => {
    expect(roleBlockers({ role: "Rigger", tickets: [] })).toEqual(["No high risk work licence on file (RB, RI or RA needed)"]);
  });
  it("lets one card with several classes cover several roles", () => {
    const card = hrw(["RA", "SB", "DG"]);
    for (const role of ["Rigger", "Dogger", "Scaffolder"]) expect(roleBlockers({ role, tickets: [card] })).toEqual([]);
  });
  it("counts a licence held in training for supervised work only", () => {
    const w = { role: "Rigger", tickets: [hrw(["RB"], { status: "interim_training", expires: null, verification: undefined })] };
    expect(roleBlockers(w)).toEqual(["In training for the high risk work licence: supervised work only"]);
  });
  it("lets an application lodged within 60 days stand, then lapses it", () => {
    const lodged = (days: number) =>
      hrw(["RB"], { status: "interim_application_lodged", assessmentDate: addDays(-days, today), expires: null, verification: undefined });
    expect(roleBlockers({ role: "Rigger", tickets: [lodged(10)] })).toEqual(["High risk work licence application lodged, card not issued yet"]);
    expect(roleBlockers({ role: "Rigger", tickets: [lodged(75)] })).toEqual(["High risk work licence application is more than 60 days old"]);
  });
});

describe("licences recorded before the national card", () => {
  it("still count for the role they were taken for, and read as not verified yet", () => {
    const old = t("High risk work licence, rigging", { classes: ["RB"] });
    expect(roleBlockers({ role: "Rigger", tickets: [old] })).toEqual([]);
    expect(checkText(old)).toBe("Not verified yet");
    expect(hrwLicencesOf([old])[0]).toMatchObject({ classes: ["RB"], carriedOver: true });
  });
  it("read as the top class of the family when no class was recorded", () => {
    expect(hrwLicencesOf([t("High risk work licence, scaffolding")])[0].classes).toEqual(["SA"]);
    expect(hrwLicencesOf([t("High risk work licence, EWP")])[0].classes).toEqual(["WP"]);
    expect(roleBlockers({ role: "Scaffolder", tickets: [t("High risk work licence, scaffolding")] })).toEqual([]);
  });
  it("still lapse when they expire", () => {
    const old = t("High risk work licence, rigging", { classes: ["RB"], expires: past });
    expect(roleBlockers({ role: "Rigger", tickets: [old] })).toEqual(["High risk work licence expired"]);
  });
  it("do not make the worker enter the licence again at onboarding", () => {
    const w = { role: "Rigger", tickets: [t(WHITE_CARD), t("High risk work licence, rigging", { classes: ["RB"] })] };
    expect(onboardingBlockers(w)).toEqual([]);
  });
  it("are not rewritten by reading them", () => {
    const old = t("High risk work licence, rigging", { classes: ["RB"] });
    const before = JSON.stringify(old);
    hrwLicencesOf([old]);
    roleBlockers({ role: "Rigger", tickets: [old] });
    expect(JSON.stringify(old)).toBe(before);
  });
  it("are told apart from the licences added now", () => {
    expect(isHrwKind("High risk work licence, crane")).toBe(true);
    expect(isHrwKind(HRW_LICENCE_KIND)).toBe(true);
    expect(isHrwKind("First aid")).toBe(false);
  });
});

describe("cards that are not licences", () => {
  const yellow = (extra: Partial<Ticket> = {}) => t(CARD_KINDS.yellowCard, { status: "current", verification: checked, ...extra });
  it("asks a scissor lift operator for the yellow card and no licence", () => {
    expect(ticketNeeds("Scissor lift operator").map((n) => n.kind)).toEqual([WHITE_CARD, CARD_KINDS.yellowCard]);
    expect(roleBlockers({ role: "Scissor lift operator", tickets: [yellow()] })).toEqual([]);
    expect(roleBlockers({ role: "Scissor lift operator", tickets: [] })).toEqual(["No yellow card on file"]);
  });
  it("does not take a high risk work licence for a yellow card", () => {
    expect(roleBlockers({ role: "Scissor lift operator", tickets: [hrw(["WP"])] })).toEqual(["No yellow card on file"]);
  });
  it("asks an excavator operator for the earthmoving verification of competency", () => {
    expect(roleBlockers({ role: "Excavator operator", tickets: [] })).toEqual(["No earthmoving verification of competency (VOC) on file"]);
  });
  it("holds a card recorded now until it is checked, but not one recorded before checks existed", () => {
    expect(roleBlockers({ role: "Scissor lift operator", tickets: [yellow({ status: "pending_verification", verification: undefined })] })).toEqual([
      "Yellow card not checked yet",
    ]);
    expect(roleBlockers({ role: "Scissor lift operator", tickets: [yellow({ status: undefined, verification: undefined })] })).toEqual([]);
  });
  it("blocks an expired card", () => {
    expect(roleBlockers({ role: "Scissor lift operator", tickets: [yellow({ expires: past })] })).toEqual(["Yellow card expired"]);
  });
  it("is recognised as a card", () => {
    expect(isCardKind(CARD_KINDS.goldCard)).toBe(true);
    expect(isCardKind(WHITE_CARD)).toBe(false);
  });
});

describe("telehandlers", () => {
  const gold = t(CARD_KINDS.goldCard, { status: "current", verification: checked });
  it("always need the gold card", () => {
    expect(roleBlockers({ role: "Telehandler operator", roleOptions: { tonnes: 2.5 }, tickets: [] })).toEqual(["No gold card on file"]);
    expect(roleBlockers({ role: "Telehandler operator", roleOptions: { tonnes: 2.5 }, tickets: [gold] })).toEqual([]);
  });
  it("need a class as well over 3 tonnes, or when the capacity is not known", () => {
    expect(roleBlockers({ role: "Telehandler operator", roleOptions: { tonnes: 4 }, tickets: [gold] })).toEqual([
      "No high risk work licence on file (CN, C2, C6, C1, C0 or TV needed)",
    ]);
    expect(roleBlockers({ role: "Telehandler operator", tickets: [gold] })[0]).toMatch(/^No high risk work licence/);
    expect(roleBlockers({ role: "Telehandler operator", roleOptions: { tonnes: 4 }, tickets: [gold, hrw(["TV"])] })).toEqual([]);
  });
  it("follow the capacity into onboarding", () => {
    expect(ticketNeeds("Telehandler operator", { tonnes: 2 }).map((n) => n.kind)).toEqual([WHITE_CARD, CARD_KINDS.goldCard]);
    expect(ticketNeeds("Telehandler operator", { tonnes: 5 }).map((n) => n.kind)).toEqual([WHITE_CARD, HRW_LICENCE_KIND, CARD_KINDS.goldCard]);
  });
});

describe("roles outside the list", () => {
  it("keep the older rules", () => {
    expect(roleLicenceBlockers({ role: "Electrician", tickets: [] })).toBeNull();
    expect(roleBlockers({ role: "Electrician", tickets: [] })).toEqual(["No electrical licence on file"]);
    expect(roleBlockers({ role: "Labourer", tickets: [] })).toEqual([]);
  });
  it("keep a free-typed crane role on any crane class", () => {
    expect(roleBlockers({ role: "Crane operator", tickets: [t("High risk work licence, crane", { classes: ["CT"] })] })).toEqual([]);
  });
  it("are still approved and signed on by the same gate", () => {
    const w = { role: "Rigger", tickets: [t(WHITE_CARD), hrw(["RB"])], inducted: [] as string[] };
    expect(approvalBlockers(w)).toEqual([]);
  });
});

describe("onboarding the national card", () => {
  const need = ticketNeeds("Rigger")[1];
  it("asks for the issuing state, the classes, the expiry and a photo", () => {
    expect(ticketGaps({ number: "9", expires: future, files: file, classes: ["RB"], state: "" }, need)).toEqual(["state"]);
    expect(ticketGaps({ number: "9", expires: future, files: file, classes: [], state: "VIC" }, need)).toEqual(["class"]);
    expect(ticketGaps({ number: "9", expires: null, files: [], classes: ["RB"], state: "VIC" }, need)).toEqual(["expiry date", "photo"]);
  });
  it("says what class is needed when the card is not enough", () => {
    expect(ticketGaps({ number: "9", expires: future, files: file, classes: ["SB"], state: "VIC" }, need)).toEqual(["class (RB, RI or RA needed)"]);
  });
  it("is done with a card that covers the role, from any state", () => {
    const w = { role: "Rigger", tickets: [t(WHITE_CARD), hrw(["RI"], { state: "WA" })] };
    expect(onboardingBlockers(w)).toEqual([]);
  });
  it("lets a worker hold a card that has not been checked yet and still finish", () => {
    const w = { role: "Rigger", tickets: [t(WHITE_CARD), hrw(["RB"], { status: "pending_verification", verification: undefined })] };
    expect(onboardingBlockers(w)).toEqual([]);
    expect(roleBlockers(w)).toEqual(["High risk work licence not checked yet"]);
  });
  it("asks the slewing crane operator's capacity to work out the class", () => {
    expect(ticketNeeds("Slewing mobile crane operator", { tonnes: 80 })[1].hrw?.accepted).toEqual(["C1", "C0"]);
  });
});

describe("the role list", () => {
  it("offers the roles in the data, and still the older ones", () => {
    for (const n of ["Rigger", "Scissor lift operator", "Telehandler operator", "Excavator operator"]) expect(isListedRole(n)).toBe(true);
    expect(ALL_ROLE_NAMES).toContain("Plant operator");
    expect(ALL_ROLE_NAMES).toContain("Electrician");
  });
  it("reads a licence's own dates the same way as the rules", () => {
    expect(licenceState({ expires: past, status: "current", verification: checked }, today)).toBe("expired");
  });
});
