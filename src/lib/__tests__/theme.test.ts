import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

/** The custom properties set inside the first block that starts with this selector. */
function block(selector: string) {
  const i = css.indexOf(`${selector} {`);
  expect(i, `${selector} block`).toBeGreaterThan(-1);
  const body = css.slice(css.indexOf("{", i) + 1, css.indexOf("}", i));
  return new Set([...body.matchAll(/(--[a-z-]+):/g)].map((m) => m[1]));
}

describe("dark theme", () => {
  const light = block(":root");
  const dark = block('html[data-theme="dark"]');

  it("gives every surface and text colour a dark value", () => {
    for (const t of ["--bg", "--surface", "--tint", "--line", "--ink", "--ink-soft", "--overlay"]) expect(dark.has(t), t).toBe(true);
  });

  it("keeps the brand orange the same in both themes", () => {
    expect(light.has("--accent")).toBe(true);
    expect(dark.has("--accent")).toBe(false);
  });

  it("pins the ISO writing stage panel to the light palette, restores light for print, and switches dark: utilities on the app's theme", () => {
    expect(css).toContain('html[data-theme="dark"] .keep-light');
    expect(css).toMatch(/@media print\s*{\s*html\[data-theme="dark"\]/);
    expect(css).toContain('@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *))');
  });

  it("never lets a dialog backdrop use the inverted ink colour", () => {
    expect(css).toContain("--color-overlay: var(--overlay)");
  });
});
