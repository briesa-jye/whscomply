"use client";

import { mergeTickets, onboardingBlockers } from "@/lib/worker-onboarding";
import { isCardKind, isHrwKind } from "@/lib/hrw-worker";
import type { RoleOptions } from "@/lib/hrw-data";
import type { VerificationMethod } from "@/lib/hrw";
import { withRequirementDoc } from "@/lib/requirements";
import { ownerKind, requirementsFor, subRequirementBlockers, workerRequirementsFor, type Requirement } from "@/lib/requirements";
import { closeProblem } from "@/lib/registers";
import { makeSignature } from "@/lib/swms";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  INCIDENT_FLOW,
  INDUCTION_TOPICS,
  PREQUAL_ITEMS,
  INSPECTION_TEMPLATES,
  PERMIT_CHECKS,
  initialsOf,
  me,
  setMe,
  SAMPLE_ADMIN,
  seedActions,
  seedDefects,
  seedDiaries,
  seedDrawings,
  seedForms,
  seedSubmittals,
  type FormRun,
  type FormTemplate,
  type Submittal,
  type TimesheetApproval,
  seedInductions,
  seedNotices,
  seedRfis,
  seedSchedules,
  seedTasks,
  seedChemicals,
  seedDocs,
  seedDrills,
  seedPermits,
  seedPlant,
  seedVisitors,
  seedGateLog,
  seedMeetingTemplates,
  seedSiteOnboardings,
  newSiteOnboarding,
  siteOnboardingBlockers,
  siteOnboardingProblems,
  siteOnboardingOk,
  signOnBlockers,
  plantApproval,
  onRegister,
  seedSiteRequests,
  seedAudit,
  seedIncidents,
  seedInspections,
  seedMembers,
  seedProjects,
  seedRisks,
  seedSettings,
  seedInvites,
  seedSubcontractors,
  seedSwms,
  seedTalks,
  seedWorkers,
  type Action,
  type Defect,
  type DiaryEntry,
  type Drawing,
  type InductionRecord,
  type InspectionSchedule,
  type Notice,
  type ProgTask,
  type Rfi,
  type Chemical,
  type Doc,
  type Drill,
  type MeetingKind,
  addDays,
  type Permit,
  type PermitCloseOut,
  type Plant,
  type Visitor,
  type GateEvent,
  type MeetingTemplate,
  type SiteOnboarding,
  type PlantCheck,
  type PlantDoc,
  type SiteRequest,
  type WorkerInvite,
  type AlertSettings,
  type AuditArea,
  type AuditEvent,
  type Incident,
  type IncidentStatus,
  type Inspection,
  type Member,
  type Project,
  type Risk,
  type Settings,
  type Invite,
  type SubDoc,
  type SitePhoto,
  type SiteNote,
  SELF_ID,
  type Subcontractor,
  type Swms,
  type SwmsReview,
  type SwmsStep,
  type Talk,
  type Ticket,
  type Worker,
} from "@/lib/data";
import { canBuildInductions, canCreateProjects, canDo, canInductSelf, canManageForms, INDUCTION_ADMIN_ONLY, NOT_ALLOWED, type Ability } from "@/lib/roles";
import {
  operatorCheck,
  plantCommissioned,
  contractorPl,
  newPlantChecks,
  OPERATOR_LABEL,
  plantBlockers,
  plantMoveApprovalBlockers,
  plantMoveBlockers,
  plantTypeByKey,
} from "@/lib/plant-types";
import { clearFiles, type Attachment } from "@/lib/files";
import { inviteOpen } from "@/lib/invites";
import {
  isLostOutcome,
  kindOf,
  outcomeIsNotifiable,
  outcomeTest,
} from "@/lib/incidents";
import { todayISO } from "@/lib/format";
import {
  MIN_CHARGE,
  makeInvoice,
  nextInvoiceId,
  prorationLines,
  SEED_INVOICES,
  type Proration,
} from "@/lib/billing";
import { PLANS } from "@/lib/billing";
import { subCapReason, workerCapReason } from "@/lib/usage";
import type { BuilderPlan } from "@/lib/plans";
import { ISO_PRICE, money } from "@/lib/iso/standards";
import type { IsoDocState, IsoProfile, IsoState, IsoStd } from "@/lib/iso/types";
import { buildEnvDemo } from "@/lib/env/demo";
import { envActions, type OpCtx } from "@/lib/env/ops";
import { emptyEnv, type EnvState } from "@/lib/env/types";
import type { DemoUser } from "@/lib/demo-accounts";
import { demoWorkspace } from "@/lib/demo-workspace";
import { fromInspectionList, inspectionAnswerPatch, inspectionForm, inspectionItemsFromAnswers, isMeetingPurpose, newlyFailed, snapshotOf, toMeetingTemplate, type Answers, type FormDefinition } from "@/lib/form-engine";
import { formDefsFromLegacy, inspectionTemplateNamed, legacyChecklistsFromDefs, legacyFromFormDefs, legacyMeetingsFromDefs, mergeInspectionDefs, mergeMeetingDefs, templateForMeeting, templateGroup, withDefault } from "@/lib/form-library";

import { normalizeStage, type Lead, type Quote, type RateItem } from "@/lib/quotes";
import { seedLeads, seedQuotes, seedRates, seedTenders, seedThreads } from "@/lib/quotes-seed";
import { upgradeThread, type Thread } from "@/lib/messages";
import type { Tender } from "@/lib/tenders";
import type { Claim, JobBudget, Variation } from "@/lib/job-money";
import { seedClaims, seedJobBudgets, seedVariations } from "@/lib/job-money-seed";
import { liveChecks, settleChecks, withChecks, type Check } from "@/lib/checks";
import { inviteIsOpen, inviteProblems, inviteTargetMasked, normaliseMobile } from "@/lib/worker-invites";
import { normaliseEmail } from "@/lib/invite-email";
import { detailProblems, ensureInductions, inductedTo, settleInducted, workerInductionState, latestVersion, publishVersion, withRedoneSite, type InductionContent, type SiteInduction } from "@/lib/induction";

const KEY = "whscomply-demo-v15";
/** The key before checks were kept apart from tickets. Read once when the new key has nothing, never changed or removed. */
const OLD_KEY = "whscomply-demo-v14";

export const ALL = "all";

type Saved = {
  /**
   * What this builder decided about workers' licences and cards. Saved apart from the tickets, so a ticket holds only what the
   * person holds. In memory the decisions are read back onto the tickets (see `settle`), so the rest of the app reads them as before.
   */
  checks?: Check[];
  /** one induction per site, built by the builder. Every site has one (see `ensureInductions`); the old topic list is kept as it was. */
  siteInductions?: SiteInduction[];
  /** invitations sent to workers' mobiles, kept against the employer. Absent in a workspace saved before they existed. */
  workerInvites?: WorkerInvite[];
  /** the project picked in the top bar, or "all" */
  projectId: string;
  projects: Project[];
  workers: Worker[];
  subs: Subcontractor[];
  swms: Swms[];
  risks: Risk[];
  talks: Talk[];
  inspections: Inspection[];
  incidents: Incident[];
  actions: Action[];
  audit: AuditEvent[];
  members: Member[];
  settings: Settings;
  permits: Permit[];
  plant: Plant[];
  chemicals: Chemical[];
  drills: Drill[];
  visitors: Visitor[];
  docs: Doc[];
  /** checklists built by the user or the AI, offered alongside the standard inspection checklists */
  customTemplates: { id: string; name: string; items: string[] }[];
  adminSeeded?: boolean;
  diaries: DiaryEntry[];
  inductions: InductionRecord[];
  defects: Defect[];
  rfis: Rfi[];
  tasks: ProgTask[];
  notices: Notice[];
  drawings: Drawing[];
  /** forms people build themselves, and the forms filled in from them */
  /** the older Forms list, kept in step with formDefs so this change can be rolled back */
  forms: FormTemplate[];
  /** every form the builder has made: forms now, inspections and meeting templates later */
  formDefs: FormDefinition[];
  formRuns: FormRun[];
  submittals: Submittal[];
  /** sales: jobs being chased, the quotes written for them and the rates used to price them */
  leads: Lead[];
  quotes: Quote[];
  rates: RateItem[];
  /** subcontractors asked to price part of a job */
  tenders: Tender[];
  /** conversations between the builder and each subcontractor */
  threads: Thread[];
  timesheets: TimesheetApproval[];
  /** each job's contract and budget, the variations to it and the progress claims made against it */
  jobBudgets: JobBudget[];
  variations: Variation[];
  claims: Claim[];
  schedules: InspectionSchedule[];
  invites: Invite[];
  /** who signed on and off each project gate, with the time */
  gateLog: GateEvent[];
  /** subcontractors asking for a worker to be allowed onto a project */
  siteRequests: SiteRequest[];
  /** what each kind of meeting records, edited by the client */
  meetingTemplates: MeetingTemplate[];
  /** each subcontractor's SWMS and SDS onboarding for each project it works on */
  siteOnboardings: SiteOnboarding[];
  iso: IsoState;
  /** Environment and Waste module data. Missing until the module is first used. */
  env?: EnvState;
  /** photos taken from the camera button. Missing until the first one is taken. */
  sitePhotos?: SitePhoto[];
  /** notes and updates written on site. Missing until the first one. */
  siteNotes?: SiteNote[];
};

/** The empty state used until the module has been used, kept as one object so it is stable between renders. */
const EMPTY_ENV: EnvState = emptyEnv();
const NO_PHOTOS: SitePhoto[] = [];
const NO_NOTES: SiteNote[] = [];

const SEED: Saved = {
  projectId: ALL,
  projects: seedProjects,
  workers: seedWorkers,
  subs: seedSubcontractors,
  swms: seedSwms,
  risks: seedRisks,
  talks: seedTalks,
  inspections: seedInspections,
  incidents: seedIncidents,
  actions: seedActions,
  audit: seedAudit,
  members: seedMembers,
  adminSeeded: true,
  settings: seedSettings,
  permits: seedPermits,
  plant: seedPlant,
  chemicals: seedChemicals,
  drills: seedDrills,
  visitors: seedVisitors,
  docs: seedDocs,
  customTemplates: [],
  diaries: seedDiaries,
  inductions: seedInductions,
  defects: seedDefects,
  rfis: seedRfis,
  tasks: seedTasks,
  notices: seedNotices,
  drawings: seedDrawings,
  forms: seedForms,
  formDefs: mergeInspectionDefs(mergeMeetingDefs(formDefsFromLegacy(seedForms), seedMeetingTemplates), []),
  formRuns: [],
  submittals: seedSubmittals,
  leads: seedLeads,
  quotes: seedQuotes,
  rates: seedRates,
  tenders: seedTenders,
  threads: seedThreads,
  timesheets: [],
  jobBudgets: seedJobBudgets,
  variations: seedVariations,
  claims: seedClaims,
  schedules: seedSchedules,
  invites: seedInvites,
  gateLog: seedGateLog,
  siteRequests: seedSiteRequests,
  meetingTemplates: seedMeetingTemplates,
  siteOnboardings: seedSiteOnboardings,
  iso: {
    profile: {
      company: seedSettings.company.name,
      abn: seedSettings.company.abn,
      address: "",
      state: "NSW",
      scope: "Residential and commercial building construction, alterations and fit-out",
      staff: "",
      sites: "",
      buildingTypes: ["Residential", "Commercial"],
      subcontractUse: "Heavy",
      hazards: "",
      topManagement: "",
      topTitle: "Managing Director",
      rep: "",
      existing: "",
      customers: "",
    },
    docs: {},
    purchases: {},
  },
};
SEED.siteInductions = ensureInductions(SEED.projects, undefined, todayISO());

/* ---- a tiny external store over localStorage, so state survives navigation and reloads ---- */

const listeners = new Set<() => void>();
let cacheRaw: string | null | undefined;
let cacheVal: Saved | null = null;

function valid(p: Saved | null): p is Saved {
  return (
    !!p &&
    typeof p.projectId === "string" &&
    Array.isArray(p.projects) &&
    Array.isArray(p.workers) &&
    Array.isArray(p.subs) &&
    Array.isArray(p.swms) &&
    Array.isArray(p.risks) &&
    Array.isArray(p.talks) &&
    Array.isArray(p.inspections) &&
    Array.isArray(p.incidents) &&
    Array.isArray(p.actions) &&
    Array.isArray(p.audit) &&
    Array.isArray(p.members) &&
    !!p.settings &&
    Array.isArray(p.permits) &&
    Array.isArray(p.plant) &&
    Array.isArray(p.chemicals) &&
    Array.isArray(p.drills) &&
    Array.isArray(p.visitors) &&
    Array.isArray(p.docs) &&
    Array.isArray(p.customTemplates) &&
    Array.isArray(p.diaries) &&
    Array.isArray(p.inductions) &&
    Array.isArray(p.defects) &&
    Array.isArray(p.rfis) &&
    Array.isArray(p.tasks) &&
    Array.isArray(p.notices) &&
    Array.isArray(p.drawings) &&
    Array.isArray(p.schedules) &&
    Array.isArray(p.invites) &&
    !!p.iso &&
    !!p.iso.profile &&
    !!p.iso.docs &&
    !!p.iso.purchases
  );
}

/** Fill in lists added after a browser first saved its demo state, so older saves keep their data. */
function migrate(p: Saved): Saved {
  // the Large plan is gone: an older save on it moves to the biggest plan there is
  const { plan, pendingPlan } = p.settings;
  return {
    ...p,
    settings: {
      ...p.settings,
      plan: plan && !PLANS[plan] ? "Medium" : plan,
      pendingPlan: pendingPlan && !PLANS[pendingPlan.plan] ? undefined : pendingPlan,
    },
    // the demo user became an Admin when creating projects was limited to admins; applied once to older saves
    members: p.adminSeeded
      ? p.members
      : p.members.map((m) => (m.name === me.name && m.role === "Site manager" ? { ...m, role: "Admin" as const } : m)),
    adminSeeded: true,
    forms: p.forms ?? seedForms,
    // saves from before the form builder get their forms carried over, unchanged, as published version 1
    // and so do meeting templates (pre-starts, toolbox talks, meetings), added unchanged if the stored list lacks them
    // and so do inspection checklists (the built-in ones and any saved), added once
    formDefs: mergeInspectionDefs(mergeMeetingDefs(p.formDefs ?? formDefsFromLegacy(p.forms ?? seedForms), p.meetingTemplates ?? seedMeetingTemplates), p.customTemplates ?? []),
    formRuns: p.formRuns ?? [],
    submittals: p.submittals ?? seedSubmittals,
    leads: (p.leads ?? seedLeads).map((l) => ({ ...l, stage: normalizeStage(l.stage) })),
    quotes: p.quotes ?? seedQuotes,
    rates: p.rates ?? seedRates,
    tenders: p.tenders ?? seedTenders,
    threads: (p.threads ?? seedThreads).map(upgradeThread),
    timesheets: p.timesheets ?? [],
    jobBudgets: p.jobBudgets ?? seedJobBudgets,
    variations: p.variations ?? seedVariations,
    claims: p.claims ?? seedClaims,
    gateLog: p.gateLog ?? [],
    siteRequests: p.siteRequests ?? [],
    meetingTemplates: p.meetingTemplates ?? seedMeetingTemplates,
    siteOnboardings: p.siteOnboardings ?? seedSiteOnboardings,
    siteInductions: ensureInductions(p.projects, p.siteInductions, todayISO()),
    // data saved before checks were kept apart (no list yet) gets its decisions moved out; either way they are read back onto the tickets
    ...(() => {
      // Worker.inducted is kept true to the records: a record that has expired, or that a newer version replaced, no longer counts
      const crew = settleInducted(p.workers, p.inductions, ensureInductions(p.projects, p.siteInductions, todayISO()), todayISO());
      const base = p.checks === undefined ? settleChecks(crew, []) : { workers: crew, checks: p.checks };
      return { workers: withChecks(base.workers, base.checks), checks: base.checks };
    })(),
  };
}

/** What is saved (tickets without decisions, plus the checks) and what the app holds in memory (decisions read back onto the tickets). */
function settle(s: Saved): { stored: Saved; memory: Saved } {
  const r = settleChecks(settleInducted(s.workers, s.inductions, s.siteInductions ?? [], todayISO()), s.checks);
  const checks = liveChecks(r.checks, r.workers);
  // a site added since the last save gets its induction from its topic list
  const siteInductions = ensureInductions(s.projects, s.siteInductions, todayISO());
  return { stored: { ...s, workers: r.workers, checks, siteInductions }, memory: { ...s, workers: withChecks(r.workers, checks), checks, siteInductions } };
}

/**
 * A signed-in company's workspace. While it is open the store reads and writes this instead of the demo in localStorage.
 * It is held in memory only: the database is where it is kept (see CloudGate).
 */
let cloud: { memory: Saved; stored: Saved } | null = null;

export type Workspace = Saved;

export const isCloud = () => cloud !== null;
/** The workspace as it should be saved, or null when this is the demo. */
export const cloudStored = () => cloud?.stored ?? null;
export const onStoreChange = (cb: () => void) => subscribe(cb);

export function openCloud(workspace: Saved) {
  cloud = settle(migrate(workspace));
  setMe(cloud.memory.settings.user);
  listeners.forEach((l) => l());
}

export function closeCloud() {
  if (!cloud) return;
  cloud = null;
  cacheRaw = undefined;
  listeners.forEach((l) => l());
}

/** A new company: nothing from the demo but the built-in meeting templates. */
export function cloudBlank(company: { name: string; email: string; abn?: string }): Saved {
  const lists = Object.fromEntries(Object.entries(SEED).filter(([, v]) => Array.isArray(v)).map(([k]) => [k, []]));
  return {
    ...SEED,
    ...lists,
    projectId: ALL,
    checks: [],
    workerInvites: [],
    formRuns: [],
    submittals: [],
    sitePhotos: [],
    siteNotes: [],
    meetingTemplates: seedMeetingTemplates,
    adminSeeded: true,
    env: emptyEnv(),
    settings: {
      company: { name: company.name, abn: company.abn ?? "", email: company.email, phone: "" },
      notify: { tickets: true, insurances: true, actions: true, incidents: true },
      warnDays: 30,
      account: "builder",
    },
    iso: {
      profile: { ...SEED.iso.profile, company: company.name, abn: company.abn ?? "", state: "NSW", scope: "", topTitle: "", subcontractUse: SEED.iso.profile.subcontractUse },
      docs: {},
      purchases: {},
    },
  };
}

/**
 * The sample company's starting data: the demo's, under the company's own name and owner. Settings come last, so that a
 * save cut off part way is noticed and done again.
 */
export function cloudSample(company: { name: string; email: string; owner: string; abn?: string }): Saved {
  const blank = cloudBlank(company);
  const lists = Object.fromEntries(Object.entries(SEED).filter(([, v]) => Array.isArray(v) && v.length));
  const { settings, ...rest } = { ...blank, ...lists, env: SEED.env ?? blank.env, iso: { ...SEED.iso, profile: blank.iso.profile, purchases: {} } } as Saved;
  const text = JSON.stringify(rest, (key, v) => (["files", "photos", "attachments"].includes(key) && Array.isArray(v) && v.some((x) => x?.mime) ? [] : v))
    // the sample attachments name files that were never uploaded, hence the line above
    .replace(/Northgate Builders( Pty Ltd)?|Northgate/g, () => JSON.stringify(company.name).slice(1, -1))
    .replace(/Sam Kowalski/g, () => JSON.stringify(company.owner).slice(1, -1))
    .replace(/sam@example\.com/g, () => JSON.stringify(company.email).slice(1, -1));
  return { ...(JSON.parse(text) as Omit<Saved, "settings">), settings: { ...settings, plan: "Medium" } };
}

