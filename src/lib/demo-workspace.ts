import type { DemoUser } from "./demo-accounts";
import {
  INDUCTION_TOPICS,
  INSPECTION_TEMPLATES,
  PERMIT_CHECKS,
  addDays,
  noSilica,
  type Action,
  type Chemical,
  type Defect,
  type DiaryEntry,
  type Drawing,
  type Incident,
  type Inspection,
  type InspectionSchedule,
  type Member,
  type Notice,
  type Permit,
  type PermitKind,
  type Plant,
  type ProgTask,
  type Project,
  type Rfi,
  type Risk,
  type Settings,
  type Subcontractor,
  type Swms,
  type Talk,
  type Visitor,
  type Worker,
} from "./data";

type Workspace = {
  settings: Settings;
  projects: Project[];
  workers: Worker[];
  subs: Subcontractor[];
  members: Member[];
  swms: Swms[];
  risks: Risk[];
  talks: Talk[];
  inspections: Inspection[];
  incidents: Incident[];
  actions: Action[];
  permits: Permit[];
  plant: Plant[];
  chemicals: Chemical[];
  diaries: DiaryEntry[];
  defects: Defect[];
  rfis: Rfi[];
  tasks: ProgTask[];
  notices: Notice[];
  drawings: Drawing[];
  schedules: InspectionSchedule[];
  visitors: Visitor[];
};

const ID = "p-wattle";
const CREW = ["w-dunn", "w-kim", "w-silva"];
const SUBS = ["s-apex", "s-volt"];
const checks = (kind: PermitKind, done: (i: number) => boolean) => PERMIT_CHECKS[kind].map((text, i) => ({ id: `c${i}`, text, done: done(i) }));

