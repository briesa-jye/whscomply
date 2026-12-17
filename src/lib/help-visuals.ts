import data from "./help-visuals.json";

/** One thing to point at: where it sits, as fractions of the picture, and what to do with it. */
export type Mark = { say?: string; box: number[] };
export type Shot = { src: string; width: number; height: number; marks: Mark[] };
export type VisualStep = { title: string; text: string; desktop: Shot; phone: Shot };

/** Made by scripts/help-shots.mjs from scripts/help-guides.mjs: do not edit the JSON by hand. */
const VISUALS = data as unknown as Record<string, VisualStep[]>;

export const visualsFor = (id: string): VisualStep[] => VISUALS[id] ?? [];
export const hasVisuals = (id: string) => id in VISUALS;
export const visualIds = () => Object.keys(VISUALS);

/** The questions people actually ask, shown as picture cards at the top of Help. */
export const HOW_DO_I: [id: string, question: string][] = [
  ["swms", "Write a SWMS"],
  ["incidents", "Report an incident"],
  ["permits", "Request a permit"],
  ["inductions", "Induct or sign on a worker"],
  ["toolbox-talks", "Run a toolbox talk"],
  ["workers-tickets", "Add a worker"],
  ["defects", "Log a defect"],
  ["inspections", "Do an inspection"],
  ["subcontractors", "Add a subcontractor"],
  ["site-diary", "Fill in the site diary"],
  ["notices-photos", "Post a notice or photo"],
  ["reports", "Get the safety numbers"],
];

/** The order a new business sets itself up in, shown as numbered picture cards at the top of Help. */
export const ONBOARDING: [id: string, title: string][] = [
  ["onboard-signup", "Create your account"],
  ["onboard-company", "Set up your business"],
  ["onboard-team", "Add your team"],
  ["onboard-import", "Bring your data across"],
  ["workers-tickets", "Add your workers"],
  ["subcontractors", "Add your subcontractors"],
  ["onboard-project", "Start your first project"],
  ["onboard-project-team", "Assign staff to the project"],
  ["onboard-invite-sub", "Invite subcontractors to the project"],
  ["inductions", "Get workers on site"],
];

type Side = "right" | "left" | "bottom" | "top";

/**
 * Where the arrow for a mark starts and ends, in the picture's own pixels. It comes in from a side with room on
 * the picture where it does not cross another marked thing, so it stays readable when buttons sit together.
 */
export function arrowFor(box: number[], width: number, height: number, length: number, others: number[][] = []) {
  const px = (b: number[]) => ({ x: b[0] * width, y: b[1] * height, w: b[2] * width, h: b[3] * height });
  const { x, y, w, h } = px(box);
  const room: Record<Side, number> = { left: x, right: width - x - w, top: y, bottom: height - y - h };
  const gap = 8;
  const mid = { x: x + w / 2, y: y + h / 2 };
  const build = (side: Side) => {
    const reach = Math.max(24, Math.min(length, room[side] - 12));
    if (side === "right") return { side, from: { x: x + w + gap + reach, y: mid.y }, to: { x: x + w + gap, y: mid.y } };
    if (side === "left") return { side, from: { x: x - gap - reach, y: mid.y }, to: { x: x - gap, y: mid.y } };
    if (side === "bottom") return { side, from: { x: mid.x, y: y + h + gap + reach }, to: { x: mid.x, y: y + h + gap } };
    return { side, from: { x: mid.x, y: y - gap - reach }, to: { x: mid.x, y: y - gap } };
  };
  const crosses = (side: Side) => {
    const a = build(side);
    // the arrow and the number at its tail, with a little breathing space
    const pad = 16;
    const [l, r] = [Math.min(a.from.x, a.to.x) - pad, Math.max(a.from.x, a.to.x) + pad];
    const [t, b] = [Math.min(a.from.y, a.to.y) - pad, Math.max(a.from.y, a.to.y) + pad];
    return others.some((o) => {
      const n = px(o);
      return l < n.x + n.w && r > n.x && t < n.y + n.h && b > n.y;
    });
  };
  const order: Side[] = ["right", "left", "bottom", "top"];
  const fits = order.filter((s) => room[s] >= length + 12);
  const side = fits.find((s) => !crosses(s)) ?? fits[0] ?? order.reduce((a, b) => (room[b] > room[a] ? b : a));
  return build(side);
}

/** A close-up for a picture card: how to size and place the screenshot so the thing to press is in view. */
export function closeUp(box: number[], shot: { width: number; height: number }, frame = 16 / 9, zoom = 2.3) {
  // height of the zoomed picture, as a multiple of the card's height
  const tall = zoom * (shot.height / shot.width) * frame;
  const clamp = (v: number, min: number) => Math.min(0, Math.max(min, v));
  return {
    width: zoom * 100,
    left: clamp(0.5 - (box[0] + box[2] / 2) * zoom, 1 - zoom) * 100,
    top: clamp(0.5 - (box[1] + box[3] / 2) * tall, 1 - tall) * 100,
  };
}