function readSaved(): Saved | null {
  if (cloud) return cloud.memory;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);
  } catch {
    // blocked storage: stay on the in-memory copy
    return cacheVal;
  }
  if (raw === cacheRaw) return cacheVal;
  cacheRaw = raw;
  try {
    const p = raw ? (JSON.parse(raw) as Saved) : null;
    cacheVal = valid(p) ? migrate(p) : null;
  } catch {
    cacheVal = null;
  }
  setMe(cacheVal?.settings.user);
  return cacheVal;
}

function writeSaved(input: Saved) {
  const { stored, memory: next } = settle(input);
  if (cloud) {
    cloud = { stored, memory: next };
    setMe(next.settings.user);
    listeners.forEach((l) => l());
    return;
  }
  cacheVal = next;
  setMe(next.settings.user);
  try {
    const raw = JSON.stringify(stored);
    localStorage.setItem(KEY, raw);
    cacheRaw = raw;
  } catch {
    // storage full or blocked: the demo still works for this visit
    cacheRaw = undefined;
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

const current = (): Saved => readSaved() ?? cacheVal ?? SEED;
const update = (fn: (s: Saved) => Saved) => writeSaved(fn(current()));

const uid = () =>
  Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);

/** Local date and time as YYYY-MM-DDTHH:MM, so records show the time the person saw. */
const localNow = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** "yyyy-mm-dd hh:mm" for now, the format used for gate and visitor times. */
/** Whether the signed-in person's role allows a step. Tells them when it does not. */
function allowed(ability: Ability): boolean {
  if (canDo(current().members, ability)) return true;
  if (typeof window !== "undefined") window.alert(NOT_ALLOWED);
  return false;
}

const stamp = () => {
  const d = new Date();
  return `${todayISO()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/** Audit log area for a kind of meeting. */
const meetingArea = (kind: MeetingKind): AuditArea =>
  kind === "Toolbox talk" ? "Toolbox" : "Meetings";

const nowTime = () =>
  new Date().toLocaleTimeString("en-AU", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

/** True while the Assistant is carrying out a change, so the audit log can say who really made it. */
let assistantActing = false;

/** Runs a function whose store changes are the Assistant's. The function must do its work before its first await. */
export function asAssistant<T>(fn: () => T): T {
  assistantActing = true;
  try {
    return fn();
  } finally {
    assistantActing = false;
  }
}

function ev(
  area: AuditArea,
  projectId: string,
  act: string,
  from: string,
  to: string,
): AuditEvent {
  // Changes made from the subcontractor portal are logged under the subcontractor, not the site manager.
  const st = current();
  const sub =
    st.settings.account === "subcontractor"
      ? st.subs.find((x) => x.id === st.settings.subId)
      : undefined;
  const person = sub ? sub.contact || sub.name : "";
  // Changes made from a worker's own profile are logged under that worker.
  const wk =
    st.settings.account === "worker"
      ? st.workers.find((x) => x.id === st.settings.workerId)
      : undefined;
  if (assistantActing)
    return {
      id: uid(),
      day: "Today",
      t: nowTime(),
      who: "AI",
      name: `Assistant, for ${me.name}`,
      act,
      from,
      to,
      area,
      projectId,
    };
  return {
    id: uid(),
    day: "Today",
    t: nowTime(),
    who: sub
      ? person
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase())
          .join("")
      : wk
        ? wk.name
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase())
            .join("")
        : me.initials,
    name: sub ? `${person} (${sub.name})` : wk ? wk.name : me.name,
    act,
    from,
    to,
    area,
    projectId,
  };
}

/** Whose name goes on something made from a phone: the worker whose profile is open, or the builder's user. */
const actorName = (s: Saved) =>
  (s.settings.account === "worker" ? s.workers.find((x) => x.id === s.settings.workerId)?.name : undefined) ?? me.name;

/** Apply a change and append one audit entry, in a single write. */
const act = (fn: (s: Saved) => Saved, e: AuditEvent) =>
  update((s) => {
    const n = fn(s);
    return { ...n, audit: [e, ...n.audit] };
  });

const workerName = (s: Saved, id: string) =>
  id === SELF_ID ? me.name : (s.workers.find((w) => w.id === id)?.name ?? "A worker");
const projectName = (s: Saved, id: string) =>
  s.projects.find((p) => p.id === id)?.name ?? "a project";

/* ---- inputs ---- */

export type NewProject = Pick<
  Project,
  "name" | "address" | "client" | "stage" | "manager" | "status"
> &
  Partial<
    Omit<
      Project,
      "id" | "name" | "address" | "client" | "stage" | "manager" | "status" | "onSite" | "hours" | "closedAt" | "closeNote"
    >
  >;
export type NewWorker = Pick<Worker, "name" | "role" | "company" | "phone"> & {
  email?: string;
  projects: string[];
};
export type NewSub = Pick<
  Subcontractor,
  "name" | "trade" | "contact" | "phone"
> & { projects: string[]; email?: string };
export type NewSwms = {
  title: string;
  projectId: string;
  highRisk: boolean;
  owner: string;
  steps: Omit<SwmsStep, "id">[];
  categories?: string[];
  supervisor?: string;
  location?: string;
};
export type NewRisk = Omit<Risk, "id">;
/** Starting or scheduling a pre-start, toolbox talk or meeting from its own page. */
export type NewMeeting = {
  kind: MeetingKind;
  projectId: string;
  topic: string;
  presenter: string;
  notes: string;
  templateId: string;
  /** start straight away rather than scheduling */
  startNow: boolean;
  date: string;
  time?: string;
};

export type NewTalk = Pick<
  Talk,
  "projectId" | "topic" | "date" | "presenter" | "notes"
> & { kind?: MeetingKind; templateId?: string; templateName?: string };

export type NewPermit = Pick<
  Permit,
  | "projectId"
  | "kind"
  | "title"
  | "location"
  | "requestedBy"
  | "files"
  | "issuedTo"
  | "from"
  | "until"
  | "taskId"
  | "swmsId"
>;
export type NewPlant = Pick<
  Plant,
  "projectId" | "name" | "kind" | "serial" | "owner" | "nextService" | "tagDue"
>;
/** Plant put forward for a site, by a subcontractor from its portal or by the builder. */
export type NewPlantSubmission = {
  projectId: string;
  name: string;
  typeKey: string;
  serial: string;
  /** "own" or a subcontractor id */
  ownerId: string;
  capacityT: number | null;
  flags: { roadRegistered: boolean; electrical: boolean; peopleLifting: boolean };
  /** the registration plate, when the plant is road registered */
  regoPlate?: string;
  operatorMode: "own" | "labour-hire" | "mixed";
  onSiteFrom: string;
  meter: { kind: "hours" | "km"; reading: number } | null;
  lastService: string;
  nextService: string;
  serviceReading: { last: number; next: number } | null;
  maintenance: {
    last: string;
    next: string;
    lastReading?: number;
    nextReading?: number;
  };
  tagDue: string | null;
  /** the profile photo of the whole machine */
  photo: Attachment[];
  docs: {
    key: string;
    kind: string;
    expires: string | null;
    files: Attachment[];
    later?: boolean;
  }[];
};
export type NewChemical = Omit<Chemical, "id" | "status">;
export type NewDrill = Omit<Drill, "id">;
export type NewVisitor = Pick<
  Visitor,
  "projectId" | "name" | "company" | "purpose" | "host" | "inducted"
>;
export type NewDoc = Pick<
  Doc,
  "projectId" | "title" | "category" | "version" | "owner" | "reviewDue"
>;
export type NewIncident = Omit<
  Incident,
  "id" | "status" | "notifiable" | "cause"
>;
export type NewAction = Omit<Action, "id" | "status">;
export type RequirementInput = Omit<Requirement, "id" | "addedBy" | "addedAt"> & { id?: string };

type Store = Saved & {
  ready: boolean;
  /** true when this is a signed-in company's workspace, not the demo */
  cloud: boolean;
  /** Environment and Waste data, never undefined */
  env: EnvState;
  /** photos taken from the camera button, newest first */
  sitePhotos: SitePhoto[];
  siteNotes: SiteNote[];
  addSitePhoto: (p: Omit<SitePhoto, "id" | "at" | "by">) => string;
  removeSitePhoto: (id: string) => void;
  /** Switch the Environment and Waste module on or off for this workspace. */
  setEnvironmentModule: (on: boolean) => void;
  /**
   * Apply a change to the module's data with the audit entry, and raise corrective actions for anything that now fails.
   * Returns an error message, or null when it worked.
   */
  envDo: (
    label: string,
    projectId: string,
    fn: (env: EnvState, ctx: OpCtx) => EnvState,
    area?: { from?: string; to?: string },
  ) => string | null;
  /** Add the two demo projects, carriers, facilities and loads. Returns false if they are already there. */
  loadEnvDemo: () => boolean;
  setProject: (id: string) => void;

  addProject: (i: NewProject) => string;
  /** `what` names the change in the audit log, for example "the approvals and insurance". */
  updateProject: (id: string, patch: Partial<Project>, what?: string) => void;
  /** `via` is set when the person checked themselves in or out by location. */
  signOn: (projectId: string, workerId: string, via?: Pick<GateEvent, "by" | "outside" | "override" | "fix">) => void;
  signOff: (projectId: string, workerId: string, via?: Pick<GateEvent, "by" | "outside">) => void;
  /** a shift someone forgot to sign for: the day and the times they were on site, entered by hand and kept on the audit log */
  addShift: (projectId: string, workerId: string, date: string, from: string, to: string, why: string) => void;
  addSiteNote: (projectId: string, text: string, files?: Attachment[]) => void;
  /** replace the photos kept on an action, permit or emergency check */
  setEvidence: (list: "actions" | "permits" | "drills", id: string, files: Attachment[]) => void;
  removeSiteNote: (id: string) => void;
  /** a subcontractor asks for one of its workers to be allowed onto a project */
  requestSiteAccess: (workerId: string, projectId: string) => void;
  decideSiteRequest: (
    id: string,
    decision: "Approved" | "Declined",
    note?: string,
  ) => void;
  cancelSiteRequest: (id: string) => void;

  /** adds a worker who then completes onboarding. Pass `onboarding: false` for people who arrive with their tickets, such as an import. */
  addWorker: (i: NewWorker, opts?: { onboarding?: boolean }) => string;
  /**
   * Invite a worker by mobile. Nothing is added to the workforce yet: the worker puts in their own name and role from the link
   * (`acceptWorkerInvite`). `via: "portal"` is a subcontractor inviting its own crew, with `projects` the sites to ask access for.
   */
  inviteWorker: (i: { mobile: string; email?: string; company: string; projects: string[]; via: "builder" | "portal" }) => { ok: true; id: string } | { ok: false; problems: string[] };
  cancelWorkerInvite: (id: string) => void;
  /** the worker opened their link. Quiet: no audit entry. */
  openWorkerInvite: (id: string) => void;
  /** the worker gave their name and role. Makes the worker and returns their id, or "" when the invite is gone or there is no room. */
  acceptWorkerInvite: (id: string, who: { name: string; role: string; mobile?: string; email?: string }) => string;
  /** put a worker's role, white card and licences on file and finish their onboarding. False when something is still missing. */
  completeWorkerOnboarding: (id: string, input: { role: string; phone?: string; email?: string; tickets: Omit<Ticket, "id">[]; roleOptions?: RoleOptions }) => boolean;
  updateWorker: (id: string, patch: Partial<Worker>) => void;
  removeWorker: (id: string) => void;
  addTicket: (wid: string, t: Omit<Ticket, "id">) => void;
  /** record that the card has been checked: someone saw the original, or looked it up on the regulator's register */
  verifyTicket: (wid: string, tid: string, v: { method: VerificationMethod; notes?: string }) => boolean;
  /** record that the card was looked at and is not valid (not on the register, altered, not theirs). A reason is required. */
  rejectTicket: (wid: string, tid: string, v: { method: VerificationMethod; notes: string }) => boolean;
  removeTicket: (wid: string, tid: string) => void;
  induct: (wid: string, projectId: string) => void;

  addSub: (i: NewSub) => string;
  setApproved: (id: string, approved: boolean) => void;
  addDoc: (sid: string, d: Omit<SubDoc, "id">) => void;
  removeDoc: (sid: string, did: string) => void;

  addSwms: (i: NewSwms) => string;
  updateSwms: (id: string, patch: Partial<Swms>) => void;
  addStep: (id: string, step: Omit<SwmsStep, "id">) => void;
  removeStep: (id: string, stepId: string) => void;
  updateStep: (id: string, stepId: string, patch: Partial<Omit<SwmsStep, "id">>) => void;
  /** `drawn` is the pen path from the signature pad. Without it the signature is recorded as typed. */
  signSwms: (id: string, workerId: string, drawn?: string, by?: string) => void;
  addSwmsReview: (id: string, r: Omit<SwmsReview, "id" | "at">) => void;
  newVersion: (id: string) => string;

  addRisk: (i: NewRisk) => void;
  updateRisk: (id: string, patch: Partial<Risk>) => void;
  removeRisk: (id: string) => void;

  addTalk: (i: NewTalk) => string;

  addPermit: (i: NewPermit) => string;
  toggleCheck: (id: string, checkId: string) => void;
  setPermitStatus: (id: string, status: Permit["status"]) => void;
  /** the handback: closes the permit and records who confirmed what */
  closePermit: (id: string, c: Omit<PermitCloseOut, "at" | "by">) => void;

  addPlant: (i: NewPlant) => void;
  submitPlant: (i: NewPlantSubmission) => string;
  resubmitPlant: (id: string, i: NewPlantSubmission) => void;
  /** fill in the missing details of plant added before onboarding existed, keeping it on site */
  completePlant: (id: string, i: NewPlantSubmission) => void;
  withdrawPlant: (id: string) => void;
  verifyPlantDoc: (id: string, docId: string, verified: boolean) => void;
  /** supply (or replace) the document one of the builder's requirements asks for. It is checked by the site staff afterwards. */
  addPlantRequirementDoc: (id: string, requirementId: string, input: { expires: string | null; files: Attachment[] }) => boolean;
  setPlantCheck: (
    id: string,
    checkId: string,
    result: PlantCheck["result"],
    note?: string,
  ) => void;
  decidePlant: (
    id: string,
    decision: "Approved" | "Declined",
    note?: string,
  ) => void;
  logPrestart: (id: string) => void;
  logService: (id: string, nextService: string) => void;
  /** upload a renewed document for plant, with its new expiry date. It is checked again. */
  renewPlantDoc: (
    id: string,
    docId: string,
    expires: string,
    files: Attachment[],
  ) => void;
  /** correct the registration plate on road registered plant */
  setPlantRego: (id: string, plate: string) => void;
  /** ask to move approved plant to another site, keeping its documents */
  requestPlantMove: (
    id: string,
    i: { toProjectId: string; onSiteFrom: string },
  ) => void;
  cancelPlantMove: (id: string) => void;
  /** the arrival inspection at the destination site */
  setMoveCheck: (
    id: string,
    checkId: string,
    result: PlantCheck["result"],
    note?: string,
  ) => void;
  decidePlantMove: (
    id: string,
    decision: "Approved" | "Declined",
    note?: string,
  ) => void;
  /** add or remove someone from the people who may operate a piece of plant */
  setPlantOperator: (id: string, workerId: string, on: boolean) => void;
  /** attach files to a plant document, such as commissioning paperwork supplied after onboarding */
  setPlantDocFiles: (id: string, docId: string, files: Attachment[]) => void;
  /** the daily pre-start: who operated it, the meter reading, and the checks */
  logPlantPrestart: (
    id: string,
    i: {
      operatorId: string;
      reading: number | null;
      checks: { text: string; result: "pass" | "fail" | "na" }[];
      note: string;
      files?: Attachment[];
    },
  ) => void;
  /** record a service or maintenance, with the reading it was done at and when it is next due */
  recordPlantCare: (
    id: string,
    kind: "service" | "maintenance",
    i: { readingNow: number | null; nextDate: string; nextReading: number | null; files?: Attachment[] },
  ) => void;
  setPlantStatus: (
    id: string,
    status: Plant["status"],
    defect?: string,
  ) => void;
  tagPlant: (id: string, nextDue: string) => void;

  /** put a chemical forward for approval. It joins the register once approved. Returns its id. */
  addChemical: (i: NewChemical) => string;
  /** correct a declined chemical and put it forward again */
  resubmitChemical: (id: string, i: NewChemical) => void;
  /** tick the SDS as checked, needs the file */
  verifyChemical: (id: string, verified: boolean) => void;
  decideChemical: (
    id: string,
    decision: "Approved" | "Declined",
    note?: string,
  ) => void;
  /** open, or find, a subcontractor's onboarding for a project */
  startSiteOnboarding: (subId: string, projectId: string) => string;
  saveSiteOnboarding: (
    id: string,
    patch: Partial<
      Pick<SiteOnboarding, "swms" | "chemicals" | "noChemicals" | "plantLater">
    >,
  ) => void;
  submitSiteOnboarding: (id: string) => void;
  verifySiteItem: (
    id: string,
    list: "swms" | "chemicals",
    itemId: string,
    verified: boolean,
  ) => void;
  decideSiteOnboarding: (
    id: string,
    decision: "Approved" | "Declined",
    note?: string,
  ) => void;
  updateChemical: (id: string, patch: Partial<Chemical>) => void;

  addDrill: (i: NewDrill) => void;
  updateEmergency: (
    projectId: string,
    patch: Partial<
      Pick<Project, "assembly" | "hospital" | "emergencyContact" | "wardens">
    >,
  ) => void;
  setHours: (projectId: string, hours: number) => void;

  signInVisitor: (i: NewVisitor) => void;
  signOutVisitor: (id: string) => void;

  addDocument: (i: NewDoc) => void;
  addTemplate: (name: string, items: string[]) => void;

  /** generic create, change and delete for the simple record lists */
  add: <K extends Coll>(k: K, rec: Omit<Rec<K>, "id">, e: Note) => string;
  patch: <K extends Coll>(
    k: K,
    id: string,
    p: Partial<Rec<K>>,
    e?: Note,
  ) => void;
  remove: <K extends Coll>(k: K, id: string, e?: Note) => void;
  /** make or change a form, with the audit line saying what happened */
  saveFormDef: (d: FormDefinition, what: string) => void;
  /** deletes a form. A meeting template is kept if it is the last of its kind. */
  removeFormDef: (id: string) => void;
  setDefaultFormDef: (id: string) => void;
  /**
   * Records a worker's induction against the version live now. Returns false when it is refused: no published induction, a supervisor
   * who may not approve, or someone signing for another worker.
   */
  recordInduction: (i: Omit<InductionRecord, "id" | "date" | "version" | "topics">) => boolean;
  /** Owner or Admin: keep the draft of a site's induction. Nothing is shown to workers until it is published. */
  saveInductionDraft: (projectId: string, draft: InductionContent) => boolean;
  /** Owner or Admin: publish the draft as the next version. With `redo`, everyone inducted to the site has to do it again. */
  publishInduction: (projectId: string, opts: { redo: boolean; note?: string }) => { ok: true; version: number; redone: number } | { ok: false; problems: string[] };
  setPrequal: (sid: string, itemId: string, done: boolean) => void;
  setDocFiles: (sid: string, did: string, files: Attachment[]) => void;
  updateDocument: (id: string, patch: Partial<Doc>) => void;
  removeTemplate: (id: string) => void;
  signDoc: (id: string, workerId: string) => void;
  reviewDoc: (id: string, version: string, reviewDue: string) => void;
  toggleAttendance: (id: string, workerId: string) => void;
  updateTalk: (id: string, patch: Partial<Talk>) => void;
  removeTalk: (id: string) => void;
  createMeeting: (i: NewMeeting) => string;
  startMeeting: (id: string) => void;
  addAttendee: (id: string, workerId: string) => void;
  removeAttendee: (id: string, workerId: string) => void;
  signMeeting: (
    id: string,
    workerId: string,
    path: string,
    mode: "device" | "profile",
  ) => void;
  sendToProfile: (id: string, workerId: string) => void;
  completeMeeting: (id: string) => void;

  startInspection: (
    projectId: string,
    kind: string,
    inspector: string,
  ) => string;
  /** records the answers on an inspection. Each pass or fail question newly failed raises a corrective action. */
  setInspectionAnswers: (id: string, answers: Answers) => void;
  completeInspection: (id: string) => void;

  reportIncident: (i: NewIncident) => string;
  updateIncident: (id: string, patch: Partial<Incident>) => void;
  advanceIncident: (id: string, to: IncidentStatus) => void;

  addAction: (i: NewAction) => void;
  toggleAction: (id: string) => void;
  /** closes an action with a note of what was done, who did it and when */
  completeAction: (id: string, note: string) => void;
  updateAction: (id: string, patch: Partial<Action>) => void;
  removeAction: (id: string) => void;

  inviteMember: (m: Pick<Member, "name" | "email" | "role" | "projects">) => void;
  /** put a staff member on a project, or take them off it */
  assignMember: (memberId: string, projectId: string, on: boolean) => void;
  updateMember: (id: string, patch: Partial<Member>) => void;
  removeMember: (id: string) => void;
  updateCompany: (patch: Partial<Settings["company"]>) => void;
  setNotify: (patch: Partial<Settings["notify"]>) => void;
  /** how reminders also reach people by email and text. Kept and previewed; nothing is sent without a server. */
  setAlerts: (patch: Partial<AlertSettings>) => void;
  setWarnDays: (n: number) => void;
  /** add a requirement this builder asks for on top of the standard onboarding rules, or change one. Returns its id. */
  saveRequirement: (r: RequirementInput) => string;
  removeRequirement: (id: string) => void;
  /** keeps a person's signature so they can adopt it next time. `null` removes it. */
  saveSignature: (key: string, path: string | null) => void;
  /** switch plan during the free trial: nothing is charged */
  setPlan: (plan: BuilderPlan) => void;
  /** upgrade now and record the part-month invoice (none if under the minimum charge) */
  upgradePlan: (p: Proration) => void;
  /** book a downgrade for the next billing date */
  scheduleDowngrade: (plan: BuilderPlan, on: string) => void;
  cancelPlanChange: () => void;
  applyDuePlanChange: (today: string) => void;
  updateCard: (card: { brand: string; last4: string; exp: string; name: string }) => void;
  setIsoProfile: (patch: Partial<IsoProfile>) => void;
  saveIsoDoc: (key: string, doc: IsoDocState, note?: string) => void;
  removeIsoDoc: (key: string) => void;
  buyIso: (std: IsoStd, card: { brand: string; last4: string }) => string;
  respondInvite: (id: string, accept: boolean) => void;
  /** withdraw an invitation the subcontractor has not answered */
  cancelInvite: (id: string) => void;
  /** take a subcontractor off a project: the project leaves them, their crew leave the site, the records stay */
  removeSubFromProject: (subId: string, projectId: string) => void;
  /** the subcontractor says its work on a project is done */
  requestFinish: (subId: string, projectId: string) => void;
  /** the builder confirms the subcontractor is done: crew come off the project and the work is kept as history */
  finishSubOnProject: (subId: string, projectId: string) => void;
  /** close a project and store it: everyone is signed off, subcontractors are finished, records stay */
  closeProject: (id: string, note?: string) => void;
  reopenProject: (id: string) => void;
  inviteSub: (subId: string, projectId: string) => void;
  updateSub: (
    id: string,
    patch: Partial<Pick<Subcontractor, "name" | "trade" | "contact" | "phone" | "alertPrefs">>,
  ) => void;
  resetDemo: () => void;
};

export type Coll =
  | "diaries"
  | "inductions"
  | "defects"
  | "rfis"
  | "tasks"
  | "notices"
  | "drawings"
  | "formRuns"
  | "submittals"
  | "leads"
  | "quotes"
  | "rates"
  | "tenders"
  | "threads"
  | "timesheets"
  | "jobBudgets"
  | "variations"
  | "claims"
  | "schedules";
type Rec<K extends Coll> = Saved[K][number];
/** the audit line written with a change to one of the simple record lists */
type Note = {
  area: AuditArea;
  projectId: string;
  act: string;
  from?: string;
  to: string;
};

const patchIn = <T extends { id: string }>(
  list: T[],
  id: string,
  fn: (t: T) => T,
) => list.map((t) => (t.id === id ? fn(t) : t));

/** Raises a corrective action for a failed inspection item, once, and notes it in the audit trail. */
const withFailAction = (next: Saved, insp: Inspection, label: string): Saved => {
  const title = `Fix: ${label}`;
  const exists = next.actions.some((a) => a.title === title && (a.sourceId ? a.sourceId === insp.id : a.sourceLabel === insp.title) && a.status === "Open");
  if (exists) return next;
  return {
    ...next,
    actions: [
      { id: `a-${uid()}`, projectId: insp.projectId, title, source: "Inspection", sourceLabel: insp.title, sourceId: insp.id, owner: insp.inspector, due: addDays(7), status: "Open" },
      ...next.actions,
    ],
    audit: [ev("Inspections", insp.projectId, `failed "${label}" and raised a corrective action`, "Unchecked", "Failed"), ...next.audit],
  };
};

/** What a meeting keeps of its template when it starts: the form as it was (with every kind of answer), and the older copy for rollback. */
const meetingFormFields = (tpl?: FormDefinition): Pick<Talk, "snapshot" | "formSnapshot"> =>
  tpl ? { snapshot: toMeetingTemplate(tpl).template.sections, formSnapshot: snapshotOf(tpl) } : {};

/** A new stored form list, with the two older lists (forms and meeting templates) kept in step so the change can be rolled back. */
const syncForms = (s: Saved, formDefs: FormDefinition[]): Saved => ({
  ...s,
  formDefs,
  forms: legacyFromFormDefs(formDefs),
  meetingTemplates: legacyMeetingsFromDefs(formDefs),
  customTemplates: legacyChecklistsFromDefs(formDefs),
});

/** Takes a subcontractor off a project in state: their project, their crew and the gate. Records of what they signed stay. */
function detachSub(
  s: Saved,
  subId: string,
  projectId: string,
  status: "Removed" | "Finished",
): Saved {
  const crew = new Set(
    s.workers.filter((w) => w.company === subId).map((w) => w.id),
  );
  const stamp = status === "Finished" ? { finishedAt: todayISO() } : {};
  const has = s.invites.some(
    (i) =>
      i.subId === subId && i.projectId === projectId && i.status === "Accepted",
  );
  return {
    ...s,
    subs: patchIn(s.subs, subId, (x) => ({
      ...x,
      projects: x.projects.filter((p) => p !== projectId),
    })),
    workers: s.workers.map((w) =>
      crew.has(w.id)
        ? { ...w, projects: w.projects.filter((p) => p !== projectId) }
        : w,
    ),
    projects: patchIn(s.projects, projectId, (p) => ({
      ...p,
      onSite: p.onSite.filter((w) => !crew.has(w)),
    })),
    invites: has
      ? s.invites.map((i) =>
          i.subId === subId && i.projectId === projectId && i.status === "Accepted"
            ? { ...i, status, ...stamp }
            : i,
        )
      : [
          {
            id: `inv-${uid()}`,
            subId,
            projectId,
            from: s.settings.company.name,
            by: me.name,
            date: todayISO(),
            status,
            ...stamp,
          },
          ...s.invites,
        ],
  };
}

const actions: Omit<Store, keyof Saved | "ready" | "cloud"> = {
  setProject: (id) => update((s) => ({ ...s, projectId: id })),

  addProject: (i) => {
    if (!canCreateProjects(current())) return "";
    const id = `p-${uid()}`;
    act(
      (s) => ({
        ...s,
        projects: [
          ...s.projects,
          {
            start: todayISO(),
            assembly: "",
            hospital: "",
            emergencyContact: "",
            wardens: "",
            locations: [],
            inductionTopics: INDUCTION_TOPICS,
            ...i,
            id,
            onSite: [],
            hours: 0,
          },
        ],
      }),
      ev(
        "Projects",
        id,
        `created the project ${i.name}`,
        "No project",
        i.status,
      ),
    );
    return id;
  },
  updateProject: (id, patch, what) =>
    act(
      (s) => ({
        ...s,
        projects: patchIn(s.projects, id, (p) => ({ ...p, ...patch })),
      }),
      ev("Projects", id, `updated ${what ?? "the project details"}`, "Previous", "Updated"),
    ),
  signOn: (projectId, workerId, via) => {
    const s0 = current();
    // the rules are held here as well as on the buttons, so no route can sign someone on past a failed check
    const w = s0.workers.find((x) => x.id === workerId);
    if (w && !via?.override) {
      const own = w.company === "own";
      const why = signOnBlockers(
        w,
        projectId,
        own ? undefined : s0.subs.find((x) => x.id === w.company),
        own || siteOnboardingOk(s0.siteOnboardings, w.company, projectId),
        workerRequirementsFor(s0.settings.requirements, projectId, w.company),
        workerInductionState(s0, workerId, projectId, todayISO()),
      );
      if (why.length) return;
    }
    act(
      (s) => ({
        ...s,
        projects: patchIn(s.projects, projectId, (p) =>
          p.onSite.includes(workerId)
            ? p
            : { ...p, onSite: [...p.onSite, workerId] },
        ),
        gateLog: s.projects
          .find((p) => p.id === projectId)
          ?.onSite.includes(workerId)
          ? s.gateLog
          : [
              {
                id: `g-${uid()}`,
                projectId,
                workerId,
                kind: "on" as const,
                at: stamp(),
                ...via,
              },
              ...s.gateLog,
            ],
      }),
      ev(
        "People",
        projectId,
        `signed ${workerName(s0, workerId)} on at ${projectName(s0, projectId)}${via?.override ? ` despite a failed check: ${via.override}` : ""}`,
        "Off site",
        "On site",
      ),
    );
  },
  addShift: (projectId, workerId, date, from, to, why) => {
    const s0 = current();
    act(
      (s) => ({
        ...s,
        gateLog: [
          { id: `g-${uid()}`, projectId, workerId, kind: "off" as const, at: `${date} ${to}`, manual: true },
          { id: `g-${uid()}`, projectId, workerId, kind: "on" as const, at: `${date} ${from}`, manual: true },
          ...s.gateLog,
        ],
      }),
      ev("People", projectId, `added a shift for ${workerName(s0, workerId)} on ${date}, ${from} to ${to}: ${why}`, "No shift", "Added by hand"),
    );
  },
  signOff: (projectId, workerId, via) => {
    const s0 = current();
    act(
      (s) => ({
        ...s,
        projects: patchIn(s.projects, projectId, (p) => ({
          ...p,
          onSite: p.onSite.filter((w) => w !== workerId),
        })),
        gateLog: s.projects
          .find((p) => p.id === projectId)
          ?.onSite.includes(workerId)
          ? [
              {
                id: `g-${uid()}`,
                projectId,
                workerId,
                kind: "off" as const,
                at: stamp(),
                ...via,
              },
              ...s.gateLog,
            ]
          : s.gateLog,
      }),
      ev(
        "People",
        projectId,
        `signed ${workerName(s0, workerId)} off at ${projectName(s0, projectId)}`,
        "On site",
        "Off site",
      ),
    );
  },

  requestSiteAccess: (workerId, projectId) => {
    const s0 = current();
    const w = s0.workers.find((x) => x.id === workerId);
    if (!w || w.projects.includes(projectId)) return;
    if (
      s0.siteRequests.some(
        (r) =>
          r.workerId === workerId &&
          r.projectId === projectId &&
          r.status === "Pending",
      )
    )
      return;
    act(
      (s) => ({
        ...s,
        siteRequests: [
          {
            id: `sr-${uid()}`,
            projectId,
            workerId,
            subId: w.company,
            requestedAt: stamp(),
            status: "Pending" as const,
          },
          ...s.siteRequests,
        ],
      }),
      ev(
        "People",
        projectId,
        `asked for ${w.name} to be allowed on ${projectName(s0, projectId)}`,
        "Not allocated",
        "Requested",
      ),
    );
  },
  decideSiteRequest: (id, decision, note) => {
    const s0 = current();
    const r = s0.siteRequests.find((x) => x.id === id);
    if (!r || r.status !== "Pending") return;
    act(
      (s) => ({
        ...s,
        siteRequests: s.siteRequests.map((x) =>
          x.id === id
            ? {
                ...x,
                status: decision,
                decidedAt: stamp(),
                decidedBy: me.name,
                note: note?.trim() || undefined,
              }
            : x,
        ),
        workers:
          decision === "Approved"
            ? patchIn(s.workers, r.workerId, (w) =>
                w.projects.includes(r.projectId)
                  ? w
                  : { ...w, projects: [...w.projects, r.projectId] },
              )
            : s.workers,
      }),
      ev(
        "People",
        r.projectId,
        `${decision === "Approved" ? "approved" : "declined"} ${workerName(s0, r.workerId)} for ${projectName(s0, r.projectId)}`,
        "Requested",
        decision,
      ),
    );
  },
  cancelSiteRequest: (id) => {
    const s0 = current();
    const r = s0.siteRequests.find((x) => x.id === id);
    if (!r || r.status !== "Pending") return;
    act(
      (s) => ({
        ...s,
        siteRequests: s.siteRequests.map((x) =>
          x.id === id ? { ...x, status: "Cancelled" as const } : x,
        ),
      }),
      ev(
        "People",
        r.projectId,
        `withdrew the request for ${workerName(s0, r.workerId)} at ${projectName(s0, r.projectId)}`,
        "Requested",
        "Withdrawn",
      ),
    );
  },

  inviteWorker: (i) => {
    const s0 = current();
    const problems = inviteProblems(i, { workers: s0.workers, invites: s0.workerInvites ?? [] });
    if (problems.length) return { ok: false, problems };
    if (i.via === "builder") {
      const reason = workerCapReason(s0, i.company, i.projects);
      if (reason) return { ok: false, problems: [reason] };
    }
    const mobile = i.mobile.trim() ? (normaliseMobile(i.mobile) as string) : "";
    const email = i.email?.trim() ? (normaliseEmail(i.email) as string) : undefined;
    const id = `wi-${uid()}`;
    act(
      (s) => ({
        ...s,
        workerInvites: [{ id, mobile, ...(email ? { email } : {}), company: i.company, projects: i.projects, via: i.via, invitedBy: actorName(s), invitedAt: stamp(), status: "Sent" as const }, ...(s.workerInvites ?? [])],
      }),
      ev("People", i.projects[0] ?? ALL, `invited a worker to set up their profile (${inviteTargetMasked({ mobile, email })})${i.company === "own" ? "" : ` for ${s0.subs.find((x) => x.id === i.company)?.name ?? "a subcontractor"}`}`, "No record", "Invited"),
    );
    return { ok: true, id };
  },
  cancelWorkerInvite: (id) => {
    const inv = current().workerInvites?.find((x) => x.id === id);
    if (!inv || !inviteIsOpen(inv)) return;
    act(
      (s) => ({ ...s, workerInvites: (s.workerInvites ?? []).map((x) => (x.id === id ? { ...x, status: "Cancelled" as const } : x)) }),
      ev("People", inv.projects[0] ?? ALL, `cancelled the worker invite to ${inviteTargetMasked(inv)}`, "Invited", "Cancelled"),
    );
  },
  openWorkerInvite: (id) => {
    if (current().workerInvites?.find((x) => x.id === id)?.status !== "Sent") return;
    update((s) => ({ ...s, workerInvites: (s.workerInvites ?? []).map((x) => (x.id === id && x.status === "Sent" ? { ...x, status: "Opened" as const, openedAt: stamp() } : x)) }));
  },
  acceptWorkerInvite: (id, who) => {
    const s0 = current();
    const inv = s0.workerInvites?.find((x) => x.id === id);
    const name = who.name.trim();
    const role = who.role.trim();
    if (!inv || !inviteIsOpen(inv) || name.length < 2 || !role) return "";
    // the worker may add the other way to reach them, the one the invite did not use
    const mobile = inv.mobile || (who.mobile?.trim() ? normaliseMobile(who.mobile) : "");
    const email = inv.email || (who.email?.trim() ? normaliseEmail(who.email) : undefined);
    if (mobile === null || email === null) return "";
    if (inv.via === "builder" && workerCapReason(s0, inv.company, inv.projects)) return "";
    const wid = `w-${uid()}`;
    act(
      (s) => ({
        ...s,
        workers: [
          ...s.workers,
          { id: wid, name, role, company: inv.company, phone: mobile, ...(email ? { email } : {}), projects: inv.via === "builder" ? inv.projects : [], tickets: [], inducted: [], onboarding: { addedBy: name, addedAt: stamp() } },
        ],
        workerInvites: (s.workerInvites ?? []).map((x) => (x.id === id ? { ...x, status: "Done" as const, workerId: wid, doneAt: stamp() } : x)),
      }),
      ev("People", inv.projects[0] ?? ALL, `${name} set up their profile from an invite`, "Invited", "Details given"),
    );
    // a subcontractor's crew are asked for site by site, and the builder approves each
    if (inv.via === "portal") for (const pid of inv.projects) actions.requestSiteAccess(wid, pid);
    return wid;
  },
  addWorker: (i, opts) => {
    if (workerCapReason(current(), i.company, i.projects)) return "";
    const id = `w-${uid()}`;
    const onboarding =
      opts?.onboarding === false ? undefined : { addedBy: actorName(current()), addedAt: stamp() };
    act(
      (s) => ({
        ...s,
        workers: [...s.workers, { ...i, id, tickets: [], inducted: [], ...(onboarding ? { onboarding } : {}) }],
      }),
      ev(
        "People",
        i.projects[0] ?? ALL,
        `added ${i.name} to the workforce`,
        "No record",
        "Added",
      ),
    );
    return id;
  },
  completeWorkerOnboarding: (id, input) => {
    const s0 = current();
    const w = s0.workers.find((x) => x.id === id);
    if (!w) return false;
    const tickets = mergeTickets(w.tickets, input.tickets, () => uid());
    // the same rules the form shows: nothing is saved as finished while something is missing
    if (onboardingBlockers({ role: input.role, tickets, roleOptions: input.roleOptions }).length) return false;
    const by = actorName(s0);
    act(
      (s) => ({
        ...s,
        workers: patchIn(s.workers, id, (x) => ({
          ...x,
          role: input.role.trim(),
          phone: input.phone?.trim() || x.phone,
          ...((input.email?.trim() ? normaliseEmail(input.email) : null) ? { email: normaliseEmail(input.email as string) as string } : {}),
          tickets,
          roleOptions: input.roleOptions && Object.keys(input.roleOptions).length ? input.roleOptions : undefined,
          onboarding: {
            addedBy: x.onboarding?.addedBy ?? "On file",
            addedAt: x.onboarding?.addedAt ?? stamp(),
            completedAt: stamp(),
            completedBy: by,
          },
        })),
      }),
      ev(
        "People",
        ALL,
        `${by === w.name ? "completed their onboarding" : `completed onboarding for ${w.name}`}`,
        w.onboarding?.completedAt ? "Complete" : "Details needed",
        "Complete",
      ),
    );
    return true;
  },
  updateWorker: (id, patch) =>
    update((s) => ({
      ...s,
      workers: patchIn(s.workers, id, (w) => ({ ...w, ...patch })),
    })),
  removeWorker: (id) => {
    const s0 = current();
    act(
      (s) => ({
        ...s,
        workers: s.workers.filter((w) => w.id !== id),
        projects: s.projects.map((p) => ({
          ...p,
          onSite: p.onSite.filter((w) => w !== id),
        })),
      }),
      ev("People", ALL, `removed ${workerName(s0, id)}`, "Active", "Removed"),
    );
  },
  addTicket: (wid, t) => {
    const s0 = current();
    // a high risk work licence or card added from now on has to be checked before it counts
    const unchecked = (isHrwKind(t.kind) || isCardKind(t.kind)) && t.status === undefined;
    const ticket: Ticket = { ...t, ...(unchecked ? { status: "pending_verification" as const } : {}), id: uid() };
    act(
      (s) => ({
        ...s,
        workers: patchIn(s.workers, wid, (w) => ({
          ...w,
          tickets: [...w.tickets, ticket],
        })),
      }),
      ev(
        "People",
        ALL,
        `recorded ${t.kind} for ${workerName(s0, wid)}`,
        "No ticket",
        t.expires ?? "No expiry",
      ),
    );
  },
  verifyTicket: (wid, tid, v) => {
    const s0 = current();
    if (!canDo(s0.members, "approve")) return false;
    const t = s0.workers.find((w) => w.id === wid)?.tickets.find((x) => x.id === tid);
    if (!t) return false;
    const by = actorName(s0);
    act(
      (s) => ({
        ...s,
        workers: patchIn(s.workers, wid, (w) => ({
          ...w,
          tickets: w.tickets.map((x) => (x.id === tid ? { ...x, status: "current" as const, verification: { by, at: todayISO(), method: v.method, ...(v.notes ? { notes: v.notes } : {}) } } : x)),
        })),
      }),
      ev("People", ALL, `checked ${t.kind} for ${workerName(s0, wid)}`, t.status === undefined ? "Not checked" : "Waiting to be checked", "Checked"),
    );
    return true;
  },
  rejectTicket: (wid, tid, v) => {
    const s0 = current();
    if (!canDo(s0.members, "approve") || !v.notes.trim()) return false;
    const t = s0.workers.find((w) => w.id === wid)?.tickets.find((x) => x.id === tid);
    if (!t) return false;
    const by = actorName(s0);
    act(
      (s) => ({
        ...s,
        workers: patchIn(s.workers, wid, (w) => ({
          ...w,
          tickets: w.tickets.map((x) => (x.id === tid ? { ...x, status: "rejected" as const, verification: { by, at: todayISO(), method: v.method, notes: v.notes.trim() } } : x)),
        })),
      }),
      ev("People", ALL, `rejected ${t.kind} for ${workerName(s0, wid)}`, t.status === undefined ? "Not checked" : "Waiting to be checked", "Rejected"),
    );
    return true;
  },
  removeTicket: (wid, tid) =>
    update((s) => ({
      ...s,
      workers: patchIn(s.workers, wid, (w) => ({
        ...w,
        tickets: w.tickets.filter((t) => t.id !== tid),
      })),
    })),
  induct: (wid, projectId) => {
    const s0 = current();
    act(
      (s) => ({
        ...s,
        workers: patchIn(s.workers, wid, (w) =>
          w.inducted.includes(projectId)
            ? w
            : { ...w, inducted: [...w.inducted, projectId] },
        ),
      }),
      ev(
        "People",
        projectId,
        `recorded the ${projectName(s0, projectId)} induction for ${workerName(s0, wid)}`,
        "Not inducted",
        "Inducted",
      ),
    );
  },

  addSub: (i) => {
    if (subCapReason(current(), i.projects)) return "";
    const id = `s-${uid()}`;
    act(
      (s) => ({
        ...s,
        // The subcontractor joins a project by accepting an invitation, not by being added to it.
        invites: [
          ...i.projects.map((projectId) => ({
            id: `inv-${uid()}`,
            subId: id,
            projectId,
            from: s.settings.company.name,
            by: me.name,
            date: todayISO(),
            status: "Pending" as const,
          })),
          ...s.invites,
        ],
        subs: [
          ...s.subs,
          {
            name: i.name,
            trade: i.trade,
            contact: i.contact,
            phone: i.phone,
            email: i.email?.trim() || undefined,
            claimed: false,
            projects: [],
            id,
            approved: false,
            docs: [],
            prequal: PREQUAL_ITEMS.map((text, n) => ({
              id: `q${n}`,
              text,
              done: false,
            })),
          },
        ],
      }),
      ev(
        "People",
        i.projects[0] ?? ALL,
        i.projects.length
          ? `added the subcontractor ${i.name} and invited them to ${i.projects.length} project${i.projects.length === 1 ? "" : "s"}`
          : `added the subcontractor ${i.name}`,
        "No record",
        "Pending",
      ),
    );
    return id;
  },
  setApproved: (id, approved) => {
    const name =
      current().subs.find((x) => x.id === id)?.name ?? "A subcontractor";
    const sub = current().subs.find((x) => x.id === id);
    // what this builder asks of every subcontractor has to be in before it can approve one
    if (
      approved &&
      sub &&
      subRequirementBlockers(requirementsFor(current().settings.requirements, "subcontractor"), sub).length
    )
      return;
    act(
      (s) => ({ ...s, subs: patchIn(s.subs, id, (x) => ({ ...x, approved })) }),
      ev(
        "People",
        ALL,
        `${approved ? "approved" : "withdrew approval for"} ${name}`,
        approved ? "Pending" : "Approved",
        approved ? "Approved" : "Pending",
      ),
    );
  },
  addDoc: (sid, d) =>
    update((s) => ({
      ...s,
      subs: patchIn(s.subs, sid, (x) => ({
        ...x,
        docs: [...x.docs, { ...d, id: uid() }],
      })),
    })),
  removeDoc: (sid, did) =>
    update((s) => ({
      ...s,
      subs: patchIn(s.subs, sid, (x) => ({
        ...x,
        docs: x.docs.filter((d) => d.id !== did),
      })),
    })),

  addSwms: (i) => {
    const id = `sw-${uid()}`;
    const s0 = current();
    const required = s0.workers
      .filter((w) => w.projects.includes(i.projectId))
      .map((w) => w.id);
    act(
      (s) => ({
        ...s,
        swms: [
          {
            id,
            title: i.title,
            projectId: i.projectId,
            version: 1,
            status: "Draft",
            highRisk: i.highRisk,
            owner: i.owner,
            updated: todayISO(),
            required,
            signed: [],
            signatures: [],
            ...(i.categories?.length ? { categories: i.categories } : {}),
            ...(i.supervisor ? { supervisor: i.supervisor } : {}),
            ...(i.location ? { location: i.location } : {}),
            steps: i.steps.map((st) => ({ ...st, id: uid() })),
          },
          ...s.swms,
        ],
      }),
      ev(
        "SWMS",
        i.projectId,
        `created the SWMS ${i.title}`,
        "No SWMS",
        "Draft v1",
      ),
    );
    return id;
  },
  updateSwms: (id, patch) => {
    const sw = current().swms.find((x) => x.id === id);
    act(
      (s) => ({
        ...s,
        swms: patchIn(s.swms, id, (x) => ({
          ...x,
          ...patch,
          updated: todayISO(),
        })),
      }),
      ev(
        "SWMS",
        sw?.projectId ?? ALL,
        `updated ${sw?.title ?? "a SWMS"}`,
        patch.status ? (sw?.status ?? "") : "Previous",
        patch.status ?? "Updated",
      ),
    );
  },
  addStep: (id, step) =>
    update((s) => ({
      ...s,
      swms: patchIn(s.swms, id, (x) => ({
        ...x,
        steps: [...x.steps, { ...step, id: uid() }],
        // a changed method means the crew must sign again
        signed: [],
        signatures: [],
        updated: todayISO(),
      })),
    })),
  removeStep: (id, stepId) =>
    update((s) => ({
      ...s,
      swms: patchIn(s.swms, id, (x) => ({
        ...x,
        steps: x.steps.filter((st) => st.id !== stepId),
        signed: [],
        signatures: [],
        updated: todayISO(),
      })),
    })),
  updateStep: (id, stepId, patch) => {
    const sw = current().swms.find((x) => x.id === id);
    act(
      (s) => ({
        ...s,
        swms: patchIn(s.swms, id, (x) => ({
          ...x,
          steps: x.steps.map((st) => (st.id === stepId ? { ...st, ...patch } : st)),
          // a changed method means the crew must sign again
          signed: [],
          signatures: [],
          updated: todayISO(),
        })),
      }),
      ev("SWMS", sw?.projectId ?? ALL, `changed a step in ${sw?.title ?? "a SWMS"}, so it must be signed again`, `v${sw?.version ?? 1} signed`, "Signatures cleared"),
    );
  },
  signSwms: (id, workerId, drawn, by) => {
    const s0 = current();
    const sw = s0.swms.find((x) => x.id === id);
    const worker = s0.workers.find((w) => w.id === workerId);
    act(
      (s) => ({
        ...s,
        swms: patchIn(s.swms, id, (x) =>
          x.signed.includes(workerId)
            ? x
            : {
                ...x,
                signed: [...x.signed, workerId],
                signatures: [
                  ...(x.signatures ?? []).filter((g) => !(g.workerId === workerId && g.version === x.version)),
                  makeSignature(x, { id: workerId, name: worker?.name ?? workerName(s0, workerId) }, stamp(), drawn, by),
                ],
                required: x.required.includes(workerId)
                  ? x.required
                  : [...x.required, workerId],
              },
        ),
      }),
      ev(
        "SWMS",
        sw?.projectId ?? ALL,
        `signed ${sw?.title ?? "the SWMS"} for ${workerName(s0, workerId)}`,
        "Unsigned",
        `Signed v${sw?.version ?? 1}`,
      ),
    );
  },
  addSwmsReview: (id, r) => {
    const sw = current().swms.find((x) => x.id === id);
    act(
      (s) => ({
        ...s,
        swms: patchIn(s.swms, id, (x) => ({
          ...x,
          reviews: [{ ...r, id: uid(), at: stamp() }, ...(x.reviews ?? [])],
        })),
      }),
      ev("SWMS", sw?.projectId ?? ALL, `reviewed ${sw?.title ?? "a SWMS"}: ${r.reason}`, "Reviewed", r.outcome),
    );
  },
  newVersion: (id) => {
    const nid = `sw-${uid()}`;
    const sw = current().swms.find((x) => x.id === id);
    if (!sw) return id;
    act(
      (s) => ({
        ...s,
        swms: [
          {
            ...sw,
            id: nid,
            version: sw.version + 1,
            status: "Draft",
            signed: [],
            signatures: [],
            updated: todayISO(),
          },
          ...patchIn(s.swms, id, (x) => ({
            ...x,
            status: "Superseded" as const,
          })),
        ],
      }),
      ev(
        "SWMS",
        sw.projectId,
        `started version ${sw.version + 1} of ${sw.title}`,
        `v${sw.version}`,
        `v${sw.version + 1} draft`,
      ),
    );
    return nid;
  },

  addRisk: (i) =>
    act(
      (s) => ({ ...s, risks: [{ ...i, id: `r-${uid()}` }, ...s.risks] }),
      ev(
        "Risks",
        i.projectId,
        `added the risk ${i.hazard}`,
        "Not on register",
        "Open",
      ),
    ),
  updateRisk: (id, patch) => {
    const r = current().risks.find((x) => x.id === id);
    act(
      (s) => ({
        ...s,
        risks: patchIn(s.risks, id, (x) => ({ ...x, ...patch })),
      }),
      ev(
        "Risks",
        r?.projectId ?? ALL,
        `updated the risk ${r?.hazard ?? ""}`.trim(),
        patch.status ? (r?.status ?? "") : "Previous",
        patch.status ?? "Updated",
      ),
    );
  },
  removeRisk: (id) => {
    if (!allowed("delete")) return;
    const r = current().risks.find((x) => x.id === id);
    act(
      (s) => ({ ...s, risks: s.risks.filter((x) => x.id !== id) }),
      ev(
        "Risks",
        r?.projectId ?? ALL,
        `removed the risk ${r?.hazard ?? ""}`.trim(),
        "On register",
        "Removed",
      ),
    );
  },

  addTalk: (i) => {
    const id = `tb-${uid()}`;
    const expected = current()
      .workers.filter((w) => w.projects.includes(i.projectId))
      .map((w) => w.id);
    act(
      (s) => ({
        ...s,
        talks: [{ ...i, id, expected, attended: [] }, ...s.talks],
      }),
      ev(
        i.kind && i.kind !== "Toolbox talk" ? "Meetings" : "Toolbox",
        i.projectId,
        `scheduled the ${(i.kind ?? "Toolbox talk").toLowerCase()} ${i.topic}`,
        "Not scheduled",
        i.date,
      ),
    );
    return id;
  },
  toggleAttendance: (id, workerId) => {
    const s0 = current();
    const t = s0.talks.find((x) => x.id === id);
    const was = t?.attended.includes(workerId) ?? false;
    act(
      (s) => ({
        ...s,
        talks: patchIn(s.talks, id, (x) => ({
          ...x,
          attended: was
            ? x.attended.filter((w) => w !== workerId)
            : [...x.attended, workerId],
        })),
      }),
      ev(
        "Toolbox",
        t?.projectId ?? ALL,
        `${was ? "removed" : "recorded"} ${workerName(s0, workerId)} ${was ? "from" : "at"} ${t?.topic ?? "the talk"}`,
        was ? "Attended" : "Absent",
        was ? "Absent" : "Attended",
      ),
    );
  },
  updateTalk: (id, patch) =>
    update((s) => ({
      ...s,
      talks: patchIn(s.talks, id, (x) => ({ ...x, ...patch })),
    })),
  removeTalk: (id) =>
    update((s) => ({ ...s, talks: s.talks.filter((x) => x.id !== id) })),

  createMeeting: (i) => {
    const s0 = current();
    const tpl = templateForMeeting(s0.formDefs, i.kind, i.templateId);
    const id = `tb-${uid()}`;
    const crew = s0.workers
      .filter((w) => w.projects.includes(i.projectId))
      .map((w) => w.id);
    const project = s0.projects.find((p) => p.id === i.projectId);
    const onSite = crew.filter((w) => project?.onSite.includes(w));
    const now = stamp();
    const talk: Talk = {
      id,
      projectId: i.projectId,
      kind: i.kind,
      topic: i.topic,
      presenter: i.presenter,
      notes: i.notes,
      date: i.startNow ? todayISO() : i.date,
      time: i.startNow ? now.slice(11) : i.time || undefined,
      expected: i.startNow && onSite.length ? onSite : crew,
      attended: [],
      signatures: [],
      sentTo: [],
      answers: {},
      status: i.startNow ? "In progress" : "Scheduled",
      spontaneous: i.startNow || undefined,
      templateId: tpl?.id,
      templateName: tpl?.name,
      ...meetingFormFields(tpl),
      startedAt: i.startNow ? now : undefined,
    };
    act(
      (s) => ({ ...s, talks: [talk, ...s.talks] }),
      ev(
        meetingArea(i.kind),
        i.projectId,
        `${i.startNow ? "started" : "scheduled"} the ${i.kind.toLowerCase()} ${i.topic}`,
        "Not scheduled",
        i.startNow ? "In progress" : i.date,
      ),
    );
    return id;
  },
  startMeeting: (id) => {
    const s0 = current();
    const t = s0.talks.find((x) => x.id === id);
    if (!t || t.status === "In progress" || t.status === "Completed") return;
    const kind = t.kind ?? "Toolbox talk";
    const tpl = templateForMeeting(s0.formDefs, kind, t.templateId);
    const now = stamp();
    act(
      (s) => ({
        ...s,
        talks: patchIn(s.talks, id, (x) => ({
          ...x,
          status: "In progress" as const,
          startedAt: now,
          templateId: x.templateId ?? tpl?.id,
          templateName: x.templateName ?? tpl?.name,
          ...(x.snapshot || x.formSnapshot ? {} : meetingFormFields(tpl)),
          signatures: x.signatures ?? [],
          sentTo: x.sentTo ?? [],
          answers: x.answers ?? {},
        })),
      }),
      ev(meetingArea(kind), t.projectId, `started ${t.topic}`, "Scheduled", "In progress"),
    );
  },
  addAttendee: (id, workerId) =>
    update((s) => ({
      ...s,
      talks: patchIn(s.talks, id, (x) =>
        x.expected.includes(workerId)
          ? x
          : { ...x, expected: [...x.expected, workerId] },
      ),
    })),
  removeAttendee: (id, workerId) =>
    update((s) => ({
      ...s,
      talks: patchIn(s.talks, id, (x) =>
        (x.signatures ?? []).some((g) => g.workerId === workerId)
          ? x
          : {
              ...x,
              expected: x.expected.filter((w) => w !== workerId),
              sentTo: (x.sentTo ?? []).filter((w) => w !== workerId),
            },
      ),
    })),
  signMeeting: (id, workerId, path, mode) => {
    const s0 = current();
    const t = s0.talks.find((x) => x.id === id);
    if (!t || (t.signatures ?? []).some((g) => g.workerId === workerId)) return;
    act(
      (s) => ({
        ...s,
        talks: patchIn(s.talks, id, (x) => ({
          ...x,
          signatures: [
            ...(x.signatures ?? []),
            { workerId, at: stamp(), path, mode },
          ],
          attended: x.attended.includes(workerId)
            ? x.attended
            : [...x.attended, workerId],
          expected: x.expected.includes(workerId)
            ? x.expected
            : [...x.expected, workerId],
        })),
      }),
      ev(
        meetingArea(t.kind ?? "Toolbox talk"),
        t.projectId,
        `${workerName(s0, workerId)} signed ${t.topic}`,
        "Not signed",
        "Signed",
      ),
    );
  },
  sendToProfile: (id, workerId) =>
    update((s) => ({
      ...s,
      talks: patchIn(s.talks, id, (x) => ({
        ...x,
        expected: x.expected.includes(workerId)
          ? x.expected
          : [...x.expected, workerId],
        sentTo: (x.sentTo ?? []).includes(workerId)
          ? (x.sentTo ?? [])
          : [...(x.sentTo ?? []), workerId],
      })),
    })),
  completeMeeting: (id) => {
    const s0 = current();
    const t = s0.talks.find((x) => x.id === id);
    if (!t || t.status === "Completed") return;
    act(
      (s) => ({
        ...s,
        talks: patchIn(s.talks, id, (x) => ({
          ...x,
          status: "Completed" as const,
          completedAt: stamp(),
        })),
      }),
      ev(
        meetingArea(t.kind ?? "Toolbox talk"),
        t.projectId,
        `completed ${t.topic} with ${(t.signatures ?? []).length} signature${(t.signatures ?? []).length === 1 ? "" : "s"}`,
        "In progress",
        "Completed",
      ),
    );
  },
  startInspection: (projectId, kind, inspector) => {
    const id = `in-${uid()}`;
    // the checklist by name, else the built-in list of that name
    const tpl =
      inspectionTemplateNamed(current().formDefs, kind) ??
      (INSPECTION_TEMPLATES[kind] ? fromInspectionList(kind, INSPECTION_TEMPLATES[kind]) : undefined);
    const formSnapshot = tpl ? snapshotOf(tpl) : undefined;
    const items = formSnapshot ? inspectionItemsFromAnswers(formSnapshot, {}) : [];
    act(
      (s) => ({
        ...s,
        inspections: [
          {
            id,
            projectId,
            title: kind,
            kind,
            date: todayISO(),
            inspector,
            items,
            ...(formSnapshot ? { formSnapshot, formAnswers: {} } : {}),
            status: "In progress",
          },
          ...s.inspections,
        ],
      }),
      ev(
        "Inspections",
        projectId,
        `started a ${kind.toLowerCase()}`,
        "Not started",
        "In progress",
      ),
    );
    return id;
  },
  setInspectionAnswers: (id, answers) => {
    const insp = current().inspections.find((x) => x.id === id);
    if (!insp || insp.status === "Complete") return;
    const { snapshot, answers: before } = inspectionForm(insp);
    const failed = newlyFailed(snapshot, before, answers);
    update((s) => {
      let next: Saved = {
        ...s,
        inspections: patchIn(s.inspections, id, (x) => ({ ...x, ...inspectionAnswerPatch(x, answers) })),
      };
      // a failed item always leaves a corrective action behind
      for (const f of failed) next = withFailAction(next, insp, f.label);
      return next;
    });
  },
  completeInspection: (id) => {
    const insp = current().inspections.find((x) => x.id === id);
    act(
      (s) => ({
        ...s,
        inspections: patchIn(s.inspections, id, (x) => ({
          ...x,
          status: "Complete",
        })),
      }),
      ev(
        "Inspections",
        insp?.projectId ?? ALL,
        `completed the ${insp?.title.toLowerCase() ?? "inspection"}`,
        "In progress",
        "Complete",
      ),
    );
  },

  reportIncident: (i) => {
    const id = `inc-${uid()}`;
    act(
      (s) => ({
        ...s,
        incidents: [
          {
            ...i,
            id,
            status: "Reported",
            // a death or an inpatient admission is notifiable the moment it is reported
            notifiable: outcomeIsNotifiable(i.outcome) ? true : null,
            basis: outcomeTest(i.outcome)
              ? [...new Set([...(i.basis ?? []), outcomeTest(i.outcome)!])]
              : i.basis,
            cause: "",
            lostTime: i.lostTime || isLostOutcome(i.outcome) || undefined,
            stepAt: { Reported: todayISO() },
          },
          ...s.incidents,
        ],
      }),
      ev(
        "Incidents",
        i.projectId,
        `reported a ${i.type.toLowerCase()}: ${i.title}`,
        "No report",
        "Reported",
      ),
    );
    return id;
  },
  updateIncident: (id, patch) => {
    const inc = current().incidents.find((x) => x.id === id);
    // lost time follows the outcome, and an incident that is no longer an injury has no outcome
    const next: Partial<Incident> = { ...patch };
    if ("outcome" in patch) next.lostTime = isLostOutcome(patch.outcome);
    // choosing a death or an inpatient admission flags the incident as notifiable
    const test = outcomeTest(patch.outcome);
    if (test) {
      next.notifiable = true;
      next.basis = [...new Set([...(inc?.basis ?? []), test])];
    }
    if (patch.type && !kindOf(patch.type).outcome) {
      next.outcome = undefined;
      next.lostTime = false;
    }
    const fn = (s: Saved): Saved => ({
      ...s,
      incidents: patchIn(s.incidents, id, (x) => ({ ...x, ...next })),
    });
    // the steps that matter to an auditor are logged; typing in a note is not
    const title = inc?.title ?? "an incident";
    let note: { text: string; from: string; to: string } | null = null;
    if (inc && patch.notifiable !== undefined && patch.notifiable !== inc.notifiable)
      note = {
        text: `assessed ${title} as ${patch.notifiable ? "notifiable" : "not notifiable"}`,
        from: inc.notifiable === null ? "Not assessed" : inc.notifiable ? "Notifiable" : "Not notifiable",
        to: patch.notifiable ? "Notifiable" : "Not notifiable",
      };
    else if (inc && patch.notice && !inc.notice)
      note = {
        text: `recorded the notification to the regulator for ${title}`,
        from: "Not notified",
        to: "Notified",
      };
    else if (inc && patch.insurer && !inc.insurer)
      note = {
        text: `recorded the insurer notification for ${title}`,
        from: "Not notified",
        to: "Notified",
      };
    else if (inc && patch.type && patch.type !== inc.type)
      note = {
        text: `reclassified ${title} as ${patch.type.toLowerCase()}`,
        from: inc.type,
        to: patch.type,
      };
    else if (inc && patch.outcome && patch.outcome !== inc.outcome)
      note = {
        text: `recorded the outcome of ${title} as ${patch.outcome.toLowerCase()}${test ? " and flagged it as notifiable" : ""}`,
        from: inc.outcome ?? "Not recorded",
        to: patch.outcome,
      };
    if (note && inc)
      act(fn, ev("Incidents", inc.projectId, note.text, note.from, note.to));
    else update(fn);
  },
  advanceIncident: (id, to) => {
    if (to === "Closed" && !allowed("close")) return;
    const inc = current().incidents.find((x) => x.id === id);
    act(
      (s) => ({
        ...s,
        incidents: patchIn(s.incidents, id, (x) => ({
          ...x,
          status: to,
          stepAt: { ...x.stepAt, [to]: todayISO() },
        })),
      }),
      ev(
        "Incidents",
        inc?.projectId ?? ALL,
        `moved ${inc?.title ?? "an incident"} to ${to}`,
        inc?.status ?? "",
        to,
      ),
    );
  },

  addAction: (i) =>
    act(
      (s) => ({
        ...s,
        actions: [{ ...i, id: `a-${uid()}`, status: "Open" }, ...s.actions],
      }),
      ev(
        "Incidents",
        i.projectId,
        `raised the action ${i.title}`,
        "No action",
        "Open",
      ),
    ),
  toggleAction: (id) => {
    const a = current().actions.find((x) => x.id === id);
    const done = a?.status === "Done";
    // an action that needs a photo stays open until one is attached, wherever it is ticked off from
    const problem = a && !done ? closeProblem(a) : null;
    if (problem) {
      if (typeof window !== "undefined") window.alert(problem);
      return;
    }
    act(
      (s) => ({
        ...s,
        actions: patchIn(s.actions, id, (x) => ({
          ...x,
          status: done ? "Open" : "Done",
          ...(done
            ? { closeNote: undefined, closedBy: undefined, closedAt: undefined }
            : { closedBy: me.name, closedAt: stamp() }),
        })),
      }),
      ev(
        "Incidents",
        a?.projectId ?? ALL,
        `${done ? "reopened" : "completed"} the action ${a?.title ?? ""}`.trim(),
        done ? "Done" : "Open",
        done ? "Open" : "Done",
      ),
    );
  },
  completeAction: (id, note) => {
    const a = current().actions.find((x) => x.id === id);
    if (!a || a.status === "Done") return;
    const problem = closeProblem(a);
    if (problem) {
      if (typeof window !== "undefined") window.alert(problem);
      return;
    }
    act(
      (s) => ({
        ...s,
        actions: patchIn(s.actions, id, (x) => ({
          ...x,
          status: "Done",
          closeNote: note.trim(),
          closedBy: me.name,
          closedAt: stamp(),
        })),
      }),
      ev("Incidents", a.projectId, `completed the action ${a.title}`, "Open", "Done"),
    );
  },
  updateAction: (id, patch) =>
    update((s) => ({
      ...s,
      actions: patchIn(s.actions, id, (x) => ({ ...x, ...patch })),
    })),
  removeAction: (id) =>
    allowed("delete") &&
    update((s) => ({ ...s, actions: s.actions.filter((x) => x.id !== id) })),

  inviteMember: (m) =>
    act(
      (s) => ({
        ...s,
        members: [
          ...s.members,
          { ...m, id: `m-${uid()}`, status: "Invited", lastActive: "Never" },
        ],
      }),
      ev(
        "Settings",
        ALL,
        `invited ${m.name} as ${m.role}`,
        "Not invited",
        "Invited",
      ),
    ),
  assignMember: (memberId, projectId, on) => {
    const s0 = current();
    const m = s0.members.find((x) => x.id === memberId);
    if (!m || !!m.projects?.includes(projectId) === on) return;
    act(
      (s) => ({
        ...s,
        members: patchIn(s.members, memberId, (x) => ({
          ...x,
          projects: on ? [...(x.projects ?? []), projectId] : (x.projects ?? []).filter((p) => p !== projectId),
        })),
      }),
      ev(
        "People",
        projectId,
        `${on ? "assigned" : "removed"} ${m.name} ${on ? "to" : "from"} ${projectName(s0, projectId)}`,
        on ? "Not assigned" : "Assigned",
        on ? "Assigned" : "Not assigned",
      ),
    );
  },
  updateMember: (id, patch) =>
    update((s) => ({
      ...s,
      members: patchIn(s.members, id, (m) => ({ ...m, ...patch })),
    })),
  removeMember: (id) =>
    update((s) => ({ ...s, members: s.members.filter((m) => m.id !== id) })),
  updateCompany: (patch) =>
    update((s) => ({
      ...s,
      settings: { ...s.settings, company: { ...s.settings.company, ...patch } },
    })),
  setAlerts: (patch) =>
    update((s) => ({ ...s, settings: { ...s.settings, alerts: { ...s.settings.alerts, ...patch } } })),
  setNotify: (patch) =>
    update((s) => ({
      ...s,
      settings: { ...s.settings, notify: { ...s.settings.notify, ...patch } },
    })),
  setWarnDays: (n) =>
    update((s) => ({ ...s, settings: { ...s.settings, warnDays: n } })),
  saveRequirement: (r) => {
    const id = r.id ?? `rq-${uid()}`;
    const have = current().settings.requirements?.find((x) => x.id === id);
    const next: Requirement = {
      ...r,
      id,
      label: r.label.trim(),
      note: r.note.trim(),
      addedBy: have?.addedBy ?? me.name,
      addedAt: have?.addedAt ?? stamp(),
    };
    act(
      (s) => ({
        ...s,
        settings: {
          ...s.settings,
          requirements: have
            ? (s.settings.requirements ?? []).map((x) => (x.id === id ? next : x))
            : [...(s.settings.requirements ?? []), next],
        },
      }),
      ev(
        "Settings",
        ALL,
        `${have ? "changed" : "added"} the ${r.subject} requirement "${next.label}"`,
        have ? "Changed" : "None",
        have ? "Updated" : "Required",
      ),
    );
    return id;
  },
  removeRequirement: (id) => {
    const x = current().settings.requirements?.find((r) => r.id === id);
    if (!x) return;
    act(
      (s) => ({
        ...s,
        settings: { ...s.settings, requirements: (s.settings.requirements ?? []).filter((r) => r.id !== id) },
      }),
      ev("Settings", ALL, `removed the ${x.subject} requirement "${x.label}"`, "Required", "Removed"),
    );
  },
  saveSignature: (key, path) =>
    update((s) => {
      const next = { ...(s.settings.signatures ?? {}) };
      if (path) next[key] = path;
      else delete next[key];
      return { ...s, settings: { ...s.settings, signatures: next } };
    }),

  addPermit: (i) => {
    const id = `pm-${uid()}`;
    act(
      (s) => ({
        ...s,
        permits: [
          {
            ...i,
            id,
            status: "Requested",
            approver: "",
            checks: PERMIT_CHECKS[i.kind].map((text, n) => ({
              id: `c${n}`,
              text,
              done: false,
            })),
          },
          ...s.permits,
        ],
      }),
      ev(
        "Permits",
        i.projectId,
        `requested a ${i.kind.toLowerCase()} permit: ${i.title}`,
        "No permit",
        "Requested",
      ),
    );
    return id;
  },
  toggleCheck: (id, checkId) =>
    update((s) => ({
      ...s,
      permits: patchIn(s.permits, id, (x) => ({
        ...x,
        checks: x.checks.map((c) =>
          c.id === checkId ? { ...c, done: !c.done } : c,
        ),
      })),
    })),
  setPermitStatus: (id, status) => {
    if ((status === "Approved" || status === "Closed") && !allowed("approve")) return;
    const x = current().permits.find((p) => p.id === id);
    act(
      (s) => ({
        ...s,
        permits: patchIn(s.permits, id, (p) => ({
          ...p,
          status,
          approver: status === "Approved" ? me.name : p.approver,
          approvedAt: status === "Approved" ? stamp() : p.approvedAt,
        })),
      }),
      ev(
        "Permits",
        x?.projectId ?? ALL,
        `${status === "Approved" ? "approved" : status === "Closed" ? "closed out" : status === "Cancelled" ? "cancelled" : "updated"} the permit ${x?.title ?? ""}`.trim(),
        x?.status ?? "",
        status,
      ),
    );
  },

  closePermit: (id, c) => {
    if (!allowed("approve")) return;
    const x = current().permits.find((p) => p.id === id);
    act(
      (s) => ({
        ...s,
        permits: patchIn(s.permits, id, (p) => ({
          ...p,
          status: "Closed",
          closeOut: { ...c, at: stamp(), by: me.name },
        })),
      }),
      ev("Permits", x?.projectId ?? ALL, `closed out the permit ${x?.title ?? ""}`.trim(), x?.status ?? "", "Closed"),
    );
  },

  addPlant: (i) =>
    act(
      (s) => ({
        ...s,
        plant: [
          {
            ...i,
            id: `pl-${uid()}`,
            lastService: todayISO(),
            lastPrestart: null,
            status: "In service",
            defect: "",
          },
          ...s.plant,
        ],
      }),
      ev(
        "Plant",
        i.projectId,
        `added ${i.name} to the plant register`,
        "Not registered",
        "In service",
      ),
    ),
  logPrestart: (id) => {
    const x = current().plant.find((p) => p.id === id);
    if (x && plantApproval(x) !== "Approved") return;
    act(
      (s) => ({
        ...s,
        plant: patchIn(s.plant, id, (p) => ({
          ...p,
          lastPrestart: todayISO(),
        })),
      }),
      ev(
        "Plant",
        x?.projectId ?? ALL,
        `completed the pre-start for ${x?.name ?? "plant"}`,
        "Not checked",
        "Checked",
      ),
    );
  },
  submitPlant: (i) => {
    const s0 = current();
    const id = `pl-${uid()}`;
    const sub = s0.subs.find((x) => x.id === i.ownerId);
    const owner = i.ownerId === "own" || !sub ? "Owned" : sub.name;
    const acct = s0.settings.account;
    const by =
      acct === "subcontractor" && sub ? sub.contact || sub.name : me.name;
    const t = plantTypeByKey(i.typeKey);
    act(
      (s) => ({
        ...s,
        plant: [
          {
            id,
            projectId: i.projectId,
            name: i.name,
            kind: t?.label ?? i.typeKey,
            typeKey: i.typeKey,
            serial: i.serial,
            owner,
            ownerId: i.ownerId,
            capacityT: i.capacityT,
            flags: i.flags,
          regoPlate: i.regoPlate,
            operatorMode: i.operatorMode,
            meter: i.meter ? { ...i.meter, readAt: todayISO() } : undefined,
            serviceReading: i.serviceReading ?? undefined,
            maintenance: i.maintenance,
            photo: i.photo,
            lastService: i.lastService,
            nextService: i.nextService,
            tagDue: i.tagDue,
            lastPrestart: null,
            status: "Off site" as const,
            defect: "",
            onboarding: {
              status: "Submitted" as const,
              ownerId: i.ownerId,
              submittedAt: stamp(),
              submittedBy: by,
              operator: OPERATOR_LABEL[i.operatorMode],
              onSiteFrom: i.onSiteFrom,
              docs: i.docs.map(
                (d, n): PlantDoc => ({
                  id: `d${n + 1}`,
                  key: d.key,
                  later: d.later,
                  kind: d.kind,
                  expires: d.expires,
                  files: d.files,
                  verified: false,
                }),
              ),
              inspection: newPlantChecks(i.typeKey),
            },
          },
          ...s.plant,
        ],
      }),
      ev(
        "Plant",
        i.projectId,
        `put ${i.name} forward for ${projectName(s0, i.projectId)}`,
        "Not on site",
        "Submitted",
      ),
    );
    return id;
  },
  resubmitPlant: (id, i) => {
    const s0 = current();
    const x = s0.plant.find((p) => p.id === id);
    if (!x?.onboarding) return;
    const t = plantTypeByKey(i.typeKey);
    act(
      (s) => ({
        ...s,
        plant: patchIn(s.plant, id, (p) => ({
          ...p,
          projectId: i.projectId,
          name: i.name,
          kind: t?.label ?? i.typeKey,
          typeKey: i.typeKey,
          serial: i.serial,
          capacityT: i.capacityT,
          flags: i.flags,
          regoPlate: i.regoPlate,
          operatorMode: i.operatorMode,
          meter: i.meter ? { ...i.meter, readAt: todayISO() } : undefined,
          serviceReading: i.serviceReading ?? undefined,
          maintenance: i.maintenance,
          photo: i.photo,
          lastService: i.lastService,
          nextService: i.nextService,
          tagDue: i.tagDue,
          status: "Off site" as const,
          onboarding: {
            ...p.onboarding!,
            status: "Submitted" as const,
            submittedAt: stamp(),
            operator: OPERATOR_LABEL[i.operatorMode],
            onSiteFrom: i.onSiteFrom,
            docs: i.docs.map(
              (d, n): PlantDoc => ({
                id: `d${n + 1}`,
                key: d.key,
                later: d.later,
                kind: d.kind,
                expires: d.expires,
                files: d.files,
                verified: false,
              }),
            ),
            inspection: newPlantChecks(i.typeKey),
            inspectedBy: undefined,
            inspectedAt: undefined,
            decidedAt: undefined,
            decidedBy: undefined,
            note: undefined,
            conditions: undefined,
          },
        })),
      }),
      ev(
        "Plant",
        i.projectId,
        `resubmitted ${i.name} for ${projectName(s0, i.projectId)}`,
        "Declined",
        "Submitted",
      ),
    );
  },
  completePlant: (id, i) => {
    const s0 = current();
    const x = s0.plant.find((p) => p.id === id);
    // only for older records that were added before onboarding existed
    if (!x || x.onboarding) return;
    const sub = s0.subs.find((c) => c.id === i.ownerId);
    const keepOwner =
      !!x.owner &&
      x.owner !== "Owned" &&
      !s0.subs.some((c) => x.owner.toLowerCase().includes(c.name.toLowerCase()));
    const t = plantTypeByKey(i.typeKey);
    act(
      (s) => ({
        ...s,
        plant: patchIn(s.plant, id, (p) => ({
          ...p,
          name: i.name,
          kind: t?.label ?? i.typeKey,
          typeKey: i.typeKey,
          serial: i.serial,
          // keep a label such as "Hired, Skyline Cranes" when the owner is not a subcontractor here
          owner: sub ? sub.name : keepOwner ? p.owner : "Owned",
          ownerId: i.ownerId,
          capacityT: i.capacityT,
          flags: i.flags,
          regoPlate: i.regoPlate,
          operatorMode: i.operatorMode,
          meter: i.meter ? { ...i.meter, readAt: todayISO() } : undefined,
          serviceReading: i.serviceReading ?? undefined,
          maintenance: i.maintenance,
          photo: i.photo,
          lastService: i.lastService,
          nextService: i.nextService,
          tagDue: i.tagDue,
          // it is already on site, so its status, defect and pre-starts stay as they are
          onboarding: {
            status: "Approved" as const,
            ownerId: i.ownerId,
            submittedAt: stamp(),
            submittedBy: me.name,
            operator: OPERATOR_LABEL[i.operatorMode],
            onSiteFrom: i.onSiteFrom,
            docs: i.docs.map(
              (d, n): PlantDoc => ({
                id: `d${n + 1}`,
                key: d.key,
                later: d.later,
                kind: d.kind,
                expires: d.expires,
                files: d.files,
                // the site staff check each one from the plant profile
                verified: false,
              }),
            ),
            inspection: [],
            decidedAt: stamp(),
            decidedBy: me.name,
          },
        })),
      }),
      ev(
        "Plant",
        x.projectId,
        `completed the details for ${i.name}`,
        "Details missing",
        "Details complete",
      ),
    );
  },
  withdrawPlant: (id) => {
    const x = current().plant.find((p) => p.id === id);
    if (!x?.onboarding || x.onboarding.status !== "Submitted") return;
    act(
      (s) => ({
        ...s,
        plant: patchIn(s.plant, id, (p) => ({
          ...p,
          onboarding: { ...p.onboarding!, status: "Withdrawn" as const },
        })),
      }),
      ev("Plant", x.projectId, `withdrew ${x.name}`, "Submitted", "Withdrawn"),
    );
  },
  verifyPlantDoc: (id, docId, verified) =>
    update((s) => ({
      ...s,
      plant: patchIn(s.plant, id, (p) =>
        p.onboarding
          ? {
              ...p,
              onboarding: {
                ...p.onboarding,
                // a document with no file cannot be verified
                docs: p.onboarding.docs.map((d) =>
                  d.id === docId && (!verified || d.files?.length)
                    ? { ...d, verified }
                    : d,
                ),
              },
            }
          : p,
      ),
    })),
  setPlantCheck: (id, checkId, result, note) =>
    update((s) => ({
      ...s,
      plant: patchIn(s.plant, id, (p) =>
        p.onboarding
          ? {
              ...p,
              onboarding: {
                ...p.onboarding,
                inspection: p.onboarding.inspection.map((c) =>
                  c.id === checkId
                    ? { ...c, result, note: note ?? c.note }
                    : c,
                ),
                inspectedBy: me.name,
                inspectedAt: stamp(),
              },
            }
          : p,
      ),
    })),
  decidePlant: (id, decision, note) => {
    const s0 = current();
    const x = s0.plant.find((p) => p.id === id);
    if (!x?.onboarding || x.onboarding.status !== "Submitted") return;
    if (
      decision === "Approved" &&
      plantBlockers(x.onboarding, {
        photo: !!x.photo?.length,
        pl: contractorPl(s0.subs.find((c) => c.id === x.ownerId)),
        extra: requirementsFor(s0.settings.requirements, "plant", x.projectId, ownerKind(x.ownerId)),
      }).length
    )
      return;
    act(
      (s) => ({
        ...s,
        plant: patchIn(s.plant, id, (p) => ({
          ...p,
          status: decision === "Approved" ? ("In service" as const) : ("Off site" as const),
          onboarding: {
            ...p.onboarding!,
            status: decision,
            decidedAt: stamp(),
            decidedBy: me.name,
            conditions:
              decision === "Approved" ? note?.trim() || undefined : undefined,
            note: decision === "Declined" ? note?.trim() || undefined : undefined,
          },
        })),
      }),
      ev(
        "Plant",
        x.projectId,
        `${decision === "Approved" ? "approved" : "declined"} ${x.name} for ${projectName(s0, x.projectId)}`,
        "Submitted",
        decision,
      ),
    );
  },
  addPlantRequirementDoc: (id, requirementId, input) => {
    const s0 = current();
    const x = s0.plant.find((p) => p.id === id);
    const req = s0.settings.requirements?.find((r) => r.id === requirementId && r.subject === "plant");
    if (!x?.onboarding || !req || !input.files.length) return false;
    if (req.needsExpiry && !input.expires) return false;
    act(
      (s) => ({
        ...s,
        plant: patchIn(s.plant, id, (p) =>
          p.onboarding
            ? {
                ...p,
                onboarding: {
                  ...p.onboarding,
                  docs: withRequirementDoc(p.onboarding.docs, req, { expires: input.expires, files: input.files }, () => uid()),
                },
              }
            : p,
        ),
      }),
      ev("Plant", x.projectId, `added ${req.label} for ${x.name}`, "Missing", "Waiting to be checked"),
    );
    return true;
  },
  setPlantDocFiles: (id, docId, files) =>
    update((s) => ({
      ...s,
      plant: patchIn(s.plant, id, (p) =>
        p.onboarding
          ? {
              ...p,
              onboarding: {
                ...p.onboarding,
                docs: p.onboarding.docs.map((d) =>
                  d.id === docId
                    ? { ...d, files, verified: files.length ? d.verified : false }
                    : d,
                ),
              },
            }
          : p,
      ),
    })),
  renewPlantDoc: (id, docId, expires, files) =>
    update((s) => ({
      ...s,
      plant: patchIn(s.plant, id, (p) =>
        p.onboarding && files.length
          ? {
              ...p,
              onboarding: {
                ...p.onboarding,
                // a renewed document is checked again by the site staff
                docs: p.onboarding.docs.map((d) =>
                  d.id === docId ? { ...d, expires, files, verified: false } : d,
                ),
              },
            }
          : p,
      ),
    })),
  setPlantRego: (id, plate) =>
    update((s) => ({
      ...s,
      plant: patchIn(s.plant, id, (p) =>
        plate.trim() ? { ...p, regoPlate: plate.trim().toUpperCase() } : p,
      ),
    })),
  requestPlantMove: (id, i) => {
    const s0 = current();
    const x = s0.plant.find((p) => p.id === id);
    const to = s0.projects.find((p) => p.id === i.toProjectId);
    // off-site plant may come back to the site it left, and is checked on arrival like any other move
    if (!x || !to || to.closedAt || !i.onSiteFrom) return;
    if (x.projectId === to.id && x.status !== "Off site") return;
    const sub = s0.subs.find((c) => c.id === x.ownerId);
    if (
      plantMoveBlockers(x, {
        pl: contractorPl(sub),
        extra: requirementsFor(s0.settings.requirements, "plant", to.id, ownerKind(x.ownerId)),
      }).length
    )
      return;
    // contractor plant can only go where the contractor is allocated and approved
    if (
      sub &&
      (!sub.projects.includes(to.id) ||
        !siteOnboardingOk(s0.siteOnboardings, sub.id, to.id))
    )
      return;
    const acct = s0.settings.account;
    const by =
      acct === "subcontractor" && sub ? sub.contact || sub.name : me.name;
    act(
      (s) => ({
        ...s,
        plant: patchIn(s.plant, id, (p) => ({
          ...p,
          move: {
            id: `mv-${uid()}`,
            fromProjectId: p.projectId,
            toProjectId: to.id,
            status: "Requested" as const,
            requestedAt: stamp(),
            requestedBy: by,
            onSiteFrom: i.onSiteFrom,
            inspection: newPlantChecks(p.typeKey),
          },
        })),
      }),
      ev(
        "Plant",
        to.id,
        `asked to move ${x.name} from ${projectName(s0, x.projectId)} to ${to.name}`,
        "On site",
        "Move requested",
      ),
    );
  },
  cancelPlantMove: (id) => {
    const x = current().plant.find((p) => p.id === id);
    if (x?.move?.status !== "Requested") return;
    act(
      (s) => ({
        ...s,
        plant: patchIn(s.plant, id, (p) => ({
          ...p,
          move: { ...p.move!, status: "Cancelled" as const },
        })),
      }),
      ev(
        "Plant",
        x.move.toProjectId,
        `cancelled the move of ${x.name}`,
        "Move requested",
        "Cancelled",
      ),
    );
  },
  setMoveCheck: (id, checkId, result, note) =>
    update((s) => ({
      ...s,
      plant: patchIn(s.plant, id, (p) =>
        p.move?.status === "Requested"
          ? {
              ...p,
              move: {
                ...p.move,
                inspection: p.move.inspection.map((c) =>
                  c.id === checkId
                    ? { ...c, result, note: note ?? c.note }
                    : c,
                ),
                inspectedBy: me.name,
                inspectedAt: stamp(),
              },
            }
          : p,
      ),
    })),
  decidePlantMove: (id, decision, note) => {
    const s0 = current();
    const x = s0.plant.find((p) => p.id === id);
    const m = x?.move;
    if (!x || !m || m.status !== "Requested") return;
    if (
      decision === "Approved" &&
      plantMoveApprovalBlockers(x, {
        pl: contractorPl(s0.subs.find((c) => c.id === x.ownerId)),
        extra: requirementsFor(s0.settings.requirements, "plant", m.toProjectId, ownerKind(x.ownerId)),
      }).length
    )
      return;
    const text = note?.trim() || undefined;
    const e1 = ev(
      "Plant",
      m.toProjectId,
      decision === "Approved"
        ? `approved ${x.name} for ${projectName(s0, m.toProjectId)}, moved from ${projectName(s0, m.fromProjectId)}`
        : `declined the move of ${x.name} to ${projectName(s0, m.toProjectId)}`,
      "Move requested",
      decision,
    );
    const e2 =
      decision === "Approved"
        ? ev(
            "Plant",
            m.fromProjectId,
            `${x.name} moved to ${projectName(s0, m.toProjectId)}`,
            "On site",
            "Moved",
          )
        : null;
    update((s0b) => {
      const s = {
        ...s0b,
        plant: patchIn(s0b.plant, id, (p) => {
          const mv = p.move!;
          const done = {
            ...mv,
            status: decision,
            decidedAt: stamp(),
            decidedBy: me.name,
            conditions: decision === "Approved" ? text : undefined,
            note: decision === "Declined" ? text : undefined,
          };
          if (decision === "Declined") return { ...p, move: done };
          return {
            ...p,
            projectId: mv.toProjectId,
            status:
              p.status === "Out of service"
                ? p.status
                : ("In service" as const),
            // operators are chosen again from the people inducted to the new site
            operators: (p.operators ?? []).filter((w) =>
              s0b.workers
                .find((k) => k.id === w)
                ?.inducted.includes(mv.toProjectId),
            ),
            onboarding: {
              ...p.onboarding!,
              onSiteFrom: mv.onSiteFrom,
              inspection: mv.inspection,
              inspectedBy: mv.inspectedBy,
              inspectedAt: mv.inspectedAt,
              conditions: text,
              decidedAt: done.decidedAt,
              decidedBy: done.decidedBy,
              // commissioning is done again for each install
              docs: p.onboarding!.docs.map((d) =>
                d.later ? { ...d, files: [], verified: false } : d,
              ),
            },
            move: done,
            moves: [
              ...(p.moves ?? []),
              {
                at: done.decidedAt,
                fromProjectId: mv.fromProjectId,
                toProjectId: mv.toProjectId,
                approvedBy: me.name,
              },
            ],
          };
        }),
      };
      return {
        ...s,
        audit: e2 ? [e1, e2, ...s.audit] : [e1, ...s.audit],
      };
    });
  },
  setPlantOperator: (id, workerId, on) =>
    update((s) => ({
      ...s,
      plant: patchIn(s.plant, id, (p) => {
        const cur = p.operators ?? [];
        return {
          ...p,
          operators: on
            ? cur.includes(workerId)
              ? cur
              : [...cur, workerId]
            : cur.filter((w) => w !== workerId),
        };
      }),
    })),
  logPlantPrestart: (id, i) => {
    const s0 = current();
    const x = s0.plant.find((p) => p.id === id);
    if (!x || plantApproval(x) !== "Approved" || x.status !== "In service") return;
    if (!plantCommissioned(x)) return;
    const w = s0.workers.find((y) => y.id === i.operatorId);
    if (!w || !w.inducted.includes(x.projectId) || !operatorCheck(w, x).ok) return;
    if (x.typeKey && !(x.operators ?? []).includes(i.operatorId)) return;
    if (x.meter && (i.reading === null || i.reading < x.meter.reading)) return;
    const fails = i.checks.filter((c) => c.result === "fail").map((c) => c.text);
    const failed = fails.length > 0;
    const defect = failed ? i.note.trim() || fails.join("; ") : "";
    act(
      (s) => ({
        ...s,
        plant: patchIn(s.plant, id, (p) => ({
          ...p,
          lastPrestart: todayISO(),
          meter:
            p.meter && i.reading !== null
              ? { ...p.meter, reading: i.reading, readAt: todayISO() }
              : p.meter,
          status: failed ? ("Out of service" as const) : p.status,
          defect: failed ? defect : p.defect,
          prestarts: [
            {
              at: stamp(),
              operatorId: i.operatorId,
              reading: i.reading,
              result: failed ? ("fail" as const) : ("pass" as const),
              note: i.note.trim(),
              files: i.files,
            },
            ...(p.prestarts ?? []),
          ].slice(0, 30),
        })),
      }),
      ev(
        "Plant",
        x.projectId,
        `${failed ? "failed" : "completed"} the pre-start for ${x.name}, operated by ${w.name}`,
        "Not checked",
        failed ? "Defect found" : "Checked",
      ),
    );
  },
  recordPlantCare: (id, kind, i) => {
    const x = current().plant.find((p) => p.id === id);
    if (!x) return;
    const careFiles = i.files?.length ? [{ at: todayISO(), kind, files: i.files }, ...(x.careFiles ?? [])].slice(0, 30) : x.careFiles;
    act(
      (s) => ({
        ...s,
        plant: patchIn(s.plant, id, (p) => {
          const meter =
            p.meter && i.readingNow !== null
              ? {
                  ...p.meter,
                  reading: Math.max(p.meter.reading, i.readingNow),
                  readAt: todayISO(),
                }
              : p.meter;
          if (kind === "service")
            return {
              ...p,
              careFiles,
              meter,
              lastService: todayISO(),
              nextService: i.nextDate,
              serviceReading:
                p.meter && i.readingNow !== null && i.nextReading !== null
                  ? { last: i.readingNow, next: i.nextReading }
                  : p.serviceReading,
            };
          return {
            ...p,
            careFiles,
            meter,
            maintenance: {
              last: todayISO(),
              next: i.nextDate,
              lastReading: i.readingNow ?? p.maintenance?.lastReading,
              nextReading: i.nextReading ?? p.maintenance?.nextReading,
            },
          };
        }),
      }),
      ev(
        "Plant",
        x.projectId,
        `recorded ${kind === "service" ? "a service" : "maintenance"} for ${x.name}`,
        kind === "service" ? x.lastService : (x.maintenance?.last ?? "Not recorded"),
        todayISO(),
      ),
    );
  },
  logService: (id, nextService) => {
    const x = current().plant.find((p) => p.id === id);
    act(
      (s) => ({
        ...s,
        plant: patchIn(s.plant, id, (p) => ({
          ...p,
          lastService: todayISO(),
          nextService,
        })),
      }),
      ev(
        "Plant",
        x?.projectId ?? ALL,
        `recorded a service for ${x?.name ?? "plant"}`,
        x?.lastService ?? "",
        todayISO(),
      ),
    );
  },
  setPlantStatus: (id, status, defect) => {
    const x = current().plant.find((p) => p.id === id);
    act(
      (s) => ({
        ...s,
        plant: patchIn(s.plant, id, (p) => ({
          ...p,
          status,
          defect: status === "Out of service" ? (defect ?? p.defect) : "",
        })),
      }),
      ev(
        "Plant",
        x?.projectId ?? ALL,
        `moved ${x?.name ?? "plant"} to ${status.toLowerCase()}`,
        x?.status ?? "",
        status,
      ),
    );
  },
  tagPlant: (id, nextDue) => {
    const x = current().plant.find((p) => p.id === id);
    act(
      (s) => ({
        ...s,
        plant: patchIn(s.plant, id, (p) => ({ ...p, tagDue: nextDue })),
      }),
      ev(
        "Plant",
        x?.projectId ?? ALL,
        `recorded test and tag for ${x?.name ?? "plant"}`,
        x?.tagDue ?? "Not tagged",
        nextDue,
      ),
    );
  },

  startSiteOnboarding: (subId, projectId) => {
    const existing = current().siteOnboardings.find(
      (o) => o.subId === subId && o.projectId === projectId,
    );
    if (existing) return existing.id;
    const id = `so-${uid()}`;
    update((s) => ({
      ...s,
      siteOnboardings: [
        newSiteOnboarding(id, subId, projectId, stamp()),
        ...s.siteOnboardings,
      ],
    }));
    return id;
  },
  saveSiteOnboarding: (id, patch) =>
    update((s) => ({
      ...s,
      siteOnboardings: s.siteOnboardings.map((o) =>
        o.id === id && (o.status === "Draft" || o.status === "Declined")
          ? { ...o, ...patch }
          : o,
      ),
    })),
  submitSiteOnboarding: (id) => {
    const s0 = current();
    const o = s0.siteOnboardings.find((x) => x.id === id);
    if (!o || (o.status !== "Draft" && o.status !== "Declined")) return;
    if (siteOnboardingProblems(o).length) return;
    const sub = s0.subs.find((x) => x.id === o.subId);
    act(
      (s) => ({
        ...s,
        siteOnboardings: s.siteOnboardings.map((x) =>
          x.id === id
            ? {
                ...x,
                status: "Submitted" as const,
                submittedAt: stamp(),
                submittedBy: sub?.contact || sub?.name || "Subcontractor",
                decidedAt: undefined,
                decidedBy: undefined,
                note: undefined,
                // a fresh review each time it is sent
                swms: x.swms.map((i) => ({ ...i, verified: false })),
                chemicals: x.chemicals.map((i) => ({ ...i, verified: false })),
              }
            : x,
        ),
      }),
      ev(
        "Chemicals",
        o.projectId,
        `submitted its SWMS and SDS for ${projectName(s0, o.projectId)}`,
        o.status,
        "Submitted",
      ),
    );
  },
  verifySiteItem: (id, list, itemId, verified) =>
    update((s) => ({
      ...s,
      siteOnboardings: s.siteOnboardings.map((o) =>
        o.id === id && o.status === "Submitted"
          ? {
              ...o,
              [list]: (o[list] as { id: string; verified: boolean }[]).map(
                (i) => (i.id === itemId ? { ...i, verified } : i),
              ),
            }
          : o,
      ),
    })),
  decideSiteOnboarding: (id, decision, note) => {
    const s0 = current();
    const o = s0.siteOnboardings.find((x) => x.id === id);
    if (!o || o.status !== "Submitted") return;
    const sub = s0.subs.find((x) => x.id === o.subId);
    if (
      decision === "Approved" &&
      (siteOnboardingBlockers(o).length ||
        (sub && subRequirementBlockers(requirementsFor(s0.settings.requirements, "subcontractor", o.projectId), sub).length))
    )
      return;
    act(
      (s) => ({
        ...s,
        siteOnboardings: s.siteOnboardings.map((x) =>
          x.id === id
            ? {
                ...x,
                status: decision,
                decidedAt: stamp(),
                decidedBy: me.name,
                note: decision === "Declined" ? note?.trim() || undefined : undefined,
              }
            : x,
        ),
        // approved chemicals go onto the builder's register for this project
        chemicals:
          decision === "Approved"
            ? [
                ...o.chemicals.map((c) => ({
                  id: `ch-${uid()}`,
                  projectId: o.projectId,
                  name: c.name,
                  supplier: c.supplier,
                  hazard: c.hazard,
                  quantity: c.quantity,
                  location: c.location,
                  hasSds: true,
                  sdsDate: c.sdsDate,
                  dg: c.dg,
                  controls: `Brought by ${sub?.name ?? "a subcontractor"}. Follow the safety data sheet and the subcontractor's SWMS.`,
                  status: "In use" as const,
                  files: c.files,
                  ownerId: o.subId,
                })),
                ...s.chemicals,
              ]
            : s.chemicals,
      }),
      ev(
        "Chemicals",
        o.projectId,
        `${decision === "Approved" ? "approved" : "declined"} ${sub?.name ?? "the subcontractor"}'s site onboarding for ${projectName(s0, o.projectId)}`,
        "Submitted",
        decision,
      ),
    );
  },
  addChemical: (i) => {
    const id = `ch-${uid()}`;
    act(
      (s) => ({
        ...s,
        chemicals: [
          {
            ...i,
            id,
            status: "In use" as const,
            onboarding: {
              status: "Submitted" as const,
              submittedAt: stamp(),
              submittedBy: me.name,
              verified: false,
            },
          },
          ...s.chemicals,
        ],
      }),
      ev(
        "Chemicals",
        i.projectId,
        `put ${i.name} forward for the chemicals register`,
        "Not registered",
        "Submitted",
      ),
    );
    return id;
  },
  resubmitChemical: (id, i) => {
    const x = current().chemicals.find((c) => c.id === id);
    if (x?.onboarding?.status !== "Declined") return;
    act(
      (s) => ({
        ...s,
        chemicals: patchIn(s.chemicals, id, (c) => ({
          ...c,
          ...i,
          status: "In use" as const,
          onboarding: {
            status: "Submitted" as const,
            submittedAt: stamp(),
            submittedBy: me.name,
            verified: false,
          },
        })),
      }),
      ev(
        "Chemicals",
        i.projectId,
        `put ${i.name} forward again for the chemicals register`,
        "Declined",
        "Submitted",
      ),
    );
  },
  verifyChemical: (id, verified) =>
    update((s) => ({
      ...s,
      chemicals: patchIn(s.chemicals, id, (c) =>
        c.onboarding?.status === "Submitted" && c.files?.length
          ? { ...c, onboarding: { ...c.onboarding, verified } }
          : c,
      ),
    })),
  decideChemical: (id, decision, note) => {
    const x = current().chemicals.find((c) => c.id === id);
    if (!x?.onboarding || x.onboarding.status !== "Submitted") return;
    if (decision === "Approved" && (!x.onboarding.verified || !x.files?.length))
      return;
    act(
      (s) => ({
        ...s,
        chemicals: patchIn(s.chemicals, id, (c) => ({
          ...c,
          onboarding: {
            ...c.onboarding!,
            status: decision,
            decidedAt: stamp(),
            decidedBy: me.name,
            note: decision === "Declined" ? note?.trim() || undefined : undefined,
          },
        })),
      }),
      ev(
        "Chemicals",
        x.projectId,
        `${decision === "Approved" ? "approved" : "declined"} ${x.name} for the chemicals register`,
        "Submitted",
        decision,
      ),
    );
  },
  updateChemical: (id, patch) => {
    const x = current().chemicals.find((c) => c.id === id);
    act(
      (s) => ({
        ...s,
        chemicals: patchIn(s.chemicals, id, (c) => ({ ...c, ...patch })),
      }),
      ev(
        "Chemicals",
        x?.projectId ?? ALL,
        `updated ${x?.name ?? "a chemical"}`,
        patch.status ? (x?.status ?? "") : "Previous",
        patch.status ?? (patch.hasSds ? "SDS on file" : "Updated"),
      ),
    );
  },

  addDrill: (i) =>
    act(
      (s) => ({ ...s, drills: [{ ...i, id: `dr-${uid()}` }, ...s.drills] }),
      ev(
        "Emergency",
        i.projectId,
        `recorded an ${i.kind.toLowerCase()}`,
        "Not recorded",
        i.date,
      ),
    ),
  updateEmergency: (projectId, patch) =>
    act(
      (s) => ({
        ...s,
        projects: patchIn(s.projects, projectId, (p) => ({ ...p, ...patch })),
      }),
      ev(
        "Emergency",
        projectId,
        "updated the emergency details",
        "Previous",
        "Updated",
      ),
    ),
  setHours: (projectId, hours) =>
    update((s) => ({
      ...s,
      projects: patchIn(s.projects, projectId, (p) => ({ ...p, hours })),
    })),

  signInVisitor: (i) => {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    act(
      (s) => ({
        ...s,
        visitors: [
          {
            ...i,
            id: `v-${uid()}`,
            inAt: `${todayISO()} ${hhmm}`,
            outAt: null,
          },
          ...s.visitors,
        ],
      }),
      ev(
        "Visitors",
        i.projectId,
        `signed in the visitor ${i.name}`,
        "Off site",
        "On site",
      ),
    );
  },
  signOutVisitor: (id) => {
    const x = current().visitors.find((v) => v.id === id);
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    act(
      (s) => ({
        ...s,
        visitors: patchIn(s.visitors, id, (v) => ({
          ...v,
          outAt: `${todayISO()} ${hhmm}`,
        })),
      }),
      ev(
        "Visitors",
        x?.projectId ?? ALL,
        `signed out the visitor ${x?.name ?? ""}`.trim(),
        "On site",
        "Off site",
      ),
    );
  },

  add: (k, rec, e) => {
    const id = `${k.slice(0, 2)}-${uid()}`;
    act(
      (s) => ({
        ...s,
        [k]: [{ ...rec, id }, ...(s[k] as { id: string }[])],
      }),
      ev(e.area, e.projectId, e.act, e.from ?? "Not on record", e.to),
    );
    return id;
  },
  patch: (k, id, p, e) => {
    const apply = (s: Saved) => ({
      ...s,
      [k]: patchIn(s[k] as { id: string }[], id, (x) => ({ ...x, ...p })),
    });
    if (e)
      act(apply, ev(e.area, e.projectId, e.act, e.from ?? "Previous", e.to));
    else update(apply);
  },
  remove: (k, id, e) => {
    const apply = (s: Saved) => ({
      ...s,
      [k]: (s[k] as { id: string }[]).filter((x) => x.id !== id),
    });
    if (e)
      act(apply, ev(e.area, e.projectId, e.act, e.from ?? "On record", e.to));
    else update(apply);
  },
  saveFormDef: (d, what) => {
    if (!canManageForms(current())) return;
    act((s) => {
      const has = s.formDefs.some((x) => x.id === d.id);
      let formDefs = has ? patchIn(s.formDefs, d.id, () => d) : [d, ...s.formDefs];
      // only one default meeting template per kind
      if (d.isDefault && d.status === "published" && isMeetingPurpose(d.purpose)) formDefs = withDefault(formDefs, d.id);
      // schedules find a checklist by its name, so a rename moves them with it
      const before = s.formDefs.find((x) => x.id === d.id);
      const renamed = d.purpose === "inspection" && before?.status === "published" && d.status === "published" && before.name !== d.name;
      const next = syncForms(s, formDefs);
      return renamed ? { ...next, schedules: next.schedules.map((x) => (x.kind === before.name ? { ...x, kind: d.name } : x)) } : next;
    }, ev("Forms", "all", `${what} the form ${d.name}`, "Previous", "Saved"));
  },
  removeFormDef: (id) => {
    if (!canManageForms(current())) return;
    const d = current().formDefs.find((x) => x.id === id);
    if (!d) return;
    const group = templateGroup(d);
    const siblings = (list: FormDefinition[]) => list.filter((x) => x.status === "published" && group !== null && templateGroup(x) === group);
    // each kind of meeting, and inspections, keep at least one template to start from
    if (d.status === "published" && group && siblings(current().formDefs).length < 2) return;
    act((s) => {
      let formDefs = s.formDefs.filter((x) => x.id !== id);
      if (d.isDefault && isMeetingPurpose(d.purpose)) {
        const next = siblings(formDefs)[0];
        if (next) formDefs = withDefault(formDefs, next.id);
      }
      return syncForms(s, formDefs);
    }, ev("Forms", "all", `deleted the form ${d.name}`, "On record", "Deleted"));
  },
  setDefaultFormDef: (id) => {
    if (!canManageForms(current())) return;
    update((s) => syncForms(s, withDefault(s.formDefs, id)));
  },
  saveInductionDraft: (projectId, draft) => {
    if (!canBuildInductions(current())) return false;
    if (!current().siteInductions?.some((x) => x.projectId === projectId)) return false;
    update((s) => ({ ...s, siteInductions: (s.siteInductions ?? []).map((x) => (x.projectId === projectId ? { ...x, draft } : x)) }));
    return true;
  },
  publishInduction: (projectId, opts) => {
    const s0 = current();
    if (!canBuildInductions(s0)) return { ok: false, problems: [INDUCTION_ADMIN_ONLY] };
    const si = s0.siteInductions?.find((x) => x.projectId === projectId);
    if (!si) return { ok: false, problems: ["This site has no induction."] };
    const r = publishVersion(si, actorName(s0), todayISO(), opts);
    if (!r.ok) return r;
    const version = latestVersion(r.induction)!.version;
    const redone = opts.redo ? inductedTo(s0.workers, projectId).length : 0;
    act(
      (s) => ({
        ...s,
        siteInductions: (s.siteInductions ?? []).map((x) => (x.projectId === projectId ? r.induction : x)),
        // the older topic list follows the published slides, so the screens that still read it agree
        projects: s.projects.map((p) => (p.id === projectId ? { ...p, inductionTopics: r.induction.draft.slides.map((x) => x.title).filter((t) => t.trim()) } : p)),
        workers: opts.redo ? withRedoneSite(s.workers, projectId) : s.workers,
      }),
      ev("Inductions", projectId, `published version ${version} of the ${projectName(s0, projectId)} induction${redone > 0 ? `; ${redone} ${redone === 1 ? "worker has" : "workers have"} to redo it` : ""}`, version > 1 ? `Version ${version - 1}` : "Not published", `Version ${version}`),
    );
    return { ok: true, version, redone };
  },
  recordInduction: (i) => {
    const s0 = current();
    // the record names the version the worker did, so a later change can tell who has done the current one
    const live = latestVersion(s0.siteInductions?.find((x) => x.projectId === i.projectId) ?? { versions: [] });
    if (!live) return false;
    const mode = i.mode ?? "supervised";
    if (mode === "supervised" ? !canDo(s0.members, "approve") : !canInductSelf(s0, i.workerId)) return false;
    // what the induction asked for has to be answered, the same rule as any form
    if (detailProblems(live.content, i.detailAnswers ?? {}).length) return false;
    act(
      (s) => ({
        ...s,
        inductions: [
          { ...i, mode, version: live.version, topics: live.content.slides.length, id: `ind-${uid()}`, date: todayISO() },
          ...s.inductions,
        ],
        workers: patchIn(s.workers, i.workerId, (w) =>
          w.inducted.includes(i.projectId)
            ? w
            : { ...w, inducted: [...w.inducted, i.projectId] },
        ),
      }),
      ev(
        "Inductions",
        i.projectId,
        `inducted ${workerName(s0, i.workerId)} to ${projectName(s0, i.projectId)}${mode === "self" ? " (on their own phone)" : ""}`,
        "Not inducted",
        `Signed as ${i.signedAs}, version ${live.version}`,
      ),
    );
    return true;
  },
  setPrequal: (sid, itemId, done) =>
    update((s) => ({
      ...s,
      subs: patchIn(s.subs, sid, (x) => {
        const list =
          x.prequal ??
          PREQUAL_ITEMS.map((text, n) => ({
            id: `q${n}`,
            text,
            done: x.approved,
          }));
        return {
          ...x,
          prequal: list.map((q) => (q.id === itemId ? { ...q, done } : q)),
        };
      }),
    })),
  setDocFiles: (sid, did, files) =>
    update((s) => ({
      ...s,
      subs: patchIn(s.subs, sid, (x) => ({
        ...x,
        docs: x.docs.map((d) => (d.id === did ? { ...d, files } : d)),
      })),
    })),
  updateDocument: (id, patch) =>
    update((s) => ({
      ...s,
      docs: patchIn(s.docs, id, (d) => ({ ...d, ...patch })),
    })),
  addTemplate: (name, items) =>
    act(
      (s) => {
        const d: FormDefinition = { ...fromInspectionList(name, items), id: `ct-${uid()}`, source: { kind: "ai-import", importedAt: todayISO() } };
        return syncForms(s, [...s.formDefs, d]);
      },
      ev(
        "Inspections",
        ALL,
        `saved the checklist ${name}`,
        "Not saved",
        `${items.length} items`,
      ),
    ),
  removeTemplate: (id) => update((s) => syncForms(s, s.formDefs.filter((d) => d.id !== id))),
  addDocument: (i) =>
    act(
      (s) => ({
        ...s,
        docs: [
          { ...i, id: `dc-${uid()}`, updated: todayISO(), signed: [] },
          ...s.docs,
        ],
      }),
      ev(
        "Documents",
        i.projectId,
        `added the ${i.category.toLowerCase()} ${i.title}`,
        "Not on file",
        `v${i.version}`,
      ),
    ),
  signDoc: (id, workerId) => {
    const s0 = current();
    const d = s0.docs.find((x) => x.id === id);
    act(
      (s) => ({
        ...s,
        docs: patchIn(s.docs, id, (x) =>
          x.signed.includes(workerId)
            ? x
            : { ...x, signed: [...x.signed, workerId] },
        ),
      }),
      ev(
        "Documents",
        d?.projectId ?? ALL,
        `recorded ${workerName(s0, workerId)} reading ${d?.title ?? "a document"}`,
        "Unsigned",
        `Signed v${d?.version ?? ""}`,
      ),
    );
  },
  reviewDoc: (id, version, reviewDue) => {
    const d = current().docs.find((x) => x.id === id);
    act(
      (s) => ({
        ...s,
        docs: patchIn(s.docs, id, (x) => ({
          ...x,
          version,
          reviewDue,
          updated: todayISO(),
          signed: [],
        })),
      }),
      ev(
        "Documents",
        d?.projectId ?? ALL,
        `issued version ${version} of ${d?.title ?? "a document"}`,
        `v${d?.version ?? ""}`,
        `v${version}`,
      ),
    );
  },

  setPlan: (plan) => {
    const from = current().settings.plan ?? "Medium";
    act(
      (s) => ({ ...s, settings: { ...s.settings, plan } }),
      ev("Settings", ALL, `changed the plan to ${plan} (A$${PLANS[plan].price} a month + GST)`, from, plan),
    );
  },
  upgradePlan: (p) => {
    const charge = p.total >= MIN_CHARGE;
    act(
      (s) => {
        const invoices = s.settings.invoices ?? SEED_INVOICES;
        const invoice = charge
          ? makeInvoice(
              nextInvoiceId(invoices, new Date().getFullYear()),
              todayISO(),
              `Plan change, ${p.from} to ${p.to}`,
              prorationLines(p),
            )
          : null;
        const next = { ...s.settings, plan: p.to, invoices: invoice ? [invoice, ...invoices] : invoices };
        delete next.pendingPlan;
        return { ...s, settings: next };
      },
      ev(
        "Settings",
        ALL,
        charge
          ? `upgraded to ${p.to} and paid A$${p.total.toFixed(2)} for the rest of the month`
          : `upgraded to ${p.to}`,
        p.from,
        p.to,
      ),
    );
  },
  scheduleDowngrade: (plan, on) =>
    act(
      (s) => ({ ...s, settings: { ...s.settings, pendingPlan: { plan, on } } }),
      ev("Settings", ALL, `booked a move to ${plan} from ${on}`, current().settings.plan ?? "", `${plan} from ${on}`),
    ),
  cancelPlanChange: () => {
    const pending = current().settings.pendingPlan;
    if (!pending) return;
    act(
      (s) => {
        const next = { ...s.settings };
        delete next.pendingPlan;
        return { ...s, settings: next };
      },
      ev("Settings", ALL, `cancelled the move to ${pending.plan}`, pending.plan, current().settings.plan ?? ""),
    );
  },
  applyDuePlanChange: (today) => {
    const pending = current().settings.pendingPlan;
    if (!pending || pending.on > today) return;
    act(
      (s) => {
        const next = { ...s.settings, plan: pending.plan };
        delete next.pendingPlan;
        return { ...s, settings: next };
      },
      ev("Settings", ALL, `moved to ${pending.plan} at the start of the billing period`, current().settings.plan ?? "", pending.plan),
    );
  },
  updateCard: (card) =>
    act(
      (s) => ({ ...s, settings: { ...s.settings, card } }),
      ev("Settings", ALL, `updated the card on file to ${card.brand} ending ${card.last4}`, "", ""),
    ),
  setIsoProfile: (patch) =>
    update((s) => ({
      ...s,
      iso: { ...s.iso, profile: { ...s.iso.profile, ...patch } },
    })),
  saveIsoDoc: (key, doc, note) => {
    const write = (s: Saved): Saved => ({
      ...s,
      iso: { ...s.iso, docs: { ...s.iso.docs, [key]: doc } },
    });
    if (note)
      act(write, ev("Documents", ALL, note, "", doc.status));
    else update(write);
  },
  buyIso: (std, card) => {
    const receipt = `ISO-${std}-${uid().slice(0, 6).toUpperCase()}`;
    act(
      (s) => ({
        ...s,
        iso: {
          ...s.iso,
          purchases: {
            ...s.iso.purchases,
            [std]: {
              paidAt: todayISO(),
              amount: ISO_PRICE,
              receipt,
              brand: card.brand,
              last4: card.last4,
            },
          },
        },
      }),
      ev(
        "Documents",
        ALL,
        `bought the ISO ${std} document set from ISO Vault (${money(ISO_PRICE)})`,
        "Locked",
        "Unlocked",
      ),
    );
    return receipt;
  },
  removeIsoDoc: (key) =>
    update((s) => {
      const docs = { ...s.iso.docs };
      delete docs[key];
      return { ...s, iso: { ...s.iso, docs } };
    }),
  respondInvite: (id, accept) => {
    const s0 = current();
    const inv = s0.invites.find((i) => i.id === id);
    if (!inv) return;
    act(
      (s) => ({
        ...s,
        invites: s.invites.map((i) =>
          i.id === id ? { ...i, status: accept ? "Accepted" : "Declined" } : i,
        ),
        subs: accept
          ? patchIn(s.subs, inv.subId, (x) =>
              x.projects.includes(inv.projectId)
                ? x
                : { ...x, projects: [...x.projects, inv.projectId] },
            )
          : s.subs,
        // being allocated to a project starts its SWMS and SDS onboarding
        siteOnboardings:
          accept &&
          !s.siteOnboardings.some(
            (o) => o.subId === inv.subId && o.projectId === inv.projectId,
          )
            ? [
                newSiteOnboarding(
                  `so-${uid()}`,
                  inv.subId,
                  inv.projectId,
                  stamp(),
                ),
                ...s.siteOnboardings,
              ]
            : s.siteOnboardings,
      }),
      ev(
        "People",
        inv.projectId,
        `${accept ? "accepted" : "declined"} the invitation to ${projectName(s0, inv.projectId)}`,
        "Invited",
        accept ? "On the project" : "Declined",
      ),
    );
  },
  cancelInvite: (id) => {
    const s0 = current();
    const inv = s0.invites.find((i) => i.id === id);
    if (!inv || inv.status !== "Pending") return;
    const who = s0.subs.find((x) => x.id === inv.subId)?.name ?? "A subcontractor";
    act(
      (s) => ({
        ...s,
        invites: s.invites.map((i) =>
          i.id === id ? { ...i, status: "Cancelled" } : i,
        ),
      }),
      ev(
        "People",
        inv.projectId,
        `cancelled the invitation for ${who} to ${projectName(s0, inv.projectId)}`,
        "Invited",
        "Cancelled",
      ),
    );
  },
  removeSubFromProject: (subId, projectId) => {
    const s0 = current();
    const sub = s0.subs.find((x) => x.id === subId);
    if (!sub) return;
    act(
      (s) => detachSub(s, subId, projectId, "Removed"),
      ev(
        "People",
        projectId,
        `removed ${sub.name} from ${projectName(s0, projectId)}`,
        "On the project",
        "Removed",
      ),
    );
  },
  requestFinish: (subId, projectId) => {
    const s0 = current();
    const sub = s0.subs.find((x) => x.id === subId);
    if (!sub) return;
    act(
      (s) => {
        const has = s.invites.some(
          (i) =>
            i.subId === subId &&
            i.projectId === projectId &&
            i.status === "Accepted",
        );
        return {
          ...s,
          invites: has
            ? s.invites.map((i) =>
                i.subId === subId &&
                i.projectId === projectId &&
                i.status === "Accepted"
                  ? { ...i, finishRequested: todayISO() }
                  : i,
              )
            : [
                {
                  id: `inv-${uid()}`,
                  subId,
                  projectId,
                  from: s.settings.company.name,
                  by: me.name,
                  date: todayISO(),
                  status: "Accepted" as const,
                  finishRequested: todayISO(),
                },
                ...s.invites,
              ],
        };
      },
      ev(
        "People",
        projectId,
        `said its work on ${projectName(s0, projectId)} is complete`,
        "On the project",
        "Completion requested",
      ),
    );
  },
  finishSubOnProject: (subId, projectId) => {
    const s0 = current();
    const sub = s0.subs.find((x) => x.id === subId);
    if (!sub) return;
    act(
      (s) => detachSub(s, subId, projectId, "Finished"),
      ev(
        "People",
        projectId,
        `confirmed ${sub.name} finished on ${projectName(s0, projectId)}`,
        "On the project",
        "Finished",
      ),
    );
  },
  closeProject: (id, note) => {
    const s0 = current();
    const name = projectName(s0, id);
    act(
      (s) => {
        let n = s;
        for (const x of s.subs.filter((y) => y.projects.includes(id)))
          n = detachSub(n, x.id, id, "Finished");
        return {
          ...n,
          invites: n.invites.map((i) =>
            i.projectId === id && i.status === "Pending"
              ? { ...i, status: "Cancelled" }
              : i,
          ),
          projects: patchIn(n.projects, id, (p) => ({
            ...p,
            status: "Complete",
            closedAt: todayISO(),
            closeNote: note?.trim() || undefined,
            onSite: [],
          })),
        };
      },
      ev("Projects", id, `closed and stored ${name}`, "Live", "Complete"),
    );
  },
  reopenProject: (id) => {
    const name = projectName(current(), id);
    act(
      (s) => ({
        ...s,
        projects: patchIn(s.projects, id, (p) => ({
          ...p,
          status: "Live",
          closedAt: undefined,
          closeNote: undefined,
        })),
      }),
      ev("Projects", id, `reopened ${name}`, "Complete", "Live"),
    );
  },
  inviteSub: (subId, projectId) => {
    const s0 = current();
    if (
      subCapReason(s0, [projectId], subId) ||
      s0.invites.some(
        (i) =>
          i.subId === subId && i.projectId === projectId && i.status === "Pending",
      )
    )
      return;
    const who = s0.subs.find((x) => x.id === subId)?.name ?? "A subcontractor";
    act(
      (s) => ({
        ...s,
        invites: [
          {
            id: `inv-${uid()}`,
            subId,
            projectId,
            from: s.settings.company.name,
            by: me.name,
            date: todayISO(),
            status: "Pending",
          },
          ...s.invites,
        ],
      }),
      ev(
        "People",
        projectId,
        `invited ${who} to ${projectName(s0, projectId)}`,
        "Not on the project",
        "Invited",
      ),
    );
  },
  updateSub: (id, patch) =>
    update((s) => ({ ...s, subs: patchIn(s.subs, id, (x) => ({ ...x, ...patch })) })),

  setEvidence: (list, id, files) => {
    const rec = current()[list].find((q) => q.id === id);
    if (!rec) return;
    const added = files.length > (rec.files?.length ?? 0);
    act(
      (st) => ({ ...st, [list]: (st[list] as { id: string }[]).map((q) => (q.id === id ? { ...q, files } : q)) }),
      ev("Projects", rec.projectId, `${added ? "added" : "removed"} a photo on ${"title" in rec ? rec.title : rec.kind}`, `${rec.files?.length ?? 0} files`, `${files.length} files`),
    );
  },
  addSiteNote: (projectId, text, files) => {
    const clean = text.trim();
    if (!clean && !files?.length) return;
    act(
      (st) => ({
        ...st,
        siteNotes: [{ id: `n-${uid()}`, projectId, text: clean, files, at: localNow(), by: actorName(st) }, ...(st.siteNotes ?? [])],
      }),
      ev("Projects", projectId, clean ? `wrote a site note: ${clean.slice(0, 80)}` : "added a photo note", "No note", "Added"),
    );
  },
  removeSiteNote: (id) => {
    const x = (current().siteNotes ?? []).find((q) => q.id === id);
    if (!x) return;
    act(
      (st) => ({ ...st, siteNotes: (st.siteNotes ?? []).filter((q) => q.id !== id) }),
      ev("Projects", x.projectId, `removed a site note: ${x.text.slice(0, 80)}`, "Added", "Removed"),
    );
  },
  addSitePhoto: (p) => {
    const id = `ph-${uid()}`;
    act(
      (st) => ({
        ...st,
        sitePhotos: [{ ...p, id, at: localNow(), by: actorName(st) }, ...(st.sitePhotos ?? [])],
      }),
      ev("Photos", p.projectId, `added a ${p.tag.toLowerCase()} photo${p.caption ? `: ${p.caption}` : ""}`, "No photo", p.file.name),
    );
    return id;
  },
  removeSitePhoto: (id) => {
    const x = (current().sitePhotos ?? []).find((q) => q.id === id);
    act(
      (st) => ({ ...st, sitePhotos: (st.sitePhotos ?? []).filter((q) => q.id !== id) }),
      ev("Photos", x?.projectId ?? ALL, `removed a ${(x?.tag ?? "site").toLowerCase()} photo`, x?.file.name ?? "Photo", "Removed"),
    );
  },

  setEnvironmentModule: (on) =>
    act(
      (s) => ({ ...s, settings: { ...s.settings, modules: { ...s.settings.modules, environment: on } } }),
      ev("Settings", ALL, `${on ? "turned on" : "turned off"} the Environment and Waste module`, on ? "Off" : "On", on ? "On" : "Off"),
    ),

  envDo: (label, projectId, fn, area) => {
    const s = current();
    const ctx: OpCtx = {
      projects: s.projects,
      subs: s.subs,
      user: me.name,
      today: todayISO(),
      now: localNow(),
    };
    try {
      const env = fn(s.env ?? EMPTY_ENV, ctx);
      const raised = envActions(env, ctx, s.actions, s.settings.warnDays || 30);
      act(
        (st) => ({ ...st, env, actions: [...raised, ...st.actions] }),
        ev("Environment", projectId, label, area?.from ?? "", area?.to ?? ""),
      );
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "That could not be saved.";
    }
  },

  loadEnvDemo: () => {
    const s = current();
    const r = buildEnvDemo(
      { projects: s.projects, subs: s.subs, actions: s.actions },
      s.env ?? EMPTY_ENV,
      { user: me.name, today: todayISO(), now: localNow() },
    );
    if (!r) return false;
    act(
      (st) => ({
        ...st,
        projects: [...r.projects, ...st.projects],
        subs: [...st.subs, ...r.subs],
        env: r.env,
        actions: [...r.actions, ...st.actions],
        settings: { ...st.settings, modules: { ...st.settings.modules, environment: true } },
      }),
      ev("Environment", ALL, "loaded the Environment and Waste demo projects", "No waste records", "2 projects, 11 loads"),
    );
    return true;
  },

  resetDemo: () => {
    if (cloud) return;
    clearFiles().catch(() => {});
    const user = current().settings.user;
    writeSaved(user ? demoWorkspace(SEED, user, SAMPLE_ADMIN) : SEED);
  },
};

