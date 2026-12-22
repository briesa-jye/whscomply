import { describe, expect, it } from "vitest";
import { alertSettingsOf, channelsFor, DEFAULT_CHANNELS, planAlerts, type AlertInput } from "../alerts";
import type { Attention } from "../attention";
import { addDays, type Subcontractor, type Worker } from "../data";

const att = (kind: Attention["kind"], title: string, rank: number): Attention => ({ id: title, kind, title, where: "Needs doing", due: "Soon", href: "/", tone: "owed", rank, who: "XX" });
const worker = (over: Partial<Worker> = {}): Worker => ({ id: "w1", name: "Lena Petrov", role: "Carpenter", company: "own", phone: "0412345678", email: "lena@example.com", projects: [], tickets: [], inducted: [], ...over });
const sub = (over: Partial<Subcontractor> = {}): Subcontractor => ({ id: "s1", name: "Apex Scaffolding", trade: "Scaffolding", contact: "Luca Romano", phone: "0400111222", email: "luca@apex.com.au", projects: [], approved: true, docs: [], ...over });
const OFF = { email: false, text: false };
const settings = (over: Partial<AlertInput["settings"]> = {}): AlertInput["settings"] => ({
  channels: { tickets: OFF, insurances: OFF, actions: OFF, incidents: OFF, swms: OFF, permits: OFF, inductions: OFF, plant: OFF },
  email: "sam@example.com",
  mobile: "0455000111",
  toWorkers: false,
  toSubs: false,
  ...over,
});
const input = (over: Partial<AlertInput> = {}): AlertInput => ({
  settings: settings(),
  notify: { tickets: true, insurances: true, actions: true, incidents: true },
  company: "Northgate Builders",
  yourName: "Sam Kowalski",
  attention: [],
  workers: [],
  subs: [],
  swms: [],
  inductionReminders: [],
  projectName: (id) => (id === "p1" ? "Harbour St" : "A project"),
  warnDays: 30,
  ...over,
});

describe("alertSettingsOf", () => {
  it("sends nothing until it is switched on, and falls back to the account email", () => {
    const a = alertSettingsOf({ company: { name: "N", abn: "", email: "safety@example.com", phone: "" } });
    expect(a.channels.tickets).toEqual({ email: false, text: false });
    expect(a).toMatchObject({ email: "safety@example.com", mobile: "", toWorkers: false, toSubs: false });
  });
  it("keeps what was saved and fills the rest", () => {
    const a = alertSettingsOf({ company: { name: "N", abn: "", email: "x@y.com", phone: "" }, alerts: { channels: { tickets: { email: true, text: false } } as never, mobile: "0400" } });
    expect(a.channels.tickets.email).toBe(true);
    expect(a.channels.incidents).toEqual({ email: false, text: false });
    expect(a.mobile).toBe("0400");
  });
});

describe("planAlerts, to you", () => {
  it("is empty when nothing is switched on", () => expect(planAlerts(input({ attention: [att("ticket", "Lena, White card", -1)] })).messages).toEqual([]));
  it("makes one email listing only the reminders that have email on, soonest first", () => {
    const p = planAlerts(input({ settings: settings({ channels: { ...settings().channels, tickets: { email: true, text: false } } }), attention: [att("ticket", "B ticket", 5), att("ticket", "A ticket", -2), att("action", "An action", 1)] }));
    expect(p.messages).toHaveLength(1);
    const m = p.messages[0];
    expect(m).toMatchObject({ audience: "you", channel: "email", address: "sam@example.com", count: 2, subject: "Northgate Builders: 2 things need attention" });
    expect(m.body.indexOf("A ticket")).toBeLessThan(m.body.indexOf("B ticket"));
    expect(m.body).not.toContain("An action");
  });
  it("makes one short text with the first item and how many more", () => {
    const p = planAlerts(input({ settings: settings({ channels: { ...settings().channels, incidents: { email: false, text: true } } }), attention: [att("incident", "Fall from ladder", 0), att("incident", "Near miss", 3)] }));
    expect(p.messages[0]).toMatchObject({ channel: "text", address: "0455000111", subject: "" });
    expect(p.messages[0].body).toContain("Fall from ladder");
    expect(p.messages[0].body).toContain("and 1 more");
    expect(p.messages[0].body.length).toBeLessThan(160);
  });
  it("respects the bell switch: a reminder that is off never goes out", () => {
    const p = planAlerts(input({ notify: { tickets: false, insurances: true, actions: true, incidents: true }, settings: settings({ channels: { ...settings().channels, tickets: { email: true, text: true } } }), attention: [att("ticket", "T", 0)] }));
    expect(p.messages).toEqual([]);
  });
  it("says what is missing when there is no address", () => {
    const p = planAlerts(input({ settings: settings({ mobile: " ", channels: { ...settings().channels, actions: { email: false, text: true } } }), attention: [att("action", "A", 0)] }));
    expect(p.messages[0]).toMatchObject({ address: "", blocked: "No mobile yet" });
  });
});

