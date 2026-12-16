import { describe, expect, it } from "vitest";
import { seedSubcontractors, seedWorkers } from "../data";
import { guessFile, parseDelimited, planItems, readTable, toDate } from "../import";
import { applyImport, type ImportActions } from "../import-apply";

const none = { projects: [], subs: [], workers: [], plant: [] };
const table = (csv: string, sheet?: string) => readTable(parseDelimited(csv), sheet);

describe("reading exports", () => {
  it("handles quotes, semicolons and Australian dates", () => {
    expect(parseDelimited('a,b\n"Smith, Jo","said ""hi"""')).toEqual([["a", "b"], ["Smith, Jo", 'said "hi"']]);
    expect(parseDelimited("a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
    expect([toDate("3/4/2027"), toDate("2027-04-03"), toDate("3 Apr 27"), toDate(46480), toDate("31/02/2027"), toDate("soon")]).toEqual(["2027-04-03", "2027-04-03", "2027-04-03", "2027-04-03", null, null]);
  });

  it("tells the lists apart, past a title row", () => {
    expect(table("Staff register\n\nEmployee Name,Position,White Card,Forklift\nJo,Labourer,yes,1/2/2027").kind).toBe("workers");
    expect(table("Company,Trade,Email,Public Liability Expiry\nX,Tiling,a@b.co,1/2/2027").kind).toBe("subcontractors");
    expect(table("Job Name,Address,Client\nA,1 St,B").kind).toBe("projects");
    expect(table("Asset,Serial Number,Next Service\nDigger,123,1/2/2027").kind).toBe("plant");
    expect(table("Colour,Size\nred,big").kind).toBeNull();
  });

  it("turns ticket columns and repeated rows into one worker's tickets", () => {
    const [matrix] = planItems("workers", table("Name,White card,First aid,Forklift\nJo,yes,,1/2/2027"), none);
    expect(matrix.tickets).toEqual([
      { kind: "General construction induction (white card)", number: "", expires: null },
      { kind: "High risk work licence, forklift", number: "", expires: "2027-02-01" },
    ]);
    const long = planItems("workers", table("First name,Last name,Ticket type,Expiry\nJo,Lee,White card,\nJo,Lee,First Aid,1/2/2027"), none);
    expect(long).toHaveLength(1);
    expect(long[0]).toMatchObject({ name: "Jo Lee", status: "new" });
    expect(long[0].tickets).toHaveLength(2);
  });

  it("skips who is already here unless they bring a new ticket", () => {
    const who = seedWorkers[0].name;
    const [again, newer] = [
      planItems("workers", table(`Name,White card\n${who},yes`), { ...none, workers: seedWorkers }),
      planItems("workers", table(`Name,Confined space\n${who},1/2/2027`), { ...none, workers: seedWorkers }),
    ];
    expect([again[0].status, newer[0].status]).toEqual(["skip", "update"]);
  });
});

describe("applying an import", () => {
  it("joins workers to the businesses and projects they name", () => {
    const log: string[] = [];
    let n = 0;
    const act: ImportActions = {
      addProject: (p) => (log.push(`project ${p.name}`), `p${++n}`),
      addSub: (x) => (log.push(`sub ${x.name}`), `s${++n}`),
      addWorker: (w) => (log.push(`worker ${w.name} ${w.company} ${w.projects}`), `w${++n}`),
      addTicket: (id, t) => log.push(`ticket ${id} ${t.kind}`),
      addDoc: (id, d) => log.push(`doc ${id} ${d.kind} ${d.expires}`),
      addPlant: (p) => log.push(`plant ${p.name} ${p.projectId}`),
    };
    const batch = (csv: string) => {
      const t = table(csv);
      return { kind: t.kind!, items: planItems(t.kind!, t, none) };
    };
    const result = applyImport(
      [batch("Name,Role,Company,Project,First aid\nJo,Tiler,Tile Co,Hill St,1/2/2027"), batch("Job name,Address,Client\nHill St,1 Hill St,A")],
      none,
      act,
      { business: "Us", manager: "Me", plantProject: "" },
    );
    expect(log).toEqual(["project Hill St", "sub Tile Co", "worker Jo s2 p1", "ticket w3 First aid"]);
    expect(result.added).toMatchObject({ projects: 1, subcontractors: 1, workers: 1 });
  });
});

describe("sorting files by name", () => {
  it("finds the business, the document and the date", () => {
    expect(guessFile("Apex Scaffolding - Public Liability 30-06-2027.pdf", seedSubcontractors, seedWorkers)).toEqual({ target: { type: "sub", id: "s-apex" }, kind: "Public liability insurance", expires: "2027-06-30" });
  });
  it("finds the person for a ticket", () => {
    expect(guessFile("ryan_dunn_first_aid.jpg", seedSubcontractors, seedWorkers)).toMatchObject({ target: { type: "worker", id: "w-dunn" }, kind: "First aid" });
  });
  it("leaves what it cannot tell for a person to choose", () => {
    expect(guessFile("scan0001.pdf", seedSubcontractors, seedWorkers)).toEqual({ target: null, kind: "", expires: "" });
  });
});
