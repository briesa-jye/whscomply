import { states } from "./content";
import {
  daysUntil,
  type Action,
  type ControlLevel,
  type Incident,
  type IncidentStatus,
  type IncidentType,
  type InjuryOutcome,
  type RiskLevel,
} from "./data";

/**
 * The incident process: what each kind of incident is, what has to be recorded for it, and what
 * must be done before it can move on. The pages read all of this from here so the report form,
 * the incident page and the register always agree.
 *
 * General information for the model WHS laws. It is not legal advice, and Victoria's list of
 * notifiable incidents is worded differently, so the page tells the user to check their regulator.
 */

/* ---------- kinds of incident ---------- */

/** What the "what was affected" question asks, by the kind of thing affected. */
export type AffectedKind = "damage" | "external" | "release" | "plant";

export const AFFECTED: Record<
  AffectedKind,
  { ask: string; step: string; problem: string }
> = {
  damage: {
    ask: "What was damaged, and how badly?",
    step: "What was damaged",
    problem: "Say what was damaged.",
  },
  external: {
    ask: "Whose property or service was damaged, what was it, and how badly?",
    step: "Whose property or service was damaged",
    problem: "Say whose property or service was damaged and what happened.",
  },
  release: {
    ask: "What was released, how much, and where did it go?",
    step: "What was released and where it went",
    problem: "Say what was released and where it went.",
  },
  plant: {
    ask: "What happened to the plant or equipment?",
    step: "What happened to the plant or equipment",
    problem: "Say what happened to the plant or equipment.",
  },
};

export type IncidentKind = {
  type: IncidentType;
  /** one line, in the words a crew would use */
  blurb: string;
  /** a person was hurt or made ill, so who and how are recorded */
  people: boolean;
  /** the injury classification is asked for: first aid, medical treatment or lost time */
  outcome: boolean;
  /** what was damaged, released or involved is asked for */
  affected: AffectedKind | null;
  /** the worker's own line in the portal, where words are kept short */
  short: string;
};

export const INCIDENT_KINDS: IncidentKind[] = [
  {
    type: "Injury",
    blurb:
      "Someone was hurt. You then classify it, from first aid up to an inpatient admission or a fatality.",
    people: true,
    outcome: true,
    affected: null,
    short: "Someone hurt",
  },
  {
    type: "Illness",
    blurb:
      "Someone became unwell because of their work or an exposure, such as dermatitis, dust, noise or heat.",
    people: true,
    outcome: false,
    affected: null,
    short: "Unwell from work",
  },
  {
    type: "Property damage",
    blurb:
      "Materials, temporary works or a structure on the project were damaged.",
    people: false,
    outcome: false,
    affected: "damage",
    short: "Something damaged",
  },
  {
    type: "External damage",
    blurb:
      "Something that is not part of the project was damaged, such as a neighbour's fence, a public road or a buried service.",
    people: false,
    outcome: false,
    affected: "external",
    short: "Someone else's property",
  },
  {
    type: "Environmental incident",
    blurb:
      "A spill, leak, dust, runoff or other release that could reach soil, water or neighbours.",
    people: false,
    outcome: false,
    affected: "release",
    short: "Spill or release",
  },
  {
    type: "Plant or equipment incident",
    blurb:
      "Plant or equipment failed, malfunctioned, tipped, rolled or hit something. You pick it from the plant register. If someone was hurt, report the injury as well.",
    people: false,
    outcome: false,
    affected: "plant",
    short: "Plant or equipment",
  },
  {
    type: "Dangerous incident",
    blurb:
      "An event that could have killed or seriously hurt someone, such as a collapse, explosion, electric shock or a fall of plant or materials from height.",
    people: false,
    outcome: false,
    affected: null,
    short: "Could have killed someone",
  },
  {
    type: "Near miss",
    blurb:
      "Something happened that could have hurt someone or damaged something, but did not.",
    people: false,
    outcome: false,
    affected: null,
    short: "Almost happened",
  },
  {
    type: "Hazard",
    blurb: "An unsafe condition or practice noticed before anything happened.",
    people: false,
    outcome: false,
    affected: null,
    short: "Unsafe condition",
  },
];