describe("planAlerts, to workers", () => {
  const ticketsOn = settings({ toWorkers: true, channels: { ...settings().channels, tickets: { email: true, text: true } } });
  const lena = worker({ tickets: [{ id: "t1", kind: "Working at heights", number: "1", expires: addDays(10), verified: true } as never, { id: "t2", kind: "Forklift", number: "2", expires: addDays(400) } as never] });
  it("tells a worker only about their own tickets that are running out, by email and by text", () => {
    const p = planAlerts(input({ settings: ticketsOn, workers: [lena] }));
    expect(p.messages.map((m) => [m.audience, m.channel, m.address])).toEqual([["worker", "email", "lena@example.com"], ["worker", "text", "0412345678"]]);
    expect(p.messages[0].body).toContain("Working at heights expires in 10 days");
    expect(p.messages[0].body).not.toContain("Forklift");
  });
  it("does nothing unless workers are switched on", () => expect(planAlerts(input({ settings: { ...ticketsOn, toWorkers: false }, workers: [lena] })).messages).toEqual([]));
  it("lists a worker with no email as skipped, and still texts them", () => {
    const p = planAlerts(input({ settings: ticketsOn, workers: [{ ...lena, email: undefined }] }));
    expect(p.messages.map((m) => m.channel)).toEqual(["text"]);
    expect(p.skipped).toEqual([{ who: "Lena Petrov", channel: "email" }]);
  });
  it("says expired for an expired one", () => {
    const p = planAlerts(input({ settings: ticketsOn, workers: [worker({ tickets: [{ id: "t", kind: "Forklift", number: "1", expires: addDays(-3) } as never] })] }));
    expect(p.messages[0].body).toContain("Forklift expired 3 days ago");
  });
});

describe("planAlerts, to subcontractors", () => {
  const on = settings({ toSubs: true, channels: { ...settings().channels, insurances: { email: true, text: false }, tickets: { email: true, text: false } } });
  const apex = sub({ docs: [{ id: "d1", kind: "Public liability insurance", expires: addDays(5) }, { id: "d2", kind: "Licence", expires: addDays(300) }] });
  const crew = worker({ id: "w9", name: "Kai Anderson", company: "s1", tickets: [{ id: "t", kind: "White card", number: "1", expires: addDays(-1) } as never] });
  it("sends the representative one email with the company's documents and the crew's tickets", () => {
    const p = planAlerts(input({ settings: on, subs: [apex], workers: [crew] }));
    expect(p.messages).toHaveLength(1);
    expect(p.messages[0]).toMatchObject({ audience: "subcontractor", channel: "email", address: "luca@apex.com.au", count: 2 });
    expect(p.messages[0].body).toContain("Public liability insurance expires in 5 days");
    expect(p.messages[0].body).toContain("Kai Anderson, White card expired 1 day ago");
    expect(p.messages[0].body).not.toContain("Licence");
    expect(p.messages[0].body.startsWith("Hi Luca")).toBe(true);
  });
  it("sends nothing for a subcontractor whose paperwork is fine, or when it is switched off", () => {
    expect(planAlerts(input({ settings: on, subs: [sub()] })).messages).toEqual([]);
    expect(planAlerts(input({ settings: { ...on, toSubs: false }, subs: [apex] })).messages).toEqual([]);
  });
});

