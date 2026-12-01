import { INDUCTION_TOPICS, type Action, type Project, type Subcontractor } from "../data";
import { addDays } from "../data";
import {
  captureMovement,
  confirmClass,
  confirmTracking,
  envActions,
  setTarget,
  upsertCarrier,
  upsertFacility,
  verifyMovement,
  markSetUp,
  type CaptureInput,
  type OpCtx,
} from "./ops";
import type { EnvState } from "./types";

export const DEMO_PROJECT_IDS = ["p-env-shell", "p-env-woll"];

const project = (id: string, name: string, address: string, client: string, stage: string, manager: string): Project => ({
  id,
  name,
  address,
  client,
  stage,
  manager,
  status: "Live",
  start: "2026-04-20",
  onSite: [],
  hours: 0,
  assembly: "Front boundary, by the letterbox",
  hospital: "Shellharbour Hospital",
  emergencyContact: "Sam Kowalski 0400 000 000",
  wardens: "Sam Kowalski",
  locations: ["Front", "Rear", "Level 1"],
  inductionTopics: INDUCTION_TOPICS,
});

const sub = (id: string, name: string, trade: string, docs: { kind: string; expires: string }[]): Subcontractor => ({
  id,
  name,
  trade,
  contact: "Demo contact",
  phone: "0400 111 222",
  projects: DEMO_PROJECT_IDS,
  approved: true,
  docs: docs.map((d, i) => ({ id: `${id}-d${i}`, kind: d.kind, expires: d.expires })),
});

/**
 * Two demo projects with carriers, facilities and a spread of loads: some clean, some with warnings, some failing.
 * Names are fictional and licence numbers are marked demo. Loading it twice does nothing the second time.
 */