export const INCIDENT_TYPES: IncidentType[] = INCIDENT_KINDS.map((k) => k.type);

export const kindOf = (t: IncidentType): IncidentKind =>
  INCIDENT_KINDS.find((k) => k.type === t) ?? INCIDENT_KINDS[0];

/** A near miss or a hazard: a warning rather than harm. These are the reports a site wants more of. */
export const isLeading = (i: Pick<Incident, "type">) =>
  i.type === "Near miss" || i.type === "Hazard";

/** The kinds on the incident report. Near misses and hazards have a report of their own. */
export const REPORT_KINDS: IncidentKind[] = INCIDENT_KINDS.filter(
  (k) => !isLeading(k),
);

/** The kinds on the hazard and near miss report. */
export const OBSERVATION_KINDS: IncidentKind[] = INCIDENT_KINDS.filter((k) =>
  isLeading(k),
);

export const isObservationType = (t: string) =>
  t === "Near miss" || t === "Hazard";

/* ---------- injury outcomes ---------- */

export const OUTCOMES: {
  value: InjuryOutcome;
  label: string;
  note: string;
  /** the notifiable test this classification meets, so the incident is flagged as notifiable */
  test?: "death" | "inpatient";
}[] = [
  {
    value: "First aid",
    label: "First aid injury",
    note: "First aid was given by personnel on site.",
  },
  {
    value: "Medical treatment",
    label: "Medical treatment injury",
    note: "The injured worker was treated at a medical centre and returned to work that day or the next day.",
  },
  {
    value: "Lost time",
    label: "Lost time injury",
    note: "The injured worker was off work. It may lead to a workers compensation claim.",
  },
  {
    value: "Inpatient",
    label: "Admitted as an inpatient",
    note: "The injured worker was admitted to hospital for immediate treatment as an in-patient.",
    test: "inpatient",
  },
  {
    value: "Fatality",
    label: "Fatality",
    note: "The injured worker died.",
    test: "death",
  },
];

/** The notifiable test a classification meets: a death, or immediate in-patient treatment in a hospital. */
export const outcomeTest = (o?: InjuryOutcome | "") =>
  OUTCOMES.find((x) => x.value === o)?.test;

/** Choosing this classification makes the incident notifiable straight away. */
export const outcomeIsNotifiable = (o?: InjuryOutcome | "") => !!outcomeTest(o);

/** The words used for an injury classification, such as "Lost time injury". */
export const outcomeLabel = (o?: InjuryOutcome) =>
  OUTCOMES.find((x) => x.value === o)?.label ?? "Not classified";

/** Outcomes that count as lost time for the injury frequency rate. A death or a hospital admission counts too. */
export const isLostOutcome = (o?: InjuryOutcome) =>
  o === "Lost time" || o === "Inpatient" || o === "Fatality";

/** A first aid injury: treated on site, so no investigation depth, insurer or recordable count. */
export const isFirstAidOnly = (i: Pick<Incident, "type" | "outcome">) =>
  i.type === "Injury" && i.outcome === "First aid";

/** Counts in the recordable injury rate: a hurt worker who needed more than first aid, an illness, or lost time. */
export const isRecordable = (
  i: Pick<Incident, "type" | "outcome" | "lostTime">,
) =>
  !!i.lostTime ||
  i.type === "Illness" ||
  (i.type === "Injury" && i.outcome !== "First aid");

export const BODY_PARTS = [
  "Head",
  "Eye",
  "Face or neck",
  "Shoulder",
  "Arm or elbow",
  "Wrist or hand",
  "Finger",
  "Back",
  "Chest or abdomen",
  "Hip or groin",
  "Leg or knee",
  "Ankle or foot",
  "Multiple areas",
  "Whole body",
];

export const INJURY_NATURES = [
  "Cut or laceration",
  "Bruise or crush",
  "Sprain or strain",
  "Fracture",
  "Burn or scald",
  "Foreign body",
  "Electric shock",
  "Puncture",
  "Amputation",
  "Other",
];

export const ILLNESS_NATURES = [
  "Skin condition",
  "Breathing or lung",
  "Hearing loss",
  "Heat illness",
  "Infection",
  "Stress or fatigue",
  "Other",
];