/** Called when someone signs up: builders put their company into the workspace, subcontractors join the builder that added them or get a record of their own. */
export function startWorkspace(input: {
  company: string;
  abn: string;
  email: string;
  contact: string;
  account: "builder" | "subcontractor";
  plan?: string;
  trialEnds?: string;
  card?: NonNullable<Settings["card"]>;
}) {
  update((s) => {
    if (input.account === "subcontractor") {
      const email = input.email.trim().toLowerCase();
      // A builder may already have added this business with this email and invited it to projects.
      const existing = s.subs.find(
        (x) => !x.claimed && x.email?.toLowerCase() === email,
      );
      if (existing) {
        const joined = {
          ...ev(
            "People",
            ALL,
            `${existing.name} signed up and can now accept their invitations`,
            "Not signed up",
            "Joined",
          ),
          name: `${input.contact} (${existing.name})`,
        };
        return {
          ...s,
          subs: patchIn(s.subs, existing.id, (x) => ({
            ...x,
            claimed: true,
            contact: input.contact || x.contact,
          })),
          audit: [joined, ...s.audit],
          settings: { ...s.settings, account: "subcontractor", subId: existing.id },
        };
      }
      const id = `s-${uid()}`;
      const live = s.projects.filter((p) => p.status === "Live").slice(0, 2);
      return {
        ...s,
        subs: [
          ...s.subs,
          {
            id,
            name: input.company,
            trade: "",
            contact: input.contact,
            phone: "",
            email,
            claimed: true,
            projects: [],
            approved: false,
            docs: [],
          },
        ],
        // Nobody has invited this business yet. The demo gives it two invitations so the portal has something to show.
        invites: [
          ...live.map((p) => ({
            id: `inv-${uid()}`,
            subId: id,
            projectId: p.id,
            from: s.settings.company.name,
            by: p.manager,
            date: todayISO(),
            status: "Pending" as const,
          })),
          ...s.invites,
        ],
        settings: { ...s.settings, account: "subcontractor", subId: id },
      };
    }
    return {
      ...s,
      settings: {
        ...s.settings,
        company: {
          ...s.settings.company,
          name: input.company,
          abn: input.abn,
          email: input.email,
        },
        account: "builder",
        user: undefined,
        plan: input.plan as BuilderPlan | undefined,
        trialEnds: input.trialEnds,
        card: input.card,
        invoices: [],
        pendingPlan: undefined,
      },
    };
  });
}