export function buildEnvDemo(
  have: { projects: Project[]; subs: Subcontractor[]; actions: Action[] },
  env0: EnvState,
  base: Pick<OpCtx, "user" | "today" | "now">,
) {
  if (have.projects.some((p) => p.id === DEMO_PROJECT_IDS[0])) return null;

  const projects = [
    project("p-env-shell", "Shellharbour demolition and rebuild", "22 Lakeview Parade, Shellharbour NSW 2529", "Private owner", "Demolition", "Sam Kowalski"),
    project("p-env-woll", "Wollongong multi-unit build", "9 Crown Street, Wollongong NSW 2500", "Harbourview Developments", "Structure", "Sam Kowalski"),
  ];
  const subs = [
    sub("s-env-skips", "Illawarra Skip Bins (demo)", "Waste carrier", [{ kind: "Public liability insurance", expires: "2027-06-30" }]),
    sub("s-env-asb", "South Coast Asbestos Removal (demo)", "Asbestos removal and carting", [{ kind: "Public liability insurance", expires: "2027-03-31" }]),
    sub("s-env-budget", "Budget Bins (demo)", "Waste carrier", [{ kind: "Public liability insurance", expires: "2026-02-01" }]),
  ];
  const ctx: OpCtx = { ...base, projects: [...have.projects, ...projects], subs: [...have.subs, ...subs] };
  let env = env0;

  const fac = (name: string, type: "Landfill" | "Recycler" | "Transfer station", licenceNo: string, accepts: string[], verified: boolean, address: string) => {
    env = upsertFacility(env, { name, address, jurisdiction: "NSW", type, licenceNo, accepts, verifiedAt: verified ? "2026-04-15" : null, verifiedBy: verified ? "Sam Kowalski" : "", sourceUrl: "https://www.epa.nsw.gov.au/" }, ctx);
    return env.facilities[0].id;
  };
  const recycler = fac("Illawarra Resource Recovery (demo)", "Recycler", "EPL 0000-DEMO-1", ["gsw-non-putrescible"], true, "1 Industry Rd, Unanderra NSW (demo)");
  const landfill = fac("Shellharbour Landfill (demo)", "Landfill", "EPL 0000-DEMO-2", ["gsw-non-putrescible", "gsw-putrescible", "restricted"], true, "Dunmore NSW (demo)");
  const asbestos = fac("Southern Asbestos Disposal (demo)", "Landfill", "EPL 0000-DEMO-3", ["special"], true, "Demo address, NSW");

  env = upsertCarrier(env, { subId: "s-env-skips", abn: "00 000 000 001", abnCheckedAt: "2026-04-01", abnActive: true, eplNo: "", eplExpires: null, vehicles: ["Skip truck"], verifiedBy: "Sam Kowalski" }, ctx);
  env = upsertCarrier(env, { subId: "s-env-asb", abn: "00 000 000 002", abnCheckedAt: "2026-04-01", abnActive: true, eplNo: "EPL 0000-DEMO-C", eplExpires: addDays(12, base.today), vehicles: ["Tipper / truck and dog"], verifiedBy: "Sam Kowalski" }, ctx);
  env = upsertCarrier(env, { subId: "s-env-budget", abn: "00 000 000 003", abnCheckedAt: "2026-04-01", abnActive: true, eplNo: "", eplExpires: null, vehicles: ["Skip truck"], verifiedBy: "Sam Kowalski" }, ctx);

  const mk = (o: Partial<CaptureInput> & Pick<CaptureInput, "projectId" | "date" | "materialId" | "quantity" | "unit" | "facilityId" | "destination">): CaptureInput => ({
    time: "09:30",
    weighbridge: o.unit === "t",
    ticketNo: "",
    carrierId: "s-env-skips",
    vehicle: "Skip truck",
    vehicleRego: "DEMO01",
    cost: null,
    distanceKm: 15,
    sheetingM2: null,
    notes: "",
    files: [],
    ...o,
  });
  const run = (i: CaptureInput, finish?: { cls?: string; track?: boolean; verify?: boolean; ref?: string }) => {
    const r = captureMovement(env, i, ctx);
    env = r.env;
    const id = r.movement.id;
    if (finish?.cls) env = confirmClass(env, id, finish.cls, ctx);
    if (finish?.track) env = confirmTracking(env, id, finish.ref ?? "", ctx);
    if (finish?.verify) env = verifyMovement(env, id, ctx);
  };
  const sh = "p-env-shell";
  const wg = "p-env-woll";
  const clean = { cls: "gsw-non-putrescible", track: true, verify: true };

  run(mk({ projectId: sh, date: "2026-05-12", materialId: "brick", quantity: 12, unit: "t", facilityId: recycler, destination: "Recycler", ticketNo: "RR-4411", cost: 1560 }), clean);
  run(mk({ projectId: sh, date: "2026-05-12", materialId: "concrete", quantity: 18, unit: "t", facilityId: recycler, destination: "Recycler", ticketNo: "RR-4412", cost: 1260 }), clean);
  run(mk({ projectId: sh, date: "2026-05-14", materialId: "mixed", quantity: 4, unit: "bin", binM3: 6, facilityId: landfill, destination: "Landfill", ticketNo: "SL-901", cost: 2100 }));
  run(mk({ projectId: sh, date: "2026-05-20", materialId: "acm", quantity: 0.35, unit: "t", facilityId: asbestos, destination: "Landfill", ticketNo: "AD-77", carrierId: "s-env-asb", vehicle: "Tipper / truck and dog", sheetingM2: 24, cost: 1800 }), { cls: "special", track: true });
  run(mk({ projectId: sh, date: "2026-06-02", materialId: "timber-clean", quantity: 3, unit: "m3", facilityId: recycler, destination: "Recycler", ticketNo: "RR-4502" }), { cls: "gsw-non-putrescible", track: true });
  run(mk({ projectId: sh, date: "2026-06-10", materialId: "soil-contaminated", quantity: 20, unit: "t", facilityId: landfill, destination: "Landfill", ticketNo: "SL-955", suspectContamination: true }));
  run(mk({ projectId: sh, date: "2026-06-18", materialId: "mixed", quantity: 8, unit: "t", facilityId: landfill, destination: "Landfill", ticketNo: "SL-990", carrierId: "s-env-budget" }), { cls: "gsw-non-putrescible", track: true });
  run(mk({ projectId: wg, date: "2026-05-26", materialId: "plasterboard", quantity: 2.4, unit: "t", facilityId: recycler, destination: "Recycler", ticketNo: "RR-4520" }), clean);
  run(mk({ projectId: wg, date: "2026-06-05", materialId: "concrete", quantity: 22, unit: "t", facilityId: recycler, destination: "Reuse off site", ticketNo: "RR-4533" }), clean);
  run(mk({ projectId: wg, date: "2026-11-18", materialId: "mixed", quantity: 6, unit: "t", facilityId: landfill, destination: "Landfill", ticketNo: "SL-1203" }), clean);
  run(mk({ projectId: wg, date: "2026-11-25", materialId: "metals", quantity: 1.2, unit: "t", facilityId: recycler, destination: "Recycler", ticketNo: "RR-4602" }), clean);

  env = setTarget(env, { projectId: sh, diversionPct: 70, source: "Client", note: "Client brief asks for 70% diverted from landfill." });
  env = setTarget(env, { projectId: wg, diversionPct: 80, source: "Tender", note: "Tender requirement." });
  env = markSetUp(markSetUp(env, sh), wg);

  const actions = envActions(env, ctx, have.actions);
  return { projects, subs, env, actions };
}