export const natureList = (t: IncidentType) =>
  t === "Illness" ? ILLNESS_NATURES : INJURY_NATURES;

/* ---------- notifiable incidents ---------- */

export type NotifiableGroup =
  "A death" | "Serious injury or illness" | "Dangerous incident";

export type NotifiableTest = {
  id: string;
  group: NotifiableGroup;
  text: string;
};

/**
 * The events the model WHS Act asks to be notified straight away. The wording is shortened, so the
 * page also tells the user to check their own regulator.
 */
export const NOTIFIABLE_TESTS: NotifiableTest[] = [
  { id: "death", group: "A death", text: "A person has died." },
  {
    id: "inpatient",
    group: "Serious injury or illness",
    text: "Immediate treatment as an in-patient in a hospital.",
  },
  {
    id: "amputation",
    group: "Serious injury or illness",
    text: "Immediate treatment for an amputation.",
  },
  {
    id: "head",
    group: "Serious injury or illness",
    text: "Immediate treatment for a serious head injury.",
  },
  {
    id: "eye",
    group: "Serious injury or illness",
    text: "Immediate treatment for a serious eye injury.",
  },
  {
    id: "burn",
    group: "Serious injury or illness",
    text: "Immediate treatment for a serious burn.",
  },
  {
    id: "degloving",
    group: "Serious injury or illness",
    text: "Immediate treatment for the separation of skin from underlying tissue, such as degloving or scalping.",
  },
  {
    id: "spinal",
    group: "Serious injury or illness",
    text: "Immediate treatment for a spinal injury.",
  },
  {
    id: "function",
    group: "Serious injury or illness",
    text: "Immediate treatment for the loss of a bodily function.",
  },
  {
    id: "laceration",
    group: "Serious injury or illness",
    text: "Immediate treatment for serious lacerations.",
  },
  {
    id: "substance",
    group: "Serious injury or illness",
    text: "Medical treatment within 48 hours of exposure to a substance.",
  },
  {
    id: "d-spill",
    group: "Dangerous incident",
    text: "Uncontrolled escape, spillage or leakage of a substance.",
  },
  {
    id: "d-explosion",
    group: "Dangerous incident",
    text: "Uncontrolled implosion, explosion or fire.",
  },
  {
    id: "d-gas",
    group: "Dangerous incident",
    text: "Uncontrolled escape of gas or steam.",
  },
  {
    id: "d-pressure",
    group: "Dangerous incident",
    text: "Uncontrolled escape of a pressurised substance.",
  },
  { id: "d-shock", group: "Dangerous incident", text: "Electric shock." },
  {
    id: "d-fall",
    group: "Dangerous incident",
    text: "The fall or release from a height of any plant, substance or thing.",
  },
  {
    id: "d-plant",
    group: "Dangerous incident",
    text: "Collapse, overturning, failure or malfunction of, or damage to, plant that must be authorised for use, such as a crane or pressure equipment.",
  },
  {
    id: "d-structure",
    group: "Dangerous incident",
    text: "Collapse or partial collapse of a structure.",
  },
  {
    id: "d-excavation",
    group: "Dangerous incident",
    text: "Collapse or failure of an excavation or the shoring that supports it.",
  },
  {
    id: "d-inrush",
    group: "Dangerous incident",
    text: "Inrush of water, mud or gas in workings, an underground excavation or a tunnel.",
  },
  {
    id: "d-vent",
    group: "Dangerous incident",
    text: "Interruption of the main ventilation system in an underground excavation or tunnel.",
  },
];

export const NOTIFIABLE_GROUPS: NotifiableGroup[] = [
  "A death",
  "Serious injury or illness",
  "Dangerous incident",
];

export const NOTICE_METHODS = ["Phone", "Online form", "Email"];

/** The regulator's name for a state code, such as "SafeWork NSW". */
export const regulatorFor = (stateCode: string) =>
  states.find((s) => s.code === stateCode)?.regulator ?? "your state regulator";

/* ---------- causes and controls ---------- */

