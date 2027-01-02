import { describe, expect, it } from "vitest";
import { parse } from "@/components/app/Markdown";

const lists = (src: string) => parse(src).filter((b) => b.kind === "ol").map((b) => [b.start, b.lines.length]);

describe("numbered lists", () => {
  it("keeps items with blank lines between them in one list", () => {
    expect(lists("1. One\n\n2. Two\n\n3. Three")).toEqual([[1, 3]]);
    expect(lists("1. One\n\n1. Two")).toEqual([[1, 2]]);
  });

  it("carries on the count after bullets under an item", () => {
    expect(lists("1. One\n- a\n- b\n2. Two")).toEqual([[1, 1], [2, 1]]);
  });

  it("starts again under a new heading", () => {
    expect(lists("1. One\n\n## Next\n\n1. Again")).toEqual([[1, 1], [1, 1]]);
  });
});