/** What an invitation link points at, read straight from this browser's saved data. */
export function inviteInfo(inviteId: string) {
  const s = current();
  const invite = s.invites.find((i) => i.id === inviteId);
  if (!invite || !inviteOpen(invite)) return null;
  const sub = s.subs.find((x) => x.id === invite.subId);
  const project = s.projects.find((p) => p.id === invite.projectId);
  return sub && project ? { invite, sub, project } : null;
}

/**
 * Sign in (or finish signing up) from an invitation link: opens that subcontractor's account and adds the
 * project to it. Returns the project's id, or null if the invitation can no longer be used.
 */
export function joinByInvite(inviteId: string, input: { email?: string; contact?: string } = {}) {
  const found = inviteInfo(inviteId);
  if (!found) return null;
  const { invite, sub } = found;
  update((s) => ({
    ...s,
    subs: patchIn(s.subs, sub.id, (x) => ({
      ...x,
      claimed: true,
      email: input.email?.trim().toLowerCase() || x.email,
      contact: input.contact?.trim() || x.contact,
    })),
    settings: { ...s.settings, account: "subcontractor", subId: sub.id },
  }));
  if (invite.status === "Pending") actions.respondInvite(inviteId, true);
  return invite.projectId;
}

/** Sign in as a builder or a subcontractor. A subcontractor email that a builder added opens that business. Otherwise the demo shows Apex Scaffolding. */
export function signInAs(account: "builder" | "subcontractor", email = "") {
  update((s) => {
    const m =
      account === "subcontractor" && email
        ? s.subs.find((x) => x.email?.toLowerCase() === email.trim().toLowerCase())
        : undefined;
    return {
      ...s,
      subs: m ? patchIn(s.subs, m.id, (x) => ({ ...x, claimed: true })) : s.subs,
      settings: {
        ...s.settings,
        account,
        subId: m?.id ?? s.settings.subId ?? "s-apex",
      },
    };
  });
}