export const CAUSE_FACTORS = [
  "Task or method",
  "Plant or equipment",
  "Materials or substances",
  "Site conditions",
  "Planning or design",
  "Supervision",
  "Training or competence",
  "Communication",
  "Housekeeping",
  "Fatigue or time pressure",
];

export const CONTROL_LEVELS: { value: ControlLevel; note: string }[] = [
  { value: "Eliminate", note: "Remove the hazard altogether." },
  { value: "Substitute", note: "Swap it for something safer." },
  { value: "Isolate", note: "Keep people away from it." },
  { value: "Engineering", note: "Guards, barriers, interlocks, ventilation." },
  {
    value: "Administrative",
    note: "Procedures, signs, training, supervision.",
  },
  { value: "PPE", note: "Protective equipment. The last line of defence." },
];

/** True when none of the actions removes or physically controls the hazard. */
export const onlyWeakControls = (actions: Pick<Action, "control">[]) => {
  const tagged = actions.filter((a) => a.control);
  return (
    tagged.length > 0 &&
    tagged.every((a) => a.control === "Administrative" || a.control === "PPE")
  );
};

/* ---------- how deep the investigation goes ---------- */

export type Depth = "Brief" | "Standard" | "Full";

/**
 * The effort scales with what happened and what could have happened. A serious outcome, a
 * notifiable incident or a high potential gets the full treatment, however small the injury was.
 */
export const depthOf = (x: Incident): Depth => {
  if (
    x.notifiable === true ||
    x.type === "Dangerous incident" ||
    x.lostTime ||
    isLostOutcome(x.outcome) ||
    x.potential === "High" ||
    x.potential === "Extreme"
  )
    return "Full";
  if (x.type === "Near miss" || x.type === "Hazard" || isFirstAidOnly(x))
    return "Brief";
  return "Standard";
};

export const DEPTH_NOTE: Record<Depth, string> = {
  Brief: "A short investigation: the cause, and a close-out note.",
  Standard:
    "The cause, what witnesses saw, a corrective action and a risk review.",
  Full: "A named investigator, witness statements, the cause, corrective actions and a risk review.",
};

/** An insurer notification is expected for an injury or illness that went beyond first aid. */
export const needsInsurer = (x: Pick<Incident, "type" | "outcome">) =>
  x.type === "Illness" || (x.type === "Injury" && x.outcome !== "First aid");

/* ---------- the steps ---------- */

export const STAGE_NOTE: Record<IncidentStatus, string> = {
  Reported: "Make safe and sort out",
  Investigating: "Find the cause",
  "Corrective actions": "Fix it",
  Closed: "Review and close",
};

export type Step = {
  id: string;
  label: string;
  done: boolean;
  /** why it matters, shown under an item that is not done yet */
  hint?: string;
  /** the card on the incident page where it is filled in */
  anchor: "report" | "notify" | "investigate" | "actions" | "review";
};

const has = (s?: string) => !!s && s.trim().length > 0;

/**
 * What has to be true before the incident can leave each stage. `related` are its corrective actions.
 * The last stage has nothing: a closed incident is read-only.
 */
