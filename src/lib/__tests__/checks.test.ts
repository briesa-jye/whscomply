import { describe, expect, it } from "vitest";
import { OWN_BUILDER, liveChecks, settleChecks, splitChecks, withChecks, withoutChecks, type Check } from "../checks";
import type { Ticket, Worker } from "../data";
import { CARD_KINDS, HRW_LICENCE_KIND } from "../hrw-data";
import { roleBlockers } from "../data";
import { checkQueue } from "../hrw-worker";

const today = "2026-12-21";
const seen = { by: "Sam", at: "2026-12-01", method: "sighted_original" as const, notes: "original" };
const tk = (id: string, kind: string, extra: Partial<Ticket> = {}): Ticket => ({ id, kind, number: "1", expires: "2030-01-01", ...extra });
const worker = (tickets: Ticket[], role = "Rigger"): Worker => ({ id: "w1", name: "Ryan", role, company: "own", phone: "", projects: [], tickets, inducted: [] });

/** every kind of ticket as the old data held it, with the decision on the ticket */
const old = () =>
  worker([
    tk("a", HRW_LICENCE_KIND, { classes: ["RB"], status: "current", verification: seen }),
    tk("b", HRW_LICENCE_KIND, { classes: ["RB"], status: "pending_verification" }),
    tk("c", CARD_KINDS.goldCard, { status: "rejected", verification: { ...seen, notes: "not on the register" } }),
    tk("d", "High risk work licence, crane"),
    tk("e", HRW_LICENCE_KIND, { classes: ["RB"], status: "interim_training", supervisor: { name: "Jo", licenceNumber: "RI1" } }),
    tk("f", "First aid"),
  ]);

describe("moving a worker's checks out of their tickets", () => {
  it("takes each decision off the ticket and into a check", () => {
    const { workers, checks } = splitChecks([old()], OWN_BUILDER, today);
    const t = (id: string) => workers[0].tickets.find((x) => x.id === id)!;
    expect(t("a").status).toBeUndefined();
    expect(t("a").verification).toBeUndefined();
    expect(checks.map((c) => [c.holdingId, c.result]).sort()).toEqual([
      ["a", "checked"],
      ["c", "rejected"],
      ["d", "carried_over"],
    ]);
    expect(checks.find((c) => c.holdingId === "c")).toMatchObject({ by: "Sam", notes: "not on the register", builderId: OWN_BUILDER });
  });
  it("leaves interim statuses and other tickets as they were", () => {
    const { workers } = splitChecks([old()], OWN_BUILDER, today);
    expect(workers[0].tickets.find((x) => x.id === "e")).toMatchObject({ status: "interim_training", supervisor: { name: "Jo" } });
    expect(workers[0].tickets.find((x) => x.id === "f")).toEqual(old().tickets[5]);
  });
  it("gives a ticket waiting to be checked no check", () => {
    const { checks } = splitChecks([old()], OWN_BUILDER, today);
    expect(checks.some((c) => c.holdingId === "b")).toBe(false);
  });
  it("round-trips: moving up then reading them back is the same data (the down migration)", () => {
    const { workers, checks } = splitChecks([old()], OWN_BUILDER, today);
    expect(withChecks(workers, checks)).toEqual([old()]);
  });
  it("saves no decision on a ticket", () => {
    expect(JSON.stringify(withoutChecks([old()]))).not.toMatch(/verification|pending_verification|"current"|"rejected"/);
  });
  it("does not change the tickets it was given", () => {
    const w = old();
    const before = JSON.stringify(w);
    splitChecks([w], OWN_BUILDER, today);
    withChecks([w], []);
    withoutChecks([w]);
    expect(JSON.stringify(w)).toBe(before);
  });
});

