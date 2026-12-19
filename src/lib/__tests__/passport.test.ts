import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { passportFor, passportText, REQUIRED_DOCS } from "../passport";

beforeAll(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 5, 15, 9, 0));
});
afterAll(() => vi.useRealTimers());

const day = (n: number) => {
  const d = new Date(2026, 5, 15 + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const docs = (expires: string | null = day(200)) => REQUIRED_DOCS.map((kind, i) => ({ id: `d${i}`, kind, expires }));
const card = { id: "k", kind: "White card", number: "1", expires: null };

describe("passportFor", () => {
  it("is ready when everything is current", () => {
    const p = passportFor({ docs: docs(), prequal: [{ id: "a", text: "x", done: true }] }, [{ tickets: [card] }]);
    expect(p.level).toBe("ready");
    expect(p.score).toBe(100);
  });

  it("is not ready when a document is missing, and says which", () => {
    const p = passportFor({ docs: docs().slice(1) }, [{ tickets: [card] }]);
    expect(p.level).toBe("not-ready");
    expect(p.items.find((i) => i.state === "missing")?.label).toBe(REQUIRED_DOCS[0]);
  });

  it("treats an expired document as missing and an expiring one as a watch", () => {
    expect(passportFor({ docs: docs(day(-1)) }, [{ tickets: [card] }]).level).toBe("not-ready");
    expect(passportFor({ docs: docs(day(10)) }, [{ tickets: [card] }]).level).toBe("nearly");
  });

  it("counts crew without a white card against the passport", () => {
    const p = passportFor({ docs: docs() }, [{ tickets: [card] }, { tickets: [] }]);
    expect(p.items.find((i) => i.id === "crew")?.state).toBe("missing");
  });

  it("only half counts for a watch item", () => {
    const p = passportFor({ docs: docs() }, []);
    expect(p.level).toBe("nearly");
    expect(p.score).toBeLessThan(100);
  });
});

describe("passportText", () => {
  it("lists every item in plain text", () => {
    const p = passportFor({ docs: docs() }, [{ tickets: [card] }]);
    const t = passportText("Ridgeway Concreting", "Concrete", p, day(0));
    expect(t).toContain("Ridgeway Concreting (Concrete)");
    expect(t.split("\n").filter((l) => l.startsWith("OK:")).length).toBeGreaterThan(3);
  });
});