/** A fourth job for a reviewer's workspace: townhouses with trenching, trusses and a few things that need attention. */
function withFourthProject<W extends Workspace>(w: W, me: string): W {
  const today = addDays(0);
  return {
    ...w,
    projects: [
      ...w.projects,
      {
        id: ID,
        name: "Wattle Grove Townhouses",
        address: "22 Wattle Grove, Penrith",
        client: "Nepean Living",
        stage: "Ground floor slabs and wall frames",
        manager: me,
        status: "Live",
        start: addDays(-64),
        onSite: ["w-kim", "w-silva"],
        hours: 4100,
        assembly: "Footpath at the Wattle Grove entry gate",
        hospital: "Nepean Hospital, Derby St, Kingswood",
        emergencyContact: `${me} 0412 555 040`,
        wardens: "Ryan Dunn, Jae Kim",
        locations: ["Townhouses 1 to 4", "Townhouses 5 to 8", "Driveway", "Services trench", "Site office", "Laydown area"],
        inductionTopics: INDUCTION_TOPICS,
      },
    ],
    workers: w.workers.map((x) => (CREW.includes(x.id) ? { ...x, projects: [...x.projects, ID], inducted: [...x.inducted, ID] } : x)),
    subs: w.subs.map((x) => (SUBS.includes(x.id) ? { ...x, projects: [...x.projects, ID] } : x)),
    swms: [
      ...w.swms,
      {
        id: "sw-wg-trench",
        title: "Trenching for sewer and stormwater",
        projectId: ID,
        version: 2,
        status: "Active",
        highRisk: true,
        owner: "Ryan Dunn",
        updated: addDays(-6),
        required: CREW,
        signed: ["w-dunn", "w-silva"],
        steps: [
          { id: "st1", task: "Locate services", hazard: "Striking gas or electricity", controls: "Current Before You Dig plans on site, locator sweep, pothole by hand within 500 mm of a marked service.", risk: "High" },
          { id: "st2", task: "Excavate to 1.8 m", hazard: "Trench collapse", controls: "Trench shields below 1.5 m, spoil kept 1 m back, ladder within 6 m of every worker.", risk: "High" },
        ],
      },
      {
        id: "sw-wg-truss",
        title: "Roof truss installation",
        projectId: ID,
        version: 1,
        status: "Draft",
        highRisk: true,
        owner: me,
        updated: addDays(-1),
        required: CREW,
        signed: [],
        steps: [{ id: "st1", task: "Stand and brace trusses", hazard: "Fall from height, truss collapse", controls: "Perimeter scaffold, internal fall protection, temporary bracing before anyone leans on a truss.", risk: "High" }],
      },
    ],
    risks: [
      ...w.risks,
      { id: "r-wg1", projectId: ID, hazard: "Unshored services trench beside the driveway", category: "Excavation", likelihood: 4, consequence: 5, controls: "Trench shields, barriers, daily check and after rain", resL: 2, resC: 5, owner: "Ryan Dunn", review: addDays(5), status: "Open" },
      { id: "r-wg2", projectId: ID, hazard: "Reversing deliveries at a shared driveway", category: "Plant and vehicles", likelihood: 3, consequence: 4, controls: "Booked deliveries, spotter, pedestrians held at the gate", resL: 2, resC: 4, owner: me, review: addDays(-2), status: "Open" },
      { id: "r-wg3", projectId: ID, hazard: "Silica dust from cutting blockwork", category: "Health", likelihood: 4, consequence: 4, controls: "Wet cutting, on-tool extraction, P2 or better respirators fit tested", resL: 2, resC: 4, owner: "Jae Kim", review: addDays(20), status: "Controlled" },
    ],
    talks: [
      ...w.talks,
      { id: "tb-wg1", projectId: ID, topic: "Working near the services trench", date: addDays(-1), presenter: "Ryan Dunn", notes: "Shields, ladders and keeping spoil back. Stop after heavy rain until it is checked.", expected: CREW, attended: ["w-dunn", "w-silva"] },
      { id: "tb-wg2", projectId: ID, topic: "Falls from roof trusses", date: addDays(3), presenter: me, notes: "", expected: CREW, attended: [] },
    ],
    inspections: [
      ...w.inspections,
      {
        id: "in-wg1",
        projectId: ID,
        title: "Daily site walk",
        kind: "Daily site walk",
        date: addDays(-1),
        inspector: me,
        status: "Complete",
        items: INSPECTION_TEMPLATES["Daily site walk"].map((text, i) => ({ id: `i${i}`, text, result: i === 1 ? "fail" : "pass", note: i === 1 ? "Offcuts across the walkway at townhouse 3." : "" })),
      },
    ],
    incidents: [
      ...w.incidents,
      {
        id: "inc-wg1",
        projectId: ID,
        type: "Near miss",
        title: "Excavator bucket stopped short of a gas service",
        date: addDays(-4),
        time: "14:05",
        location: "Services trench, north end",
        reporter: "Carlos Silva",
        people: "No one injured. Operator and one spotter.",
        description: "The bucket exposed the warning tape about 300 mm above a gas service that was marked 1 m further east.",
        severity: "High",
        notifiable: false,
        status: "Investigating",
        cause: "",
        immediate: "Excavation stopped, area barricaded and the gas network called.",
        potential: "Extreme",
        investigator: me,
        stepAt: { Reported: addDays(-4), Investigating: addDays(-4) },
      },
    ],
    actions: [
      ...w.actions,
      { id: "a-wg1", projectId: ID, title: "Re-locate and pothole all services along the north trench", source: "Incident", sourceLabel: "Excavator bucket stopped short of a gas service", owner: "Ryan Dunn", due: addDays(-1), status: "Open", control: "Engineering" },
      { id: "a-wg2", projectId: ID, title: "Clear walkway at townhouse 3 and set an offcut bin", source: "Inspection", sourceLabel: "Daily site walk", owner: "Jae Kim", due: today, status: "Open", control: "Administrative" },
    ],
    permits: [
      ...w.permits,
      { id: "pm-wg1", projectId: ID, kind: "Excavation", title: "Sewer trench, north end", location: "Services trench", requestedBy: "Ryan Dunn", issuedTo: "Carlos Silva", from: today, until: addDays(1), status: "Requested", approver: "", checks: checks("Excavation", (i) => i > 0) },
    ],
    plant: [
      ...w.plant,
      { id: "pl-wg1", projectId: ID, name: "5 t excavator EX-2", kind: "Excavator", serial: "KUB-51877", owner: "Hired, Nepean Plant Hire", lastService: addDays(-35), nextService: addDays(55), tagDue: null, lastPrestart: today, status: "In service", defect: "" },
      { id: "pl-wg2", projectId: ID, name: "Brick saw BS-1", kind: "Saw", serial: "BS-2207", owner: "Owned", lastService: addDays(-120), nextService: addDays(-4), tagDue: addDays(-4), lastPrestart: addDays(-3), status: "Out of service", defect: "Water feed blocked. Not to be used dry." },
    ],
    chemicals: [
      ...w.chemicals,
      { id: "ch-wg1", projectId: ID, name: "PVC priming fluid", supplier: "Iplex", hazard: "Flammable liquid, category 2", quantity: "6 x 500 mL", location: "Site office cabinet", hasSds: false, sdsDate: null, controls: "Use outdoors, no ignition sources, lid on between uses.", dg: { dg: true, dgClass: "3", unNumber: "1133", packingGroup: "II", shippingName: "ADHESIVES", signal: "Danger", hStatements: "H225, H319", silica: noSilica() }, status: "In use" },
    ],
    diaries: [
      ...w.diaries,
      { id: "dy-wg1", projectId: ID, date: addDays(-1), weather: "Clear", temp: 29, summary: "Wall frames up on townhouses 1 to 3. Trench work on hold at the north end.", workDone: "Frames stood and braced. Stormwater laid along the south boundary.", delays: "North trench stopped while the gas service is located again.", safety: "Heat: water and shade checked at 10am and 2pm.", workers: CREW, author: "Ryan Dunn", files: [] },
    ],
    defects: [
      ...w.defects,
      { id: "df-wg1", projectId: ID, title: "Temporary switchboard door will not close", description: "Latch broken, board exposed to weather.", location: "Laydown area", priority: "High", assignee: "Voltline Electrical", due: today, raised: addDays(-2), raisedBy: me, status: "Open", files: [] },
    ],
    rfis: [
      ...w.rfis,
      { id: "rf-wg1", projectId: ID, number: "RFI-003", subject: "Gas service position on the north boundary", question: "The service was found about 1 m from where the drawing shows it. Please confirm the alignment before trenching resumes.", raisedBy: me, to: "Civil engineer", due: addDays(1), status: "Open", answer: "" },
    ],
    tasks: [
      ...w.tasks,
      { id: "pt-wg1", projectId: ID, name: "Sewer and stormwater", trade: "Civil", start: addDays(-8), end: addDays(2), progress: 60, needsSwms: true },
      { id: "pt-wg2", projectId: ID, name: "Roof trusses, townhouses 1 to 4", trade: "Carpentry", start: addDays(6), end: addDays(12), progress: 0, needsSwms: true },
    ],
    notices: [
      ...w.notices,
      { id: "nt-wg1", projectId: ID, title: "North trench is closed", body: "No digging or entry at the north end until the gas service has been located again.", priority: "Safety alert", author: me, date: addDays(-4), pinned: true, readBy: ["w-dunn"] },
    ],
    drawings: [...w.drawings, { id: "dw-wg1", projectId: ID, number: "C-101", title: "Sewer and stormwater layout", discipline: "Civil", revisions: [{ rev: "B", date: addDays(-20), note: "North boundary alignment revised" }, { rev: "A", date: addDays(-50), note: "Issued for construction" }] }],
    schedules: [...w.schedules, { id: "sc-wg1", projectId: ID, kind: "Daily site walk", everyDays: 1 }],
    visitors: [...w.visitors, { id: "v-wg1", projectId: ID, name: "Lena Marsh", company: "Nepean Living", purpose: "Client walk", host: me, inAt: `${addDays(-3)} 11:00`, outAt: `${addDays(-3)} 11:50`, inducted: true }],
  };
}

/** The sample business with the reviewer as its admin, plus the fourth job. */
export function demoWorkspace<W extends Workspace>(seed: W, user: DemoUser, stand: string): W {
  // every record that named the sample admin names the reviewer instead
  const own = JSON.parse(JSON.stringify(seed).replaceAll(stand, user.name)) as W;
  return withFourthProject(
    {
      ...own,
      members: own.members.map((m) => (m.name === user.name ? { ...m, email: user.email } : m)),
      // remembering who this is keeps their name on screen, and keeps the workspace when they sign in again
      settings: { ...own.settings, account: "builder", user },
    },
    user.name,
  );
}