/** Open the workspace of a named demo login. What they changed last time is still there. */
export function signInDemo(user: DemoUser) {
  update((s) =>
    s.settings.user?.email === user.email
      ? { ...s, settings: { ...s.settings, account: "builder" } }
      : demoWorkspace(SEED, user, SAMPLE_ADMIN),
  );
}

/** Open a worker's own profile, where they sign what has been sent to them. The demo has no real logins. */
export function signInAsWorker(workerId: string) {
  update((s) => ({
    ...s,
    settings: { ...s.settings, account: "worker", workerId },
  }));
}

const Ctx = createContext<Store | null>(null);

export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const saved = useSyncExternalStore(subscribe, readSaved, () => null);
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const state = saved ?? SEED;

  // A downgrade booked for the next billing date takes effect once that date arrives.
  useEffect(() => {
    if (ready) actions.applyDuePlanChange(todayISO());
  }, [ready]);

  const value = useMemo<Store>(
    () => ({ ...state, env: state.env ?? EMPTY_ENV, sitePhotos: state.sitePhotos ?? NO_PHOTOS, siteNotes: state.siteNotes ?? NO_NOTES, ready, cloud: isCloud(), ...actions }),
    [ready, state],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore must be used inside DemoStoreProvider");
  return v;
}

type StoreValue = ReturnType<typeof useStore>;

