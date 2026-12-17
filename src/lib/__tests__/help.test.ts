import { describe, expect, it } from "vitest";
import { COMMON_JOBS, FOLLOW_ON, HELP, HELP_CATEGORIES, START_HERE, helpById, highlight, neighbours, outline, readMinutes, searchHelp, searchTokens, slugify } from "../help";

describe("help content", () => {
  it("has unique ids and known topics", () => {
    expect(new Set(HELP.map((a) => a.id)).size).toBe(HELP.length);
    for (const a of HELP) expect(HELP_CATEGORIES).toContain(a.category);
  });
  it("only sends readers on to guides that exist, never back to the same one", () => {
    for (const [id, list] of Object.entries(FOLLOW_ON)) {
      expect(helpById(id), id).toBeTruthy();
      for (const to of list) {
        expect(helpById(to), `${id} to ${to}`).toBeTruthy();
        expect(to).not.toBe(id);
      }
    }
  });
  it("points the featured lists at real guides", () => {
    for (const id of [...START_HERE, ...COMMON_JOBS]) expect(helpById(id), id).toBeTruthy();
  });
});

describe("searchHelp", () => {
  it("finds a guide by its title, best match first", () => {
    expect(searchHelp("permit")[0].article.id).toBe("permits");
  });
  it("treats plurals alike", () => {
    expect(searchHelp("permits")[0].article.id).toBe("permits");
    expect(searchTokens("Inductions!")).toEqual(["induction"]);
  });
  it("finds guides by words they do not use", () => {
    expect(searchHelp("injury").map((h) => h.article.id)).toContain("incidents");
    expect(searchHelp("licence").map((h) => h.article.id)).toContain("workers-tickets");
  });
  it("needs every word", () => {
    expect(searchHelp("permit zebra")).toEqual([]);
    expect(searchHelp("   ")).toEqual([]);
  });
  it("gives a snippet that mentions the word", () => {
    const h = searchHelp("weighbridge")[0];
    expect(h.snippet.toLowerCase()).toContain("weighbridge");
  });
});

describe("highlight", () => {
  it("marks matches and keeps all the text", () => {
    const parts = highlight("Open the Permit list", ["permit"]);
    expect(parts.filter((p) => p.hit).map((p) => p.text)).toEqual(["Permit"]);
    expect(parts.map((p) => p.text).join("")).toBe("Open the Permit list");
  });
  it("is safe with odd characters", () => {
    expect(() => highlight("a (b) c", ["(b"])).not.toThrow();
    expect(highlight("plain", [])).toEqual([{ text: "plain", hit: false }]);
  });
});

describe("reading helpers", () => {
  it("builds a contents list from the headings", () => {
    expect(outline("## One\ntext\n## Two words\n- a")).toEqual([
      { id: "one", title: "One" },
      { id: "two-words", title: "Two words" },
    ]);
    expect(slugify("Good to know!")).toBe("good-to-know");
  });
  it("estimates reading time, at least a minute", () => {
    expect(readMinutes("short")).toBe(1);
    expect(readMinutes("word ".repeat(600))).toBe(3);
  });
  it("finds the guides either side", () => {
    const first = HELP.find((a) => a.category === "Getting started")!;
    expect(neighbours(first.id).prev).toBeUndefined();
    expect(neighbours(first.id).next?.category).toBe("Getting started");
    expect(neighbours("nope")).toEqual({});
  });
});