describe("reading a builder's checks", () => {
  const clean = [worker([tk("a", HRW_LICENCE_KIND, { classes: ["RB"] })])];
  const check = (extra: Partial<Check>): Check => ({ id: "c1", holdingId: "a", builderId: OWN_BUILDER, result: "checked", by: "Sam", at: today, method: "sighted_original", ...extra });
  it("reads a licence with no check as waiting to be checked", () => {
    expect(withChecks(clean, [])[0].tickets[0].status).toBe("pending_verification");
    expect(checkQueue(withChecks(clean, [])).map((i) => i.group)).toEqual(["new"]);
  });
  it("reads a checked licence as checked, and the role is covered", () => {
    const [w] = withChecks(clean, [check({})]);
    expect(w.tickets[0]).toMatchObject({ status: "current", verification: { by: "Sam", method: "sighted_original" } });
    expect(roleBlockers(w)).toEqual([]);
  });
  it("lets the latest decision win and keeps the earlier ones as history", () => {
    const list = [check({ id: "1", result: "rejected", notes: "wrong card" }), check({ id: "2", result: "checked" })];
    expect(withChecks(clean, list)[0].tickets[0].status).toBe("current");
    expect(withChecks(clean, [...list].reverse())[0].tickets[0].status).toBe("rejected");
  });
  it("never reads another builder's check", () => {
    const theirs = check({ builderId: "other-builder" });
    expect(withChecks(clean, [theirs])[0].tickets[0].status).toBe("pending_verification");
    expect(withChecks(clean, [theirs], "other-builder")[0].tickets[0].status).toBe("current");
    expect(roleBlockers(withChecks(clean, [theirs])[0])).toEqual(["High risk work licence not checked yet"]);
  });
  it("reads a carried-over check as on file from before, still accepted", () => {
    const before = [worker([tk("a", "High risk work licence, rigging", { classes: ["RB"] })])];
    const [w] = withChecks(before, [check({ result: "carried_over" })]);
    expect(w.tickets[0].status).toBeUndefined();
    expect(roleBlockers(w)).toEqual([]);
  });
});

describe("keeping the list tidy", () => {
  it("drops checks for tickets that are gone", () => {
    const checks: Check[] = [
      { id: "1", holdingId: "a", builderId: OWN_BUILDER, result: "checked", by: "x", at: today, method: "sighted_original" },
      { id: "2", holdingId: "gone", builderId: OWN_BUILDER, result: "checked", by: "x", at: today, method: "sighted_original" },
    ];
    expect(liveChecks(checks, [worker([tk("a", HRW_LICENCE_KIND)])]).map((c) => c.id)).toEqual(["1"]);
    expect(liveChecks(undefined, [])).toEqual([]);
  });
});

describe("settling before a save", () => {
  const built = (extra: Partial<Ticket>) => worker([tk("n", HRW_LICENCE_KIND, { classes: ["RB"], ...extra })]);
  it("records a decision made on a ticket as a check, once", () => {
    const w = built({ status: "current", verification: seen });
    const first = settleChecks([w], [], OWN_BUILDER, today);
    expect(first.checks).toHaveLength(1);
    expect(first.workers[0].tickets[0].verification).toBeUndefined();
    // settling what was just read back adds nothing
    const again = settleChecks(withChecks(first.workers, first.checks), first.checks, OWN_BUILDER, today);
    expect(again.checks).toEqual(first.checks);
  });
  it("keeps the earlier decision as history when a licence is rejected after being checked", () => {
    const first = settleChecks([built({ status: "current", verification: seen })], [], OWN_BUILDER, today);
    const rejected = withChecks(first.workers, first.checks);
    rejected[0].tickets[0] = { ...rejected[0].tickets[0], status: "rejected", verification: { by: "Jo", at: "2026-12-10", method: "sighted_original", notes: "expired card" } };
    const next = settleChecks(rejected, first.checks, OWN_BUILDER, today);
    expect(next.checks.map((c) => c.result)).toEqual(["checked", "rejected"]);
    expect(new Set(next.checks.map((c) => c.id)).size).toBe(2);
    expect(withChecks(next.workers, next.checks)[0].tickets[0].status).toBe("rejected");
  });
  it("gives a licence waiting to be checked no check, and keeps a ticket with no status as on file from before", () => {
    expect(settleChecks([built({ status: "pending_verification" })], [], OWN_BUILDER, today).checks).toEqual([]);
    expect(settleChecks([worker([tk("o", "High risk work licence, crane")])], [], OWN_BUILDER, today).checks.map((c) => c.result)).toEqual(["carried_over"]);
  });
});