/**
 * Everything in the store, narrowed to one project (or all of them). Workers and subcontractors
 * belong to a project when they are assigned to it.
 */
export function scopeOf(s: StoreValue, projectId: string) {
  {
    const all =
      projectId === ALL || !s.projects.some((p) => p.id === projectId);
    const id = all ? ALL : projectId;
    const inP = <T extends { projectId: string }>(l: T[]) =>
      all ? l : l.filter((x) => x.projectId === id);
    const inA = <T extends { projects: string[] }>(l: T[]) =>
      all ? l : l.filter((x) => x.projects.includes(id));
    return {
      ...s,
      all,
      scopeId: id,
      project: all ? undefined : s.projects.find((p) => p.id === id),
      scopeLabel: all
        ? "All projects"
        : (s.projects.find((p) => p.id === id)?.name ?? "All projects"),
      projectsIn: all ? s.projects : s.projects.filter((p) => p.id === id),
      swmsIn: inP(s.swms),
      risksIn: inP(s.risks),
      talksIn: inP(s.talks),
      permitsIn: inP(s.permits),
      diariesIn: inP(s.diaries),
      inductionsIn: inP(s.inductions),
      defectsIn: inP(s.defects),
      rfisIn: inP(s.rfis),
      tasksIn: inP(s.tasks),
      drawingsIn: inP(s.drawings),
      formRunsIn: inP(s.formRuns),
      submittalsIn: inP(s.submittals),
      timesheetsIn: inP(s.timesheets),
      schedulesIn: inP(s.schedules),
      noticesIn: all
        ? s.notices
        : s.notices.filter((x) => x.projectId === id || x.projectId === ALL),
      plantIn: inP(s.plant),
      chemicalsIn: inP(s.chemicals.filter(onRegister)),
      /** the builder's own chemicals waiting for approval, or declined */
      chemicalsPendingIn: inP(s.chemicals.filter((c) => !onRegister(c))),
      sitePhotosIn: inP(s.sitePhotos),
      siteNotesIn: inP(s.siteNotes),
      drillsIn: inP(s.drills),
      visitorsIn: inP(s.visitors),
      docsIn: all
        ? s.docs
        : s.docs.filter((x) => x.projectId === id || x.projectId === ALL),
      inspectionsIn: inP(s.inspections),
      incidentsIn: inP(s.incidents),
      actionsIn: inP(s.actions),
      auditIn: all
        ? s.audit
        : s.audit.filter((x) => x.projectId === id || x.projectId === ALL),
      workersIn: inA(s.workers),
      subsIn: all
        ? s.subs
        : s.subs.filter(
            (x) =>
              x.projects.includes(id) ||
              s.invites.some(
                (i) =>
                  i.subId === x.id &&
                  i.projectId === id &&
                  i.status === "Pending",
              ),
          ),
    };
  }
}

export type Scope = ReturnType<typeof scopeOf>;

/**
 * Everything in the store, narrowed to the project picked in the top bar, or to the project given
 * (a project's own dashboard shows that project whichever one the top bar has picked).
 */
export function useScope(projectId?: string) {
  const s = useStore();
  return useMemo(
    () => scopeOf(s, projectId ?? s.projectId),
    [s, projectId],
  );
}

export { INCIDENT_FLOW, initialsOf };
