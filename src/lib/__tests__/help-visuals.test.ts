import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { helpById } from "../help";
import { arrowFor, HOW_DO_I, visualIds, visualsFor } from "../help-visuals";

describe("visual walkthroughs", () => {
  it("belong to a guide that exists, and have their pictures", () => {
    expect(visualIds().length).toBeGreaterThan(20);
    for (const id of visualIds()) {
      expect(helpById(id), id).toBeTruthy();
      for (const step of visualsFor(id)) {
        expect(step.title && step.text, id).toBeTruthy();
        for (const shot of [step.desktop, step.phone]) {
          expect(existsSync(join(process.cwd(), "public", shot.src)), shot.src).toBe(true);
          for (const m of shot.marks) {
            const [x, y, w, h] = m.box;
            expect(x >= 0 && y >= 0 && x + w <= 1.001 && y + h <= 1.001, shot.src).toBe(true);
          }
        }
      }
    }
  });
  it("offers only walkthroughs that exist as picture cards", () => {
    for (const [id] of HOW_DO_I) expect(visualsFor(id).length, id).toBeGreaterThan(0);
  });
  it("keeps every arrow on the picture", () => {
    for (const id of visualIds())
      for (const step of visualsFor(id))
        for (const shot of [step.desktop, step.phone])
          for (const m of shot.marks) {
            const a = arrowFor(m.box, shot.width, shot.height, 80);
            for (const p of [a.from, a.to]) {
              expect(p.x >= -10 && p.x <= shot.width + 10 && p.y >= -10 && p.y <= shot.height + 10, `${shot.src} ${m.say}`).toBe(true);
            }
          }
  });
});
