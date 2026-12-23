/**
 * Everything on file about one worker, gathered from across the workspace for their profile page: where they may
 * sign on, the inductions they have completed, what they have signed and when they were on site.
 */
import {
  meetingStatus,
  siteOnboardingOk,
  signOnBlockers,
  type Doc,
  type GateEvent,
  type InductionRecord,
  type SiteOnboarding,
  type SiteRequest,
  type Subcontractor,
  type Swms,
  type Talk,
  type Ticket,
  type Worker,
} from "./data";
import { isCardKind, isHrwKind } from "./hrw-worker";
import { inductionExpiry, inductionState, latestVersion, workerInductionState, type SiteInduction } from "./induction";
import { workerRequirementsFor, type Requirement } from "./requirements";
import { shiftsFrom, type Shift } from "./timesheets";
import { WHITE_CARD } from "./worker-onboarding";

/** A card or licence a regulator issues, as opposed to a ticket or certificate of competency from training. */
export const isLicenceOrCard = (t: Pick<Ticket, "kind">) =>
  !/^verification of competency/i.test(t.kind) && (t.kind === WHITE_CARD || isHrwKind(t.kind) || isCardKind(t.kind) || /licen[cs]e/i.test(t.kind));

export type SiteStanding = {
  projectId: string;
  /** they are on this project's workforce */
  allocated: boolean;
  /** a subcontractor has asked for them on this site and it is waiting for the builder */
  requested: boolean;
  onSite: boolean;
  induction: "inducted" | "none" | "redo" | "expired";
  /** what stops them signing on, in the words used at the gate. Empty for a site they are not allocated to. */
  blockers: string[];
};

export type StandingInput = {
  projects: { id: string; onSite: string[] }[];
  subs: Subcontractor[];
  inductions: InductionRecord[];
  siteInductions?: SiteInduction[];
  siteOnboardings: SiteOnboarding[];
  siteRequests: SiteRequest[];
  requirements?: Requirement[];
  today: string;
};

/** How the worker stands on each site they are allocated to, asked for, or have been inducted to. */
export function siteStandings(w: Worker, s: StandingInput): SiteStanding[] {
  const own = w.company === "own";
  const sub = own ? undefined : s.subs.find((x) => x.id === w.company);
  const pending = new Set(s.siteRequests.filter((r) => r.workerId === w.id && r.status === "Pending").map((r) => r.projectId));
  const signedFor = new Set(s.inductions.filter((r) => r.workerId === w.id).map((r) => r.projectId));
  return s.projects
    .filter((p) => w.projects.includes(p.id) || pending.has(p.id) || signedFor.has(p.id) || w.inducted.includes(p.id))
    .map((p) => {
      const state = workerInductionState(s, w.id, p.id, s.today);
      const allocated = w.projects.includes(p.id);
      return {
        projectId: p.id,
        allocated,
        requested: pending.has(p.id),
        onSite: p.onSite.includes(w.id),
        induction: w.inducted.includes(p.id) ? "inducted" : state === "valid" ? "none" : state,
        // the same rules the gate applies
        blockers: allocated ? signOnBlockers(w, p.id, sub, own || siteOnboardingOk(s.siteOnboardings, w.company, p.id), workerRequirementsFor(s.requirements, p.id, w.company), state) : [],
      };
    });
}

export type CompletedInduction = {
  record: InductionRecord;
  /** "yyyy-mm-dd", or null where it does not run out */
  validUntil: string | null;
  status: "Current" | "Has to redo it" | "Expired" | "Earlier record";
};

/** Every induction this worker has signed, newest first, with whether it still counts. */
export function completedInductions(workerId: string, records: InductionRecord[], siteInductions: SiteInduction[] | undefined, today: string): CompletedInduction[] {
  return records
    .filter((r) => r.workerId === workerId)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((record) => {
      const induction = siteInductions?.find((i) => i.projectId === record.projectId);
      const newest = inductionState({ records, workerId, projectId: record.projectId, induction, today });
      const status = newest.record !== record ? "Earlier record" : newest.state === "redo" ? "Has to redo it" : newest.state === "expired" ? "Expired" : "Current";
      return { record, validUntil: inductionExpiry(record, induction), status };
    });
}

/** The content of the induction version a record was signed against, for reading back the details it asked for. */
export const contentOfRecord = (r: InductionRecord, siteInductions: SiteInduction[] | undefined) => {
  const si = siteInductions?.find((i) => i.projectId === r.projectId);
  return si ? (si.versions.find((v) => v.version === r.version) ?? latestVersion(si))?.content : undefined;
};

/** The SWMS they have signed, and the live ones still waiting for their signature. */
export function swmsFor(workerId: string, swms: Swms[]) {
  const signed = swms
    .filter((x) => x.signed.includes(workerId))
    .map((x) => ({ swms: x, signature: x.signatures?.find((g) => g.workerId === workerId && g.version === x.version) }))
    .sort((a, b) => (b.signature?.at ?? b.swms.updated).localeCompare(a.signature?.at ?? a.swms.updated));
  const waiting = swms.filter((x) => x.status === "Active" && x.required.includes(workerId) && !x.signed.includes(workerId));
  return { signed, waiting };
}

/** Toolbox talks and meetings they attended or signed, newest first. */
export function meetingsFor(workerId: string, talks: Talk[]) {
  return talks
    .map((t) => ({ talk: t, signature: t.signatures?.find((g) => g.workerId === workerId) }))
    .filter((x) => x.signature || (x.talk.attended.includes(workerId) && meetingStatus(x.talk) !== "Scheduled"))
    .sort((a, b) => b.talk.date.localeCompare(a.talk.date));
}

/** Their latest times on site, newest first. */
export const recentShifts = (workerId: string, log: GateEvent[], take = 10): Shift[] =>
  shiftsFrom(log.filter((e) => e.workerId === workerId))
    .reverse()
    .slice(0, take);

export const documentsSignedBy = (workerId: string, docs: Doc[]) => docs.filter((d) => d.signed.includes(workerId));
