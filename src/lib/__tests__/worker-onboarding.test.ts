import { describe, expect, it } from "vitest";
import { addDays, approvalBlockers, roleBlockers, signOnBlockers, type Ticket } from "../data";
import { todayISO } from "../format";
import { onboardingBlockers, onboardingState, mergeTickets, ticketNeeds, WHITE_CARD } from "../worker-onboarding";
import { classesMeet, licencesForRole, minimumText } from "../worker-roles";

const file = [{ id: "f", name: "card.jpg", type: "image/jpeg", size: 1 }] as unknown as Ticket["files"];
const future = addDays(400, todayISO());
const t = (kind: string, extra: Partial<Ticket> = {}): Ticket => ({
  id: kind,
  kind,
  number: "123",
  expires: kind === WHITE_CARD ? null : future,
  files: file,
  ...extra,
});

describe("what each role is asked for", () => {
  it("always asks for the white card first", () => {
    expect(ticketNeeds("Labourer").map((n) => n.kind)).toEqual([WHITE_CARD]);
    expect(ticketNeeds("").map((n) => n.kind)).toEqual([WHITE_CARD]);
  });
  it("asks a rigger for the national high risk work licence, with RB as the lowest class", () => {
    const [, rig] = ticketNeeds("Rigger");
    expect(rig.kind).toBe("High risk work licence");
    expect(rig.hrw?.minimum).toBe("RB");
    expect(rig.hrw?.accepted).toEqual(["RB", "RI", "RA"]);
  });
  it("still asks an older, free-typed rigging role the older way", () => {
    const [, rig] = ticketNeeds("Senior rigger");
    expect(rig.licence?.kind).toBe("High risk work licence, rigging");
    expect(rig.licence?.minimum).toBe("RB");
    expect(minimumText(rig.licence!)).toBe("RB or higher");
  });
  it("asks a crane operator for a crane class, with no minimum", () => {
    const [, crane] = ticketNeeds("Crane operator");
    expect(crane.licence?.classes?.length).toBeGreaterThan(5);
    expect(crane.licence?.minimum).toBeUndefined();
  });
  it("still reads older, free-typed roles", () => {
    expect(licencesForRole("Scaffold supervisor").map((l) => l.kind)).toEqual(["High risk work licence, scaffolding"]);
    expect(licencesForRole("Formwork carpenter")).toEqual([]);
  });
});

describe("licence classes", () => {
  const rig = licencesForRole("Rigger")[0];
  it("accepts the minimum and anything above it", () => {
    expect(classesMeet(rig, ["RB"])).toBe(true);
    expect(classesMeet(rig, ["RI"])).toBe(true);
    expect(classesMeet(rig, ["RA"])).toBe(true);
  });
  it("refuses a class that is not rigging, or none at all", () => {
    expect(classesMeet(rig, ["SB"])).toBe(false);
    expect(classesMeet(rig, [])).toBe(false);
  });
  it("accepts a card recorded before classes were asked for", () => {
    expect(classesMeet(rig, undefined)).toBe(true);
  });
  it("scaffolding works the same way from SB", () => {
    const sc = licencesForRole("Scaffolder")[0];
    expect(classesMeet(sc, ["SI"])).toBe(true);
    expect(classesMeet(sc, ["RB"])).toBe(false);
  });
});

describe("role blockers with classes", () => {
  it("blocks a rigging supervisor whose card carries no class", () => {
    const w = { role: "Senior rigger", tickets: [t("High risk work licence, rigging", { classes: [] })] };
    expect(roleBlockers(w)).toEqual(["Rigging licence class is below RB or higher"]);
  });
  it("is clear for a rigging supervisor with RB", () => {
    const w = { role: "Senior rigger", tickets: [t("High risk work licence, rigging", { classes: ["RB"] })] };
    expect(roleBlockers(w)).toEqual([]);
  });
  it("leaves a legacy card with no classes field alone, for the older roles and the listed ones", () => {
    expect(roleBlockers({ role: "Senior rigger", tickets: [t("High risk work licence, rigging")] })).toEqual([]);
    expect(roleBlockers({ role: "Rigger", tickets: [t("High risk work licence, rigging")] })).toEqual([]);
  });
  it("asks for a crane class when the card has none", () => {
    const w = { role: "Crane operator", tickets: [t("High risk work licence, crane", { classes: [] })] };
    expect(roleBlockers(w)).toEqual(["Crane licence has no class recorded"]);
  });
});