export function incidentSteps(
  x: Incident,
  related: Pick<Action, "status">[],
): Record<IncidentStatus, Step[]> {
  const k = kindOf(x.type);
  const depth = depthOf(x);
  const open = related.filter((a) => a.status === "Open").length;

  const reported: Step[] = [
    {
      id: "files",
      label: "Photos or files attached",
      done: (x.files?.length ?? 0) > 0,
      hint: "Photograph the scene before it is cleaned up.",
      anchor: "report",
    },
    {
      id: "immediate",
      label: "What was done straight away",
      done: has(x.immediate),
      hint: "First aid given, area made safe or barricaded.",
      anchor: "report",
    },
  ];
  if (k.people)
    reported.push({
      id: "injured",
      label: "Who was hurt, and where on the body",
      done: has(x.injured?.name) && has(x.injured?.bodyPart),
      anchor: "report",
    });
  if (k.outcome)
    reported.push({
      id: "outcome",
      label: "Injury classification chosen",
      done: !!x.outcome,
      anchor: "report",
    });
  if (k.affected === "plant")
    reported.push({
      id: "plant",
      label: "Plant or equipment identified",
      done: !!x.plantId || has(x.plantName),
      hint: "Pick it from the plant register, so its record shows the incident.",
      anchor: "report",
    });
  if (k.affected)
    reported.push({
      id: "affected",
      label: AFFECTED[k.affected].step,
      done: has(x.affected),
      anchor: "report",
    });
  reported.push({
    id: "assessed",
    label: "Decide whether it is notifiable to the regulator",
    done: x.notifiable !== null,
    hint: "Work through the tests. WHSCOMPLY cannot decide this for you.",
    anchor: "notify",
  });
  if (x.notifiable === true) {
    reported.push(
      {
        id: "notice",
        label: "Regulator notified, with the reference number",
        done: has(x.notice?.reference) && has(x.notice?.date),
        hint: "Notify straight away, by the quickest means.",
        anchor: "notify",
      },
      {
        id: "preserved",
        label: "Site left undisturbed",
        done: x.preserved === true,
        hint: "Do not disturb it, except to help someone or make it safe, until the regulator says it can be.",
        anchor: "notify",
      },
    );
  }
  if (needsInsurer(x))
    reported.push({
      id: "insurer",
      label: "Workers compensation insurer told",
      done: has(x.insurer?.date),
      hint: "The injured person's employer notifies its insurer.",
      anchor: "notify",
    });

  const investigating: Step[] = [
    {
      id: "potential",
      label: "Worst credible outcome assessed",
      done: !!x.potential,
      anchor: "investigate",
    },
  ];
  if (depth === "Full")
    investigating.push({
      id: "investigator",
      label: "Investigator named",
      done: has(x.investigator),
      anchor: "investigate",
    });
  if (depth !== "Brief")
    investigating.push({
      id: "witnesses",
      label: "Witness statements taken, or noted that no one saw it",
      done: (x.witnesses?.length ?? 0) > 0 || x.noWitnesses === true,
      anchor: "investigate",
    });
  investigating.push(
    {
      id: "cause",
      label: "Cause recorded",
      done: has(x.cause),
      hint: "What allowed it to happen? Look past the person to the task, plant, planning and supervision.",
      anchor: "investigate",
    },
    {
      id: "causes",
      label: "Cause factors chosen",
      done: (x.causes?.length ?? 0) > 0,
      anchor: "investigate",
    },
  );

  const actions: Step[] = [];
  if (depth !== "Brief")
    actions.push({
      id: "raised",
      label: "At least one corrective action raised",
      done: related.length > 0,
      anchor: "actions",
    });
  actions.push({
    id: "done",
    label: "Every corrective action done",
    done: open === 0,
    hint: open ? `${open} still open.` : undefined,
    anchor: "actions",
  });
  actions.push(
    {
      id: "note",
      label: "Close-out note written",
      done: has(x.review?.note),
      hint: "What was found and what changed.",
      anchor: "review",
    },
    {
      id: "shared",
      label: "Workers told what happened and what changed",
      done: x.review?.shared === true,
      hint: "Raise it at a toolbox talk or the next pre-start.",
      anchor: "review",
    },
  );
  if (depth !== "Brief")
    actions.push({
      id: "riskReviewed",
      label: "Risk register and SWMS checked against it",
      done: x.review?.riskReviewed === true,
      anchor: "review",
    });

  return {
    Reported: reported,
    Investigating: investigating,
    "Corrective actions": actions,
    Closed: [],
  };
}

/** The first thing still to do for an open incident, in a few words, for the register. */
export function nextToDo(
  x: Incident,
  related: Pick<Action, "status">[],
): string {
  if (x.status === "Closed") return "";
  const todo = incidentSteps(x, related)[x.status].find((s) => !s.done);
  return todo ? todo.label : "Ready to move on";
}

/* ---------- measures for the register and the project dashboard ---------- */

export const isLostTime = (i: Incident) =>
  !!i.lostTime || isLostOutcome(i.outcome);

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** The last `n` calendar months ending this month, oldest first. */
export function monthWindow(n: number, now = new Date()) {
  const out: { key: string; label: string }[] = [];
  for (let k = n - 1; k >= 0; k--) {
    const d = new Date(now.getFullYear(), now.getMonth() - k, 1);
    out.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: MONTH_LABELS[d.getMonth()],
    });
  }
  return out;
}