describe("the defaults", () => {
  const base = { company: { name: "N", abn: "", email: "x@y.com", phone: "" } };
  it("send SWMS and permit sign-offs by text, inductions and plant by email, and nothing else", () => {
    const c = alertSettingsOf(base).channels;
    expect(c.swms).toEqual({ email: false, text: true });
    expect(c.permits).toEqual({ email: false, text: true });
    expect(c.inductions).toEqual({ email: true, text: false });
    expect(c.plant).toEqual({ email: true, text: false });
    for (const k of ["tickets", "insurances", "actions", "incidents"] as const) expect(c[k]).toEqual({ email: false, text: false });
  });
  it("let what was saved win over the default", () => {
    const c = alertSettingsOf({ ...base, alerts: { channels: { swms: { email: true, text: true } } as never } }).channels;
    expect(c.swms).toEqual({ email: true, text: true });
    expect(c.permits).toEqual(DEFAULT_CHANNELS.permits);
  });
  it("use a person's own choice, and the default for what they have not chosen", () => {
    const d = alertSettingsOf(base).channels;
    expect(channelsFor(d, undefined, "swms")).toEqual({ email: false, text: true });
    expect(channelsFor(d, { swms: { email: true, text: false } }, "swms")).toEqual({ email: true, text: false });
    expect(channelsFor(d, { swms: { email: true, text: false } }, "inductions")).toEqual({ email: true, text: false });
  });
});

describe("SWMS, permits, inductions and plant", () => {
  const defaults = alertSettingsOf({ company: { name: "N", abn: "", email: "sam@example.com", phone: "" } });
  const mine = { ...defaults, mobile: "0455000111" };
  const swms = [{ id: "sw1", title: "Formwork", projectId: "p1", status: "Active" as const, required: ["w1", "w9"], signed: ["w9"] }];
  const ind = [{ projectId: "p1", redo: ["w1"], expired: [], soon: [] }];
  it("tells you by text about SWMS and permit sign-offs, and by email about inductions and plant", () => {
    const p = planAlerts(input({ settings: mine, attention: [att("swms", "Formwork: 1 unsigned", -1), att("permit", "Permit to approve", 0), att("induction", "1 worker to redo", -600), att("plant", "Crane review", -800)] }));
    const text = p.messages.find((m) => m.channel === "text")!;
    const email = p.messages.find((m) => m.channel === "email")!;
    expect(text).toMatchObject({ address: "0455000111", count: 2 });
    expect(text.body).toContain("Formwork");
    expect(email).toMatchObject({ address: "sam@example.com", count: 2 });
    expect(email.body).toContain("Crane review");
    expect(email.body).not.toContain("Permit to approve");
  });
  it("texts a worker about a SWMS they have to sign and emails them about an induction, by the default", () => {
    const p = planAlerts(input({ settings: { ...mine, toWorkers: true }, workers: [worker({ id: "w1" })], swms, inductionReminders: ind }));
    const toWorker = p.messages.filter((m) => m.audience === "worker");
    expect(toWorker.map((m) => [m.channel, m.address])).toEqual([["email", "lena@example.com"], ["text", "0412345678"]]);
    expect(toWorker.find((m) => m.channel === "text")!.body).toContain("SWMS to sign: Formwork (Harbour St)");
    expect(toWorker.find((m) => m.channel === "email")!.body).toContain("Site induction to do again: Harbour St");
  });
  it("follows the worker's own choice instead of the default", () => {
    const w = worker({ id: "w1", alertPrefs: { swms: { email: true, text: false }, inductions: { email: false, text: true } } });
    const p = planAlerts(input({ settings: { ...mine, toWorkers: true }, workers: [w], swms, inductionReminders: ind }));
    expect(p.messages.find((m) => m.channel === "email")!.body).toContain("SWMS to sign");
    expect(p.messages.find((m) => m.channel === "text")!.body).toContain("Site induction to do again");
  });
  it("leaves out a worker who has already signed", () => {
    const p = planAlerts(input({ settings: { ...mine, toWorkers: true }, workers: [worker({ id: "w9" })], swms }));
    expect(p.messages).toEqual([]);
  });
  it("tells a subcontractor's representative about their crew's SWMS and inductions, on the representative's own choice", () => {
    const crew = worker({ id: "w1", name: "Kai Anderson", company: "s1" });
    const s = sub({ alertPrefs: { swms: { email: true, text: false } } });
    const p = planAlerts(input({ settings: { ...mine, toSubs: true }, subs: [s], workers: [crew], swms, inductionReminders: ind }));
    const email = p.messages.find((m) => m.audience === "subcontractor" && m.channel === "email")!;
    expect(email.body).toContain("Kai Anderson: SWMS to sign: Formwork (Harbour St)");
    expect(email.body).toContain("Kai Anderson: Site induction to do again");
    expect(p.messages.filter((m) => m.audience === "subcontractor")).toHaveLength(1);
  });
});