describe("finishing onboarding", () => {
  it("lists the white card and the role licence for a new rigger", () => {
    expect(onboardingBlockers({ role: "Rigger", tickets: [] })).toEqual([
      "White card: add it",
      "High risk work licence: add it",
    ]);
  });
  it("lists the white card and the older licence for a role typed in", () => {
    expect(onboardingBlockers({ role: "Senior rigger", tickets: [] })).toEqual([
      "White card: add it",
      "Rigging licence: add it",
    ]);
  });
  it("wants the number and photo of the white card", () => {
    const w = { role: "Labourer", tickets: [t(WHITE_CARD, { number: "", files: [] })] };
    expect(onboardingBlockers(w)).toEqual(["White card: number, photo"]);
  });
  it("wants class, expiry and photo on a licence", () => {
    const w = {
      role: "Senior rigger",
      tickets: [t(WHITE_CARD), t("High risk work licence, rigging", { expires: null, files: [], classes: [] })],
    };
    expect(onboardingBlockers(w)).toEqual(["Rigging licence: class, expiry date, photo"]);
  });
  it("is complete with everything in", () => {
    const w = { role: "Rigger", tickets: [t(WHITE_CARD), t("High risk work licence", { classes: ["RB"], state: "NSW" })] };
    expect(onboardingBlockers(w)).toEqual([]);
  });
  it("asks for the role first when it is blank", () => {
    expect(onboardingBlockers({ role: " ", tickets: [t(WHITE_CARD)] })[0]).toBe("Their role");
  });
  it("makes a lapsed licence a blocker", () => {
    const w = {
      role: "Electrician",
      tickets: [t(WHITE_CARD), t("Electrical licence", { expires: "2020-01-01" })],
    };
    expect(onboardingBlockers(w)).toEqual(["Electrical licence has expired"]);
  });
  it("holds other tickets to number and photo too", () => {
    const w = { role: "Labourer", tickets: [t(WHITE_CARD), t("First aid", { files: [] })] };
    expect(onboardingBlockers(w)).toEqual(["First aid: photo"]);
  });
  it("does not insist on the strict checks for a worker added before onboarding", () => {
    const w = { role: "Labourer", tickets: [{ id: "x", kind: WHITE_CARD, number: "WC-1", expires: null }] };
    expect(onboardingState({})).toBe("none");
    expect(approvalBlockers(w)).toEqual([]);
  });
});

describe("the gate while onboarding is not finished", () => {
  const added = { addedBy: "Sam", addedAt: "2026-12-21 09:00" };
  it("stops approval and sign-on with one clear reason", () => {
    const w = { role: "Rigger", tickets: [], inducted: ["p1"], onboarding: added };
    expect(approvalBlockers(w)).toEqual(["Onboarding not finished"]);
    expect(signOnBlockers(w, "p1")).toEqual(["Onboarding not finished"]);
    expect(onboardingState(w)).toBe("waiting");
  });
  it("lets the usual rules take over once it is finished", () => {
    const w = {
      role: "Labourer",
      tickets: [{ id: "x", kind: WHITE_CARD, number: "WC-1", expires: null }],
      inducted: [],
      onboarding: { ...added, completedAt: "2026-12-21 09:30" },
    };
    expect(approvalBlockers(w)).toEqual([]);
    expect(onboardingState(w)).toBe("done");
  });
});

describe("saving what they submitted", () => {
  let n = 0;
  const id = () => `new-${++n}`;
  it("replaces a ticket of the same kind and keeps the rest", () => {
    const have = [t(WHITE_CARD, { id: "old", number: "OLD" }), t("First aid", { id: "fa" })];
    const out = mergeTickets(have, [{ kind: WHITE_CARD, number: "NEW", expires: null, files: file }], id);
    expect(out.map((x) => x.id)).toEqual(["fa", "new-1"]);
    expect(out.find((x) => x.kind === WHITE_CARD)?.number).toBe("NEW");
  });
});