/** Reports per month: warnings (near misses and hazards) apart from harm and damage. */
export function incidentColumns(list: Incident[], n = 6) {
  return monthWindow(n).map((m) => {
    const inMonth = list.filter((i) => i.date.slice(0, 7) === m.key);
    return {
      label: m.label,
      values: {
        warning: inMonth.filter(isLeading).length,
        harm: inMonth.filter((i) => !isLeading(i)).length,
      },
    };
  });
}

/** Near misses and hazards reported per month, for the hazard register. */
export function observationColumns(list: Incident[], n = 6) {
  return monthWindow(n).map((m) => {
    const inMonth = list.filter((i) => i.date.slice(0, 7) === m.key);
    return {
      label: m.label,
      values: {
        near: inMonth.filter((i) => i.type === "Near miss").length,
        hazard: inMonth.filter((i) => i.type === "Hazard").length,
      },
    };
  });
}

export const OBSERVATION_SERIES = [
  { key: "near", name: "Near misses", color: "var(--ink)" },
  { key: "hazard", name: "Hazards", color: "var(--accent)" },
];

export const WARNING_SERIES = [
  { key: "warning", name: "Near misses and hazards", color: "var(--ink)" },
  { key: "harm", name: "Harm and damage", color: "var(--accent)" },
];

/** Whole days between two yyyy-mm-dd dates. */
export const daysBetween = (from: string, to: string) => {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round(
    (new Date(ty, tm - 1, td).getTime() - new Date(fy, fm - 1, fd).getTime()) /
      86400000,
  );
};

/** Days from the incident to it being closed, when both dates are known. */
export const daysToClose = (i: Incident): number | null => {
  const closed = i.stepAt?.Closed;
  return i.status === "Closed" && closed
    ? Math.max(0, daysBetween(i.date, closed))
    : null;
};

/** Days an open incident has been open. */
export const daysOpen = (i: Incident) => Math.max(0, -daysUntil(i.date));

export function typeCounts(list: Incident[]) {
  return INCIDENT_TYPES.map((t) => ({
    type: t,
    n: list.filter((i) => i.type === t).length,
  }));
}

export function stageCounts(list: Incident[]) {
  const c: Record<IncidentStatus, number> = {
    Reported: 0,
    Investigating: 0,
    "Corrective actions": 0,
    Closed: 0,
  };
  for (const i of list) c[i.status]++;
  return c;
}

export function causeCounts(list: Incident[]) {
  const c = new Map<string, number>();
  for (const i of list)
    for (const f of i.causes ?? []) c.set(f, (c.get(f) ?? 0) + 1);
  return [...c.entries()]
    .map(([label, n]) => ({ label, n }))
    .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
}

export const potentialCounts = (list: Incident[]) =>
  (["Extreme", "High", "Medium", "Low"] as RiskLevel[]).map((l) => ({
    level: l,
    n: list.filter((i) => i.potential === l).length,
  }));

export function incidentMeasures(list: Incident[]) {
  const open = list.filter((i) => i.status !== "Closed");
  const lti = list
    .filter(isLostTime)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const harm = list
    .filter((i) => !isLeading(i))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const closes = list.map(daysToClose).filter((d): d is number => d !== null);
  const injuries = list.filter(
    (i) => i.type === "Injury" || i.type === "Illness",
  ).length;
  const warnings = list.filter(isLeading).length;
  return {
    total: list.length,
    open: open.length,
    awaiting: open.filter((i) => i.notifiable === null).length,
    notifiable: list.filter((i) => i.notifiable === true).length,
    sinceLti: lti ? Math.max(0, -daysUntil(lti.date)) : null,
    sinceHarm: harm ? Math.max(0, -daysUntil(harm.date)) : null,
    avgClose: closes.length
      ? Math.round(closes.reduce((a, b) => a + b, 0) / closes.length)
      : null,
    oldest: open.length ? Math.max(...open.map(daysOpen)) : null,
    warnings,
    injuries,
  };
}
