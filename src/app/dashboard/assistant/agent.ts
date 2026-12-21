import { draftFromTool, findPublished, formPageFor, listForms } from "@/lib/form-assistant";
import { snapshotOf } from "@/lib/form-engine";
import { inspectionTemplatesOf, meetingTemplatesOf } from "@/lib/form-library";
import { workerRequirementsFor } from "@/lib/requirements";
import { actionFrom } from "@/lib/links";
import type { useStore } from "@/components/app/DemoStore";
import { subCapReason, workerCapReason } from "@/lib/usage";
import { toolByName } from "@/lib/agent-tools";
import { ADMIN_ONLY_PROJECTS, canCreateProjects, canManageForms, FORMS_ADMIN_ONLY } from "@/lib/roles";
import { matchByName, matchMaterial } from "@/lib/env/docket";
import { adapterFor } from "@/lib/env/jurisdictions";
import { captureMovement } from "@/lib/env/ops";
import { checks, completeness, fullAddress, STATUSES } from "@/lib/projects";
import {
  addDays,
  daysUntil,
  dgState,
  onRegister,
  sdsExpires,
  sdsOld,
  expiryOf,
  HAZARD_CLASSES,
  INCIDENT_FLOW,
  me,
  meetingHref,
  plantApproval,
  PERMIT_CHECKS,
  rating,
  RISK_CATEGORIES,
  signOnBlockers,
  roleBlockers,
  approvalWarnings,
  siteOnboardingOk,
  WEATHER,
  type IncidentType,
  type MeetingKind,
  type PermitKind,
  type RiskLevel,
  type Weather,
} from "@/lib/data";
import {
  depthOf,
  INCIDENT_TYPES,
  isRecordable,
  nextToDo,
} from "@/lib/incidents";
import { fmtDate, todayISO } from "@/lib/format";
import { workerInductionState } from "@/lib/induction";

export type AppStore = ReturnType<typeof useStore>;
export type Input = Record<string, unknown>;
export type Outcome = {
  ok: boolean;
  /** What goes back to the model. */
  text: string;
  /** Short plain sentence for the person. */
  outcome?: string;
  link?: { path: string; label: string };
  /** a real screen to show inside the chat */
  screen?: { path: string; title: string };
};

const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const json = (v: unknown) => JSON.stringify(v).slice(0, 12_000);
const fail = (text: string): Outcome => ({ ok: false, text, outcome: text });
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const norm = (v: string) => v.trim().toLowerCase();
const num = (v: unknown, lo: number, hi: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= lo && n <= hi ? n : null;
};
const oneOf = <T extends string>(v: unknown, list: readonly T[]) =>
  list.find((x) => norm(x) === norm(s(v)));

const projectName = (store: AppStore, id: string) =>
  id === "all"
    ? "the whole business"
    : (store.projects.find((p) => p.id === id)?.name ?? id);
const workerName = (store: AppStore, id: string) =>
  store.workers.find((w) => w.id === id)?.name ?? id;

/** Plain words for a step, used on approval cards and in the activity trail. */
export function describeTool(
  name: string,
  input: Input,
  store: AppStore,
): { title: string; detail?: string } {
  const proj = projectName(store, s(input.project_id));
  switch (name) {
    case "list_projects":
      return { title: "Looking up projects" };
    case "list_workers":
      return { title: "Checking workers and tickets" };
    case "list_subcontractors":
      return { title: "Checking subcontractors" };
    case "list_swms":
      return { title: "Checking SWMS" };
    case "list_risks":
      return { title: "Reading the risk register" };
    case "list_permits":
      return { title: "Checking permits to work" };
    case "list_plant":
      return { title: "Checking plant and equipment" };
    case "list_chemicals":
      return { title: "Checking hazardous chemicals" };
    case "list_inspections":
      return { title: "Checking inspections" };
    case "list_incidents":
      return { title: "Checking incidents" };
    case "list_actions":
      return { title: "Checking corrective actions" };
    case "list_meetings":
      return { title: "Checking toolbox talks and meetings" };
    case "list_defects":
      return { title: "Checking defects" };
    case "list_rfis":
      return { title: "Checking RFIs" };
    case "list_diary":
      return { title: "Reading the site diary" };
    case "list_programme":
      return { title: "Checking the programme" };
    case "list_documents":
      return { title: "Checking documents and policies" };
    case "list_drawings":
      return { title: "Checking drawings" };
    case "list_notices":
      return { title: "Checking site notices" };
    case "list_visitors":
      return { title: "Checking visitors" };
    case "list_emergency":
      return { title: "Checking emergency details" };
    case "safety_stats":
      return { title: "Working out safety numbers" };
    case "list_audit":
      return { title: "Reading the audit log" };
    case "open_page":
      return { title: "Linking a page", detail: s(input.label) };
    case "show_screen":
      return { title: "Opening a screen", detail: s(input.title) };
    case "ask_user":
      return { title: "Asking you" };

    case "create_action":
      return {
        title: "Raise a corrective action",
        detail: [
          s(input.title),
          `Owner ${s(input.owner)}`,
          s(input.due) && `Due ${fmtDate(s(input.due))}`,
          proj,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "set_action_status": {
      const a = store.actions.find((x) => x.id === s(input.action_id));
      return {
        title: "Change an action's status",
        detail: `${a?.title ?? s(input.action_id)} → ${s(input.status)}`,
      };
    }
    case "report_incident":
      return {
        title: `Report a ${norm(s(input.type)) || "incident"}`,
        detail: [s(input.title), s(input.severity), s(input.location), proj]
          .filter(Boolean)
          .join(" · "),
      };
    case "add_risk":
      return {
        title: "Add to the risk register",
        detail: [s(input.hazard), s(input.category), proj]
          .filter(Boolean)
          .join(" · "),
      };
    case "schedule_talk":
      return {
        title: `Schedule a ${norm(s(input.kind) || "Toolbox talk")}`,
        detail: [s(input.topic), s(input.date) && fmtDate(s(input.date)), proj]
          .filter(Boolean)
          .join(" · "),
      };
    case "log_defect":
      return {
        title: "Log a defect",
        detail: [
          s(input.title),
          s(input.priority),
          s(input.location),
          `For ${s(input.assignee)}`,
          proj,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "set_defect_status": {
      const d = store.defects.find((x) => x.id === s(input.defect_id));
      return {
        title: "Move a defect",
        detail: `${d?.title ?? s(input.defect_id)} → ${s(input.status)}`,
      };
    }
    case "raise_rfi":
      return {
        title: "Raise an RFI",
        detail: [s(input.subject), `To ${s(input.to)}`, proj]
          .filter(Boolean)
          .join(" · "),
      };
    case "add_diary_entry":
      return {
        title: "Write a site diary entry",
        detail: [s(input.summary), proj].filter(Boolean).join(" · "),
      };
    case "post_notice":
      return {
        title: "Post a site notice",
        detail: [s(input.title), s(input.priority), proj]
          .filter(Boolean)
          .join(" · "),
      };
    case "sign_on_worker":
      return {
        title: "Sign a worker on",
        detail: `${workerName(store, s(input.worker_id))} · ${proj}`,
      };
    case "sign_off_worker":
      return {
        title: "Sign a worker off",
        detail: `${workerName(store, s(input.worker_id))} · ${proj}`,
      };
    case "add_programme_task":
      return {
        title: "Add a programme task",
        detail: [
          s(input.name),
          `${fmtDate(s(input.start))} to ${fmtDate(s(input.end))}`,
          proj,
        ].join(" · "),
      };
    case "sign_in_visitor":
      return {
        title: "Sign in a visitor",
        detail: [s(input.name), s(input.company), s(input.purpose), proj]
          .filter(Boolean)
          .join(" · "),
      };
    case "request_permit":
      return {
        title: `Request a ${norm(s(input.kind))} permit`,
        detail: [s(input.title), `For ${s(input.issued_to)}`, proj]
          .filter(Boolean)
          .join(" · "),
      };
    case "start_inspection":
      return {
        title: "Start an inspection",
        detail: [s(input.kind), `Inspector ${s(input.inspector)}`, proj]
          .filter(Boolean)
          .join(" · "),
      };
    case "list_forms":
      return { title: "Looking at the forms" };
    case "draft_form":
      return { title: "Draft a form", detail: [s(input.name), s(input.type)].filter(Boolean).join(" \u00b7 ") };
    case "start_form":
      return { title: "Start a form", detail: [s(input.form), proj].filter(Boolean).join(" \u00b7 ") };
    case "get_project":
      return { title: "Reading a project's file", detail: proj };
    case "list_waste_loads":
      return { title: "Checking waste loads" };
    case "create_project":
      return {
        title: "Create a project",
        detail: [s(input.name), s(input.address), s(input.client), s(input.manager)].filter(Boolean).join(" · "),
      };
    case "update_project":
      return {
        title: "Update a project",
        detail: [proj, Object.keys(input).filter((k) => k !== "project_id" && s(input[k])).map((k) => k.replace(/_/g, " ")).join(", ")]
          .filter(Boolean)
          .join(" · "),
      };
    case "add_subcontractor":
      return { title: "Add a subcontractor", detail: [s(input.name), s(input.trade), s(input.contact)].filter(Boolean).join(" · ") };
    case "invite_subcontractor_to_project": {
      const sub = store.subs.find((x) => x.id === s(input.subcontractor_id));
      return { title: "Invite a subcontractor to a project", detail: [sub?.name ?? s(input.subcontractor_id), proj].join(" · ") };
    }
    case "add_worker":
      return { title: "Add a worker", detail: [s(input.name), s(input.role)].filter(Boolean).join(" · ") };
    case "add_chemical":
      return { title: "Add a hazardous chemical", detail: [s(input.name), s(input.hazard), proj].filter(Boolean).join(" · ") };
    case "advance_incident": {
      const i = store.incidents.find((x) => x.id === s(input.incident_id));
      return { title: "Move an incident along", detail: `${i?.title ?? s(input.incident_id)} → ${s(input.status)}` };
    }
    case "capture_waste_load":
      return {
        title: "Record a waste load",
        detail: [s(input.material), `${s(input.quantity)} ${s(input.unit)}`, s(input.destination), proj].filter(Boolean).join(" · "),
      };
    default:
      return { title: name };
  }
}

const pidIn = (store: AppStore, input: Input) => {
  const id = s(input.project_id);
  return id && store.projects.some((p) => p.id === id) ? id : "";
};
const BAD_PROJECT = "No project with that id. Call list_projects.";

/** Runs one tool against the workspace in this browser. Never throws: problems come back as errors the model can read. */
export async function executeTool(
  name: string,
  input: Input,
  store: AppStore,
): Promise<Outcome> {
  if (!toolByName(name)) return fail(`Unknown tool ${name}.`);
  const today = todayISO();
  const warn = store.settings.warnDays;
  const pname = (id: string) => projectName(store, id);
  const inProject = <T extends { projectId: string }>(rows: T[]) => {
    const id = s(input.project_id);
    return id ? rows.filter((r) => r.projectId === id) : rows;
  };

  try {
    switch (name) {
      /* ---------- look things up ---------- */
      case "list_projects":
        return {
          ok: true,
          text: json(
            store.projects.map((p) => ({
              id: p.id,
              name: p.name,
              status: p.status,
              stage: p.stage,
              manager: p.manager,
              client: p.client,
              signedOnNow: p.onSite.length,
              hoursWorked: p.hours,
            })),
          ),
        };
      case "list_workers": {
        const id = s(input.project_id);
        const rows = store.workers
          .filter((w) => !id || w.projects.includes(id))
          .map((w) => ({
            w,
            issues: w.tickets
              .map((t) => ({ t, e: expiryOf(t.expires, warn) }))
              .filter((x) => x.e === "expired" || x.e === "soon")
              .map(
                (x) =>
                  `${x.t.kind} ${x.e === "expired" ? "EXPIRED" : "expires"} ${x.t.expires}`,
              ),
          }))
          .filter((x) => !input.issues_only || x.issues.length)
          .map(({ w, issues }) => ({
            id: w.id,
            name: w.name,
            role: w.role,
            employer:
              w.company === "own"
                ? store.settings.company.name
                : (store.subs.find((x) => x.id === w.company)?.name ??
                  w.company),
            projects: w.projects.map(pname),
            inductedTo: w.inducted.map(pname),
            signedOnAt: store.projects
              .filter((p) => p.onSite.includes(w.id))
              .map((p) => p.name),
            ticketIssues: issues,
            // what the role still needs, and the licences and cards nobody has checked yet (a person records the check, not the Assistant)
            licenceGaps: roleBlockers(w),
            notCheckedYet: approvalWarnings(w),
          }));
        return { ok: true, text: json(rows) };
      }
      case "list_subcontractors":
        return {
          ok: true,
          text: json(
            store.subs.map((x) => {
              const q = x.prequal ?? [];
              return {
                id: x.id,
                name: x.name,
                trade: x.trade,
                approved: x.approved,
                projects: x.projects.map(pname),
                prequalification: q.length
                  ? `${q.filter((i) => i.done).length} of ${q.length} checked`
                  : x.approved
                    ? "complete"
                    : "not started",
                documentIssues: x.docs
                  .map((d) => ({ d, e: expiryOf(d.expires, warn) }))
                  .filter((y) => y.e === "expired" || y.e === "soon")
                  .map(
                    (y) =>
                      `${y.d.kind} ${y.e === "expired" ? "EXPIRED" : "expires"} ${y.d.expires}`,
                  ),
              };
            }),
          ),
        };
      case "list_swms": {
        const rows = inProject(store.swms)
          .map((x) => ({
            x,
            unsigned: x.required
              .filter((w) => !x.signed.includes(w))
              .map((w) => workerName(store, w)),
          }))
          .filter(
            (r) =>
              !input.unsigned_only ||
              (r.x.status === "Active" && r.unsigned.length),
          )
          .map(({ x, unsigned }) => ({
            id: x.id,
            title: x.title,
            project: pname(x.projectId),
            status: x.status,
            version: x.version,
            highRisk: x.highRisk,
            steps: x.steps.map((st) => `${st.task} [${st.risk}]`),
            signed: `${x.signed.length} of ${x.required.length}`,
            unsigned,
            path: `/dashboard/swms/${x.id}`,
          }));
        return { ok: true, text: json(rows) };
      }
      case "list_risks":
        return {
          ok: true,
          text: json(
            inProject(store.risks).map((r) => ({
              id: r.id,
              hazard: r.hazard,
              project: pname(r.projectId),
              category: r.category,
              inherent: rating(r.likelihood, r.consequence),
              residual: rating(r.resL, r.resC),
              status: r.status,
              owner: r.owner,
              review: r.review,
              reviewOverdue: daysUntil(r.review) < 0 && r.status !== "Closed",
            })),
          ),
        };
      case "list_permits":
        return {
          ok: true,
          text: json(
            inProject(store.permits).map((p) => ({
              id: p.id,
              title: p.title,
              kind: p.kind,
              project: pname(p.projectId),
              status: p.status,
              validFrom: p.from,
              validUntil: p.until,
              expiredButOpen: p.status === "Approved" && daysUntil(p.until) < 0,
              checks: `${p.checks.filter((c) => c.done).length}/${p.checks.length}`,
              issuedTo: p.issuedTo,
            })),
          ),
        };
      case "list_plant":
        return {
          ok: true,
          text: json(
            inProject(store.plant).map((p) => ({
              id: p.id,
              name: p.name,
              project: pname(p.projectId),
              owner: p.owner,
              approval: plantApproval(p),
              status: p.status,
              defect: p.defect || null,
              nextService: p.nextService,
              serviceOverdue: daysUntil(p.nextService) < 0,
              testAndTagDue: p.tagDue,
              tagOverdue: p.tagDue ? daysUntil(p.tagDue) < 0 : false,
              prestartToday: p.lastPrestart === today,
            })),
          ),
        };
      case "list_chemicals":
        return {
          ok: true,
          text: json(
            inProject(store.chemicals.filter(onRegister)).map((c) => ({
              id: c.id,
              name: c.name,
              project: pname(c.projectId),
              hazard: c.hazard,
              dangerousGood: dgState(c),
              adg: c.dg?.dg
                ? {
                    class: c.dg.dgClass,
                    un: c.dg.unNumber,
                    packingGroup: c.dg.packingGroup,
                  }
                : undefined,
              ghs: c.dg
                ? { signal: c.dg.signal, hazardStatements: c.dg.hStatements }
                : undefined,
              containsCrystallineSilica: c.dg?.silica
                ? c.dg.silica.contains
                : undefined,
              storedAt: c.location,
              status: c.status,
              sdsOnFile: c.hasSds && !!c.files?.length,
              sdsDate: c.sdsDate,
              sdsExpires: sdsExpires(c.sdsDate, c.sdsExpiry),
              sdsExpired: sdsOld(c.sdsDate, c.sdsExpiry),
            })),
          ),
        };
      case "list_inspections":
        return {
          ok: true,
          text: json(
            inProject(store.inspections).map((i) => ({
              id: i.id,
              title: i.title,
              project: pname(i.projectId),
              date: i.date,
              status: i.status,
              checked: `${i.items.filter((x) => x.result).length}/${i.items.length}`,
              failed: i.items
                .filter((x) => x.result === "fail")
                .map((x) => x.text),
              path: `/dashboard/inspections/${i.id}`,
            })),
          ),
        };
      case "list_incidents":
        return {
          ok: true,
          text: json(
            inProject(store.incidents)
              .filter((i) => !input.open_only || i.status !== "Closed")
              .map((i) => ({
                id: i.id,
                title: i.title,
                type: i.type,
                severity: i.severity,
                project: pname(i.projectId),
                date: i.date,
                status: i.status,
                notifiable:
                  i.notifiable === null
                    ? "not assessed"
                    : i.notifiable
                      ? "yes"
                      : "no",
                couldHaveBeen: i.potential ?? null,
                outcome: i.outcome ?? null,
                investigation: depthOf(i),
                nextToDo:
                  nextToDo(
                    i,
                    store.actions.filter((a) => actionFrom(a, "Incident", i)),
                  ) || null,
                cause: i.cause || null,
                openActions: store.actions.filter((a) => actionFrom(a, "Incident", i) && a.status === "Open").length,
                path: `/dashboard/incidents/${i.id}`,
              })),
          ),
        };
      case "list_actions":
        return {
          ok: true,
          text: json(
            inProject(store.actions)
              .filter((a) => !input.status || a.status === input.status)
              .map((a) => ({
                id: a.id,
                title: a.title,
                project: pname(a.projectId),
                owner: a.owner,
                due: a.due,
                status: a.status,
                overdue: a.status === "Open" && daysUntil(a.due) < 0,
                from: `${a.source}: ${a.sourceLabel}`,
              })),
          ),
        };
      case "list_meetings":
        return {
          ok: true,
          text: json(
            inProject(store.talks)
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 40)
              .map((t) => ({
                id: t.id,
                kind: t.kind ?? "Toolbox talk",
                topic: t.topic,
                project: pname(t.projectId),
                date: t.date,
                presenter: t.presenter,
                attended: `${t.attended.length} of ${t.expected.length}`,
              })),
          ),
        };
      case "list_defects":
        return {
          ok: true,
          text: json(
            inProject(store.defects)
              .filter((d) => !input.open_only || d.status !== "Closed")
              .map((d) => ({
                id: d.id,
                title: d.title,
                project: pname(d.projectId),
                location: d.location,
                priority: d.priority,
                assignee: d.assignee,
                due: d.due,
                overdue: d.status !== "Closed" && daysUntil(d.due) < 0,
                status: d.status,
              })),
          ),
        };
      case "list_rfis":
        return {
          ok: true,
          text: json(
            inProject(store.rfis).map((r) => ({
              id: r.id,
              number: r.number,
              subject: r.subject,
              project: pname(r.projectId),
              to: r.to,
              due: r.due,
              status: r.status,
              overdue: r.status === "Open" && daysUntil(r.due) < 0,
            })),
          ),
        };
      case "list_diary":
        return {
          ok: true,
          text: json(
            inProject(store.diaries)
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 12)
              .map((d) => ({
                id: d.id,
                date: d.date,
                project: pname(d.projectId),
                weather: d.weather,
                summary: d.summary,
                delays: d.delays || null,
                safety: d.safety || null,
                onSite: d.workers.length,
              })),
          ),
        };
      case "list_programme":
        return {
          ok: true,
          text: json(
            inProject(store.tasks)
              .sort((a, b) => a.start.localeCompare(b.start))
              .map((t) => ({
                id: t.id,
                name: t.name,
                project: pname(t.projectId),
                trade: t.trade,
                start: t.start,
                end: t.end,
                progress: `${t.progress}%`,
                needsSwms: t.needsSwms,
              })),
          ),
        };
      case "list_documents": {
        const id = s(input.project_id);
        return {
          ok: true,
          text: json(
            store.docs
              .filter((d) => !id || d.projectId === id || d.projectId === "all")
              .map((d) => ({
                id: d.id,
                title: d.title,
                category: d.category,
                appliesTo: pname(d.projectId),
                version: d.version,
                reviewDue: d.reviewDue,
                reviewOverdue: daysUntil(d.reviewDue) < 0,
                signedBy: d.signed.length,
              })),
          ),
        };
      }
      case "list_drawings":
        return {
          ok: true,
          text: json(
            inProject(store.drawings).map((d) => ({
              id: d.id,
              number: d.number,
              title: d.title,
              project: pname(d.projectId),
              currentRevision: d.revisions[0]?.rev,
            })),
          ),
        };
      case "list_notices": {
        const id = s(input.project_id);
        return {
          ok: true,
          text: json(
            store.notices
              .filter((n) => !id || n.projectId === id || n.projectId === "all")
              .map((n) => ({
                id: n.id,
                title: n.title,
                priority: n.priority,
                appliesTo: pname(n.projectId),
                date: n.date,
                readBy: n.readBy.length,
              })),
          ),
        };
      }
      case "list_visitors":
        return {
          ok: true,
          text: json(
            inProject(store.visitors)
              .sort((a, b) => b.inAt.localeCompare(a.inAt))
              .slice(0, 30)
              .map((v) => ({
                id: v.id,
                name: v.name,
                company: v.company,
                project: pname(v.projectId),
                host: v.host,
                signedIn: v.inAt,
                signedOut: v.outAt,
                inducted: v.inducted,
              })),
          ),
        };
      case "list_emergency": {
        const id = s(input.project_id);
        return {
          ok: true,
          text: json({
            projects: store.projects
              .filter((p) => !id || p.id === id)
              .map((p) => ({
                project: p.name,
                assemblyPoint: p.assembly || null,
                hospital: p.hospital || null,
                contact: p.emergencyContact || null,
                wardens: p.wardens || null,
              })),
            drills: store.drills
              .filter((d) => !id || d.projectId === id)
              .map((d) => ({
                kind: d.kind,
                project: pname(d.projectId),
                held: d.date,
                nextDue: d.nextDue,
                overdue: daysUntil(d.nextDue) < 0,
              })),
          }),
        };
      }
      case "safety_stats": {
        const id = s(input.project_id);
        const projects = store.projects.filter((p) => !id || p.id === id);
        const inc = store.incidents.filter((i) => !id || i.projectId === id);
        const hours = projects.reduce((n, p) => n + p.hours, 0);
        const lti = inc.filter((i) => i.lostTime).length;
        const recordable = inc.filter(isRecordable).length;
        const items = store.inspections
          .filter((i) => !id || i.projectId === id)
          .flatMap((i) => i.items);
        const pass = items.filter((x) => x.result === "pass").length;
        const failed = items.filter((x) => x.result === "fail").length;
        const acts = store.actions.filter((a) => !id || a.projectId === id);
        const active = store.swms.filter(
          (x) => x.status === "Active" && (!id || x.projectId === id),
        );
        const need = active.reduce((n, x) => n + x.required.length, 0);
        const got = active.reduce(
          (n, x) => n + x.required.filter((w) => x.signed.includes(w)).length,
          0,
        );
        const workers = store.workers.filter(
          (w) => !id || w.projects.includes(id),
        );
        const okWorkers = workers.filter(
          (w) => !w.tickets.some((t) => expiryOf(t.expires, 0) === "expired"),
        ).length;
        const pct = (a: number, b: number) =>
          b ? `${Math.round((a / b) * 100)}%` : "n/a";
        return {
          ok: true,
          text: json({
            scope: id ? pname(id) : "all projects",
            hoursWorked: hours,
            lostTimeInjuries: lti,
            recordableInjuries: recordable,
            LTIFR: hours ? +((lti * 1_000_000) / hours).toFixed(1) : "n/a",
            TRIFR: hours
              ? +((recordable * 1_000_000) / hours).toFixed(1)
              : "n/a",
            nearMissAndHazardReports: inc.filter(
              (i) => i.type === "Near miss" || i.type === "Hazard",
            ).length,
            openIncidents: inc.filter((i) => i.status !== "Closed").length,
            inspectionPassRate: pct(pass, pass + failed),
            actionsClosed: pct(
              acts.filter((a) => a.status === "Done").length,
              acts.length,
            ),
            overdueActions: acts.filter(
              (a) => a.status === "Open" && daysUntil(a.due) < 0,
            ).length,
            swmsSigned: pct(got, need),
            workersWithValidTickets: pct(okWorkers, workers.length),
          }),
        };
      }
      case "list_audit": {
        const id = s(input.project_id);
        return {
          ok: true,
          text: json(
            store.audit
              .filter((e) => !id || e.projectId === id || e.projectId === "all")
              .slice(0, 25)
              .map((e) => ({
                when: `${e.day} ${e.t}`,
                who: e.name,
                what: e.act,
                from: e.from,
                to: e.to,
                area: e.area,
              })),
          ),
        };
      }
      case "show_screen": {
        const path = s(input.path);
        if (!/^\/dashboard(\/[a-z0-9._~-]+)*\/?$/i.test(path))
          return fail("The path must be a WHSCOMPLY page starting with /dashboard/.");
        const title = s(input.title) || "Screen";
        return {
          ok: true,
          text: `The screen "${title}" (${path}) is now open in the chat and the user can see and use it. Say in one line what it is for, then stop and wait for them to say they are done. Do not claim anything was saved until you have looked it up.`,
          outcome: title,
          screen: { path, title },
        };
      }
      case "open_page": {
        const path = s(input.path);
        if (!/^\/dashboard(\/[a-z0-9._~-]+)*\/?$/i.test(path))
          return fail(
            "The path must be a WHSCOMPLY page starting with /dashboard/.",
          );
        return {
          ok: true,
          text: `Link shown to the user: ${path}`,
          outcome: s(input.label),
          link: { path, label: s(input.label) || "Open" },
        };
      }

      /* ---------- changes ---------- */
      case "create_action": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const title = s(input.title);
        const owner = s(input.owner);
        const due = s(input.due);
        if (!title || !owner)
          return fail("An action needs a title and an owner.");
        if (!isDate(due)) return fail("Due must be yyyy-mm-dd.");
        store.addAction({
          projectId,
          title,
          source: "Manual",
          sourceLabel: s(input.source_label) || "Raised by the Assistant",
          owner,
          due,
        });
        return {
          ok: true,
          text: `Action raised for ${owner}: ${title}, due ${due}.`,
          outcome: `Action raised for ${owner}`,
          link: { path: "/dashboard/actions", label: "Open actions" },
        };
      }
      case "set_action_status": {
        const a = store.actions.find((x) => x.id === s(input.action_id));
        if (!a) return fail("No action with that id. Call list_actions.");
        const status = oneOf(input.status, ["Open", "Done"] as const);
        if (!status) return fail("Status must be Open or Done.");
        if (a.status !== status) store.toggleAction(a.id);
        return {
          ok: true,
          text: `Action "${a.title}" is now ${status}.`,
          outcome: `Marked ${status}`,
          link: { path: "/dashboard/actions", label: "Open actions" },
        };
      }
      case "report_incident": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const type = oneOf(input.type, INCIDENT_TYPES);
        const severity = oneOf(input.severity, [
          "Low",
          "Medium",
          "High",
          "Extreme",
        ] as const);
        const title = s(input.title);
        const description = s(input.description);
        const location = s(input.location);
        if (!type || !severity)
          return fail("Type or severity is not one of the allowed values.");
        if (!title || !description || !location)
          return fail(
            "An incident needs a title, a location and a description.",
          );
        const date = s(input.date) || today;
        if (!isDate(date)) return fail("Date must be yyyy-mm-dd.");
        const time = s(input.time) || new Date().toTimeString().slice(0, 5);
        if (!isTime(time)) return fail("Time must be 24 hour, like 10:30.");
        const id = store.reportIncident({
          projectId,
          type: type as IncidentType,
          title,
          date,
          time,
          location,
          reporter: `${me.name} (via the Assistant)`,
          people: s(input.people),
          description,
          severity: severity as RiskLevel,
          immediate: s(input.immediate) || undefined,
          potential:
            (oneOf(input.potential, [
              "Low",
              "Medium",
              "High",
              "Extreme",
            ] as const) as RiskLevel | null) ?? (severity as RiskLevel),
        });
        return {
          ok: true,
          text: `Incident reported (${id}) as ${type}. Notifiability is not assessed, and photos, who was hurt and the cause are still to be recorded: a person must do that and progress it.`,
          outcome: `Reported: ${title}`,
          link: {
            path: `/dashboard/incidents/${id}`,
            label: "Open the incident",
          },
        };
      }
      case "add_risk": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const hazard = s(input.hazard);
        const category = RISK_CATEGORIES.find(
          (c) => norm(c) === norm(s(input.category)),
        );
        const l = num(input.likelihood, 1, 5);
        const c = num(input.consequence, 1, 5);
        if (
          !hazard ||
          !category ||
          l === null ||
          c === null ||
          !s(input.controls) ||
          !s(input.owner)
        )
          return fail(
            "A risk needs a hazard, category, likelihood and consequence (1 to 5), controls and an owner.",
          );
        const rl = num(input.residual_likelihood, 1, 5) ?? Math.max(1, l - 1);
        const rc = num(input.residual_consequence, 1, 5) ?? c;
        const review = s(input.review) || addDays(30);
        if (!isDate(review)) return fail("Review must be yyyy-mm-dd.");
        store.addRisk({
          projectId,
          hazard,
          category,
          likelihood: l,
          consequence: c,
          controls: s(input.controls),
          resL: Math.min(rl, l),
          resC: Math.min(rc, c),
          owner: s(input.owner),
          review,
          status: "Open",
        });
        return {
          ok: true,
          text: `Risk added: ${hazard} (${rating(l, c)} before controls).`,
          outcome: "Added to the risk register",
          link: { path: "/dashboard/risks", label: "Open the risk register" },
        };
      }
      case "schedule_talk": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const topic = s(input.topic);
        const date = s(input.date);
        if (!topic || !isDate(date))
          return fail("A topic and a yyyy-mm-dd date are needed.");
        const kind = (oneOf(input.kind, [
          "Toolbox talk",
          "Pre-start meeting",
          "WHS committee",
          "Coordination meeting",
        ] as const) ?? "Toolbox talk") as MeetingKind;
        const wanted = s(input.template);
        const tpl = wanted ? meetingTemplatesOf(store.formDefs, kind).find((d) => d.id === wanted || norm(d.name) === norm(wanted)) : undefined;
        if (wanted && !tpl)
          return fail(`No published ${kind.toLowerCase()} template called that. Available: ${meetingTemplatesOf(store.formDefs, kind).map((d) => d.name).join(", ") || "none"}. Call list_forms.`);
        const talkId = store.addTalk({
          projectId,
          kind,
          ...(tpl ? { templateId: tpl.id, templateName: tpl.name } : {}),
          topic,
          date,
          presenter:
            s(input.presenter) ||
            store.projects.find((p) => p.id === projectId)?.manager ||
            "Site manager",
          notes: s(input.notes),
        });
        return {
          ok: true,
          text: `${kind} scheduled: ${topic} on ${date}.`,
          outcome: `${kind} scheduled`,
          link: {
            path: meetingHref({ id: talkId, kind }),
            label: "Open it",
          },
        };
      }
      case "log_defect": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const priority = oneOf(input.priority, [
          "Low",
          "Medium",
          "High",
          "Critical",
        ] as const);
        const due = s(input.due);
        if (!priority || !isDate(due))
          return fail("Priority or due date is not valid.");
        if (
          !s(input.title) ||
          !s(input.description) ||
          !s(input.location) ||
          !s(input.assignee)
        )
          return fail(
            "A defect needs a title, description, location and assignee.",
          );
        store.add(
          "defects",
          {
            projectId,
            title: s(input.title),
            description: s(input.description),
            location: s(input.location),
            priority,
            assignee: s(input.assignee),
            due,
            raised: today,
            raisedBy: `${me.name} (via the Assistant)`,
            status: "Open",
            files: [],
          },
          {
            area: "Defects",
            projectId,
            act: `logged the defect ${s(input.title)}`,
            to: "Open",
          },
        );
        return {
          ok: true,
          text: `Defect logged: ${s(input.title)}.`,
          outcome: "Defect logged",
          link: { path: "/dashboard/defects", label: "Open defects" },
        };
      }
      case "set_defect_status": {
        const d = store.defects.find((x) => x.id === s(input.defect_id));
        if (!d) return fail("No defect with that id. Call list_defects.");
        const status = oneOf(input.status, [
          "Open",
          "In progress",
          "Ready to inspect",
          "Closed",
        ] as const);
        if (!status) return fail("Status is not one of the allowed values.");
        store.patch(
          "defects",
          d.id,
          { status },
          {
            area: "Defects",
            projectId: d.projectId,
            act: `moved the defect ${d.title} to ${status}`,
            from: d.status,
            to: status,
          },
        );
        return {
          ok: true,
          text: `Defect "${d.title}" is now ${status}.`,
          outcome: `Moved to ${status}`,
          link: { path: "/dashboard/defects", label: "Open defects" },
        };
      }
      case "raise_rfi": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const due = s(input.due);
        if (
          !s(input.subject) ||
          !s(input.question) ||
          !s(input.to) ||
          !isDate(due)
        )
          return fail(
            "An RFI needs a subject, question, who it is to and a yyyy-mm-dd due date.",
          );
        const n =
          store.rfis.filter((r) => r.projectId === projectId).length + 11;
        const number = `RFI-${String(n).padStart(3, "0")}`;
        store.add(
          "rfis",
          {
            projectId,
            number,
            subject: s(input.subject),
            question: s(input.question),
            raisedBy: `${me.name} (via the Assistant)`,
            to: s(input.to),
            due,
            status: "Open",
            answer: "",
          },
          {
            area: "RFIs",
            projectId,
            act: `raised an RFI: ${s(input.subject)}`,
            to: "Open",
          },
        );
        return {
          ok: true,
          text: `${number} raised: ${s(input.subject)}.`,
          outcome: `${number} raised`,
          link: { path: "/dashboard/rfis", label: "Open RFIs" },
        };
      }
      case "add_diary_entry": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const date = s(input.date) || today;
        if (!isDate(date)) return fail("Date must be yyyy-mm-dd.");
        if (!s(input.summary) || !s(input.work_done))
          return fail("A diary entry needs a summary and the work done.");
        const weather = (oneOf(input.weather, WEATHER) ?? "Fine") as Weather;
        store.add(
          "diaries",
          {
            projectId,
            date,
            weather,
            temp: null,
            summary: s(input.summary),
            workDone: s(input.work_done),
            delays: s(input.delays),
            safety: s(input.safety_notes),
            workers:
              store.projects.find((p) => p.id === projectId)?.onSite ?? [],
            author: `${me.name} (via the Assistant)`,
            files: [],
          },
          {
            area: "Diary",
            projectId,
            act: `wrote the site diary for ${fmtDate(date)}`,
            to: "Recorded",
          },
        );
        return {
          ok: true,
          text: "Diary entry saved.",
          outcome: "Diary entry saved",
          link: { path: "/dashboard/diary", label: "Open the diary" },
        };
      }
      case "post_notice": {
        const id = s(input.project_id);
        if (id !== "all" && !store.projects.some((p) => p.id === id))
          return fail(`${BAD_PROJECT} Or use "all".`);
        const priority = oneOf(input.priority, [
          "Info",
          "Important",
          "Safety alert",
        ] as const);
        if (!priority || !s(input.title) || !s(input.body))
          return fail("A notice needs a title, a message and a priority.");
        store.add(
          "notices",
          {
            projectId: id,
            title: s(input.title),
            body: s(input.body),
            priority,
            author: `${me.name} (via the Assistant)`,
            date: today,
            pinned: priority === "Safety alert",
            readBy: [],
          },
          {
            area: "Notices",
            projectId: id,
            act: `posted the notice ${s(input.title)}`,
            to: priority,
          },
        );
        return {
          ok: true,
          text: `Notice posted: ${s(input.title)}.`,
          outcome: "Notice posted",
          link: { path: "/dashboard/notices", label: "Open notices" },
        };
      }
      case "sign_on_worker":
      case "sign_off_worker": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const w = store.workers.find((x) => x.id === s(input.worker_id));
        if (!w) return fail("No worker with that id. Call list_workers.");
        if (name === "sign_off_worker") {
          store.signOff(projectId, w.id);
          return {
            ok: true,
            text: `${w.name} signed off at ${pname(projectId)}.`,
            outcome: `${w.name} signed off`,
            link: {
              path: `/dashboard/projects/${projectId}`,
              label: "Open site access",
            },
          };
        }
        if (!w.projects.includes(projectId))
          return fail(
            `${w.name} is not allocated to ${pname(projectId)}. A subcontractor's worker is requested through the portal, then approved on the project's Site access tab.`,
          );
        const sub =
          w.company === "own"
            ? undefined
            : store.subs.find((x) => x.id === w.company);
        const blockers = signOnBlockers(
          w,
          projectId,
          sub,
          w.company === "own" ||
            siteOnboardingOk(store.siteOnboardings, w.company, projectId),
          workerRequirementsFor(store.settings.requirements, projectId, w.company),
          workerInductionState(store, w.id, projectId, todayISO()),
        );
        if (blockers.length)
          return fail(
            `${w.name} cannot be signed on at ${pname(projectId)}: ${blockers.join("; ").toLowerCase()}. Approvals and inductions are completed by a person on the project's Site access tab at /dashboard/projects/${projectId}.`,
          );
        store.signOn(projectId, w.id);
        return {
          ok: true,
          text: `${w.name} signed on at ${pname(projectId)}.`,
          outcome: `${w.name} signed on`,
          link: {
            path: `/dashboard/projects/${projectId}`,
            label: "Open site access",
          },
        };
      }
      case "add_programme_task": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const start = s(input.start);
        const end = s(input.end);
        if (!s(input.name) || !s(input.trade) || !isDate(start) || !isDate(end))
          return fail(
            "A task needs a name, trade and yyyy-mm-dd start and finish dates.",
          );
        if (end < start)
          return fail("The finish date is before the start date.");
        store.add(
          "tasks",
          {
            projectId,
            name: s(input.name),
            trade: s(input.trade),
            start,
            end,
            progress: 0,
            needsSwms: input.needs_swms === true,
          },
          {
            area: "Programme",
            projectId,
            act: `added the task ${s(input.name)}`,
            to: `${fmtDate(start)} to ${fmtDate(end)}`,
          },
        );
        return {
          ok: true,
          text: `Task added: ${s(input.name)}.`,
          outcome: "Added to the programme",
          link: { path: "/dashboard/programme", label: "Open the programme" },
        };
      }
      case "sign_in_visitor": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        if (
          !s(input.name) ||
          !s(input.company) ||
          !s(input.purpose) ||
          !s(input.host)
        )
          return fail("A visitor needs a name, company, purpose and host.");
        store.signInVisitor({
          projectId,
          name: s(input.name),
          company: s(input.company),
          purpose: s(input.purpose),
          host: s(input.host),
          inducted: input.inducted === true,
        });
        return {
          ok: true,
          text: `${s(input.name)} signed in at ${pname(projectId)}${input.inducted === true ? "" : ", and needs an escort because they have not been inducted"}.`,
          outcome: `${s(input.name)} signed in`,
          link: {
            path: `/dashboard/projects/${projectId}`,
            label: "Open site access",
          },
        };
      }
      case "request_permit": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const kind = (Object.keys(PERMIT_CHECKS) as PermitKind[]).find(
          (k) => norm(k) === norm(s(input.kind)),
        );
        const from = s(input.from);
        const until = s(input.until);
        if (!kind)
          return fail("That permit type is not one of the allowed values.");
        if (
          !s(input.title) ||
          !s(input.location) ||
          !s(input.issued_to) ||
          !isDate(from) ||
          !isDate(until)
        )
          return fail(
            "A permit needs the work, location, who it is issued to and yyyy-mm-dd dates.",
          );
        if (until < from)
          return fail("The valid-until date is before the start.");
        const id = store.addPermit({
          projectId,
          kind,
          title: s(input.title),
          location: s(input.location),
          requestedBy: `${me.name} (via the Assistant)`,
          issuedTo: s(input.issued_to),
          from,
          until,
        });
        return {
          ok: true,
          text: `Permit requested (${id}). Its ${PERMIT_CHECKS[kind].length} safety checks are unticked: a person must tick them on site and approve it. Do not tell the user the work may start.`,
          outcome: `${kind} permit requested`,
          link: { path: "/dashboard/permits", label: "Open permits" },
        };
      }
      case "start_inspection": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const names = inspectionTemplatesOf(store.formDefs).map((d) => d.name);
        const kind = names.find((n) => norm(n) === norm(s(input.kind)));
        if (!kind)
          return fail(`The checklist must be one of: ${names.join(", ")}.`);
        if (!s(input.inspector)) return fail("An inspector is needed.");
        const id = store.startInspection(projectId, kind, s(input.inspector));
        return {
          ok: true,
          text: `${kind} started (${id}), blank. Results must be recorded by a person on site.`,
          outcome: `${kind} started`,
          link: {
            path: `/dashboard/inspections/${id}`,
            label: "Open the inspection",
          },
        };
      }

      case "list_forms": {
        const rows = listForms(store.formDefs, { type: s(input.type), status: s(input.status) });
        return { ok: true, text: rows.length ? json(rows) : "No forms match." };
      }
      case "draft_form": {
        if (!canManageForms(store)) return fail(FORMS_ADMIN_ONLY);
        const r = draftFromTool(input, today);
        if (!r.ok) return fail(r.error);
        store.saveFormDef(r.def, "drafted");
        const page = formPageFor(r.type);
        return {
          ok: true,
          text: `Drafted the ${r.type.toLowerCase()} "${r.def.name}" (${r.questions} question${r.questions === 1 ? "" : "s"}, id ${r.def.id}). It is a DRAFT: it cannot be used until a person opens it at ${page}, checks it and publishes it. Do not say it is ready to use.${r.problems.length ? ` It still needs fixing before it can be published: ${r.problems.join(" ")}` : ""}`,
          outcome: `Drafted ${r.def.name}, for a person to check and publish`,
          link: { path: page, label: "Open it to check and publish" },
        };
      }
      case "start_form": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const def = findPublished(store.formDefs, s(input.form));
        if (!def) return fail("No published form with that id or name. Call list_forms (type Form). A draft cannot be started until a person publishes it.");
        const snap = snapshotOf(def);
        store.add(
          "formRuns",
          { projectId, templateId: def.id, version: snap.version, title: s(input.title) || def.name, snapshot: snap.sections, location: s(input.location), by: me.name, date: today, status: "In progress", answers: {} },
          { area: "Forms", projectId, act: `started ${s(input.title) || def.name}`, to: "In progress" },
        );
        return {
          ok: true,
          text: `${def.name} started on ${pname(projectId)}, blank. It is in progress under Forms, Completed, for a person to fill in on site. You cannot record answers.`,
          outcome: `${def.name} started`,
          link: { path: "/dashboard/forms", label: "Open Forms" },
        };
      }
      /* ---------- the wider platform ---------- */
      case "get_project": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const p = store.projects.find((x) => x.id === projectId)!;
        const list = checks(p, today);
        const score = completeness(list);
        return {
          ok: true,
          text: json({
            id: p.id,
            name: p.name,
            address: fullAddress(p),
            client: p.client,
            manager: p.manager,
            status: p.closedAt ? "Archived" : p.status,
            stage: p.stage,
            start: p.start,
            assemblyPoint: p.assembly,
            hospital: p.hospital,
            emergencyContact: p.emergencyContact,
            wardens: p.wardens,
            levelsAndAreas: p.locations,
            details: p.details ?? {},
            fileComplete: `${score.pct}% (${score.done} of ${score.total})`,
            stillMissing: list.filter((c) => !c.done).map((c) => c.label),
          }),
        };
      }
      case "list_waste_loads": {
        if (!store.settings.modules?.environment)
          return { ok: true, text: "Environment and waste is switched off for this workspace, so there are no waste loads. Only a person can switch it on, in Settings." };
        const id = s(input.project_id);
        const a = adapterFor(store.env.config.jurisdiction);
        const rows = store.env.movements
          .filter((m) => !m.deletedAt && (!id || m.projectId === id))
          .slice(0, 60)
          .map((m) => ({
            id: m.id,
            project: pname(m.projectId),
            date: m.date,
            material: a.materials.find((x) => x.id === m.materialId)?.name ?? m.materialId,
            tonnes: m.tonnes,
            weightBasis: m.tonnesBasis,
            destination: m.destination,
            facility: store.env.facilities.find((f) => f.id === m.facilityId)?.name ?? "none recorded",
            status: m.status,
            checks: m.checks?.level ?? "not run",
            problems: (m.checks?.items ?? []).filter((i) => i.level === "fail").map((i) => i.reason),
          }));
        return {
          ok: true,
          text: json({
            loads: rows,
            facilities: store.env.facilities.filter((f) => !f.deletedAt).map((f) => ({ name: f.name, type: f.type, verified: !!f.verifiedAt })),
          }),
        };
      }
      case "create_project": {
        if (!canCreateProjects(store)) return fail(ADMIN_ONLY_PROJECTS);
        const name = s(input.name);
        const address = s(input.address);
        const client = s(input.client);
        const manager = s(input.manager);
        if (!name || !address || !client || !manager) return fail("A project needs a name, address, client and site manager.");
        if (store.projects.some((x) => norm(x.name) === norm(name))) return fail(`A project called ${name} already exists. Use update_project to change it.`);
        const status = oneOf(input.status, STATUSES) ?? "Starting";
        const start = s(input.start);
        if (start && !isDate(start)) return fail("Start must be yyyy-mm-dd.");
        const postcode = s(input.postcode);
        if (postcode && !/^\d{4}$/.test(postcode)) return fail("The postcode must be four digits.");
        const state = s(input.state).toUpperCase();
        const details = {
          ...(s(input.suburb) ? { suburb: s(input.suburb) } : {}),
          ...(state ? { state } : {}),
          ...(postcode ? { postcode } : {}),
          ...(s(input.project_type) ? { type: s(input.project_type) } : {}),
          ...(s(input.scope) ? { scope: s(input.scope) } : {}),
        };
        const id = store.addProject({ name, address, client, manager, stage: s(input.stage), status, ...(start ? { start } : {}), ...(Object.keys(details).length ? { details } : {}) });
        return {
          ok: true,
          text: `Project created: ${name} (${id}). Its project file is mostly empty: call get_project to see what is missing.`,
          outcome: `Created ${name}`,
          link: { path: `/dashboard/projects/${id}`, label: "Open the project" },
        };
      }
      case "update_project": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const p = store.projects.find((x) => x.id === projectId)!;
        if (p.closedAt) return fail("That project is closed and stored, so it is read-only. A person can reopen it.");
        const patch: Partial<typeof p> = {};
        const details = { ...(p.details ?? {}) };
        const setTop = (k: "stage" | "client" | "manager" | "assembly" | "hospital" | "emergencyContact", v: string) => {
          if (v) patch[k] = v;
        };
        setTop("stage", s(input.stage));
        setTop("client", s(input.client));
        setTop("manager", s(input.manager));
        setTop("assembly", s(input.assembly_point));
        setTop("hospital", s(input.hospital));
        setTop("emergencyContact", s(input.emergency_contact));
        const status = s(input.status);
        if (status) {
          const ok = oneOf(status, STATUSES);
          if (!ok) return fail(`Status must be one of: ${STATUSES.join(", ")}.`);
          patch.status = ok;
        }
        const end = s(input.planned_end);
        if (end && !isDate(end)) return fail("Planned completion must be yyyy-mm-dd.");
        const setD = (k: "supervisor" | "safetyOfficer" | "plannedEnd" | "workingHours" | "hazards" | "siteRules" | "scope" | "notes", v: string) => {
          if (v) details[k] = v;
        };
        setD("supervisor", s(input.supervisor));
        setD("safetyOfficer", s(input.safety_officer));
        setD("plannedEnd", end);
        setD("workingHours", s(input.working_hours));
        setD("hazards", s(input.hazards));
        setD("siteRules", s(input.site_rules));
        setD("scope", s(input.scope));
        setD("notes", s(input.notes));
        if (s(input.hazards)) details.noKnownHazards = false;
        if (!Object.keys(patch).length && JSON.stringify(details) === JSON.stringify(p.details ?? {})) return fail("Nothing to change: give at least one field to update.");
        store.updateProject(projectId, { ...patch, details }, `the details of ${p.name}`);
        return {
          ok: true,
          text: `Updated ${p.name}.`,
          outcome: `Updated ${p.name}`,
          link: { path: `/dashboard/projects/${projectId}`, label: "Open the project" },
        };
      }
      case "add_subcontractor": {
        const name = s(input.name);
        if (!name || !s(input.trade) || !s(input.contact) || !s(input.phone)) return fail("A subcontractor needs a name, trade, contact and phone.");
        if (store.subs.some((x) => norm(x.name) === norm(name))) return fail(`${name} is already a subcontractor. Call list_subcontractors for its id.`);
        const email = s(input.email);
        if (email && !/^\S+@\S+\.\S+$/.test(email)) return fail("The email does not look right.");
        const id = store.addSub({ name, trade: s(input.trade), contact: s(input.contact), phone: s(input.phone), projects: [], ...(email ? { email } : {}) });
        return {
          ok: true,
          text: `${name} added as a subcontractor (${id}). They are not approved: a person does that after prequalification.`,
          outcome: `${name} added`,
          link: { path: "/dashboard/subcontractors", label: "Open subcontractors" },
        };
      }
      case "invite_subcontractor_to_project": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const sub = store.subs.find((x) => x.id === s(input.subcontractor_id));
        if (!sub) return fail("No subcontractor with that id. Call list_subcontractors.");
        if (store.projects.find((x) => x.id === projectId)?.closedAt) return fail("That project is closed and stored.");
        if (sub.projects.includes(projectId)) return fail(`${sub.name} is already on ${pname(projectId)}.`);
        if (store.invites.some((i) => i.subId === sub.id && i.projectId === projectId && i.status === "Pending")) return fail(`${sub.name} already has a pending invitation to ${pname(projectId)}.`);
        const full = subCapReason(store, [projectId], sub.id);
        if (full) return fail(full);
        store.inviteSub(sub.id, projectId);
        return {
          ok: true,
          text: `${sub.name} invited to ${pname(projectId)}. They need to accept it from their portal.`,
          outcome: `${sub.name} invited`,
          link: { path: "/dashboard/subcontractors", label: "Open subcontractors" },
        };
      }
      case "add_worker": {
        const name = s(input.name);
        if (!name || !s(input.role) || !s(input.phone)) return fail("A worker needs a name, role and phone.");
        const company = s(input.company);
        if (company !== "own" && !store.subs.some((x) => x.id === company)) return fail('Company must be "own" or a subcontractor id from list_subcontractors.');
        const ids = Array.isArray(input.project_ids) ? input.project_ids.map(s).filter(Boolean) : [];
        const bad = ids.find((id) => !store.projects.some((p) => p.id === id));
        if (bad) return fail(`No project with the id ${bad}. Call list_projects.`);
        const full = workerCapReason(store, company, ids);
        if (full) return fail(full);
        const id = store.addWorker({ name, role: s(input.role), company, phone: s(input.phone), projects: ids });
        return {
          ok: true,
          text: `${name} added (${id})${ids.length ? ` and assigned to ${ids.map(pname).join(", ")}` : ""}. Their onboarding is not finished (white card and the licences their role needs, with a photo of each) and they are not inducted: a person does those. They cannot be approved or sign on until then.`,
          outcome: `${name} added`,
          link: { path: "/dashboard/people", label: "Open workers" },
        };
      }
      case "add_chemical": {
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const hazard = oneOf(input.hazard, HAZARD_CLASSES);
        if (!hazard) return fail(`Hazard must be one of: ${HAZARD_CLASSES.join(", ")}.`);
        if (!s(input.name) || !s(input.supplier) || !s(input.quantity) || !s(input.location)) return fail("A chemical needs a name, supplier, quantity and location.");
        const hasSds = input.has_sds === true;
        store.addChemical({
          projectId,
          name: s(input.name),
          supplier: s(input.supplier),
          hazard,
          quantity: s(input.quantity),
          location: s(input.location),
          hasSds,
          sdsDate: null,
          controls: s(input.controls),
        });
        return {
          ok: true,
          text: `${s(input.name)} added to the chemicals register at ${pname(projectId)}.${hasSds ? "" : " No safety data sheet is on file: one must be obtained and attached."}`,
          outcome: `${s(input.name)} added`,
          link: { path: "/dashboard/chemicals", label: "Open chemicals" },
        };
      }
      case "advance_incident": {
        const inc = store.incidents.find((x) => x.id === s(input.incident_id));
        if (!inc) return fail("No incident with that id. Call list_incidents.");
        const to = oneOf(input.status, ["Investigating", "Corrective actions"] as const);
        if (!to) return fail("Status must be Investigating or Corrective actions. Closing an incident is for a person.");
        if (INCIDENT_FLOW.indexOf(to) <= INCIDENT_FLOW.indexOf(inc.status)) return fail(`That incident is already at ${inc.status}.`);
        store.advanceIncident(inc.id, to);
        return {
          ok: true,
          text: `"${inc.title}" moved to ${to}.`,
          outcome: `Incident moved to ${to}`,
          link: { path: `/dashboard/incidents/${inc.id}`, label: "Open the incident" },
        };
      }
      case "capture_waste_load": {
        if (!store.settings.modules?.environment) return fail("Environment and waste is switched off. Only a person can switch it on, in Settings, then Modules.");
        const projectId = pidIn(store, input);
        if (!projectId) return fail(BAD_PROJECT);
        const a = adapterFor(store.env.config.jurisdiction);
        const materialId = matchMaterial(s(input.material), a);
        if (!materialId) return fail(`Could not match "${s(input.material)}" to a material. Use one of: ${a.materials.map((m) => m.name).join(", ")}.`);
        const quantity = Number(input.quantity);
        if (!(quantity > 0)) return fail("Quantity must be more than zero.");
        const unit = oneOf(input.unit, ["t", "m3", "bin"] as const);
        if (!unit) return fail("Unit must be t, m3 or bin.");
        const binM3 = Number(input.bin_m3);
        if (unit === "bin" && !(binM3 > 0)) return fail("Give the bin size in cubic metres (bin_m3).");
        const destination = oneOf(input.destination, ["Landfill", "Recycler", "Reuse on site", "Reuse off site", "Transfer station"] as const);
        if (!destination) return fail("Destination must be Landfill, Recycler, Reuse on site, Reuse off site or Transfer station.");
        const date = s(input.date) || today;
        if (!isDate(date)) return fail("Date must be yyyy-mm-dd.");
        const facilityName = s(input.facility);
        const facilityId = facilityName ? matchByName(facilityName, store.env.facilities.filter((f) => !f.deletedAt)) : "";
        if (facilityName && !facilityId) return fail(`No facility called "${facilityName}" is on record. Facilities: ${store.env.facilities.filter((f) => !f.deletedAt).map((f) => f.name).join(", ") || "none"}. A person adds new ones, with their licence details, on the Facilities page.`);
        const carrierName = s(input.carrier);
        const carrierId = carrierName ? matchByName(carrierName, store.subs) : "";
        if (carrierName && !carrierId) return fail(`No subcontractor called "${carrierName}". Call list_subcontractors.`);
        const cost = input.cost === undefined || input.cost === null ? null : Number(input.cost);
        let loadId = "";
        const err = store.envDo(`recorded a ${s(input.material).toLowerCase()} waste load`, projectId, (env, ctx) => {
          const r = captureMovement(
            env,
            {
              projectId,
              date,
              time: new Date().toTimeString().slice(0, 5),
              materialId,
              quantity,
              unit,
              ...(unit === "bin" ? { binM3 } : {}),
              weighbridge: unit === "t" && input.weighbridge === true,
              ticketNo: s(input.ticket_no),
              carrierId,
              vehicle: "Skip truck",
              vehicleRego: "",
              facilityId,
              destination,
              cost: cost !== null && Number.isFinite(cost) ? cost : null,
              distanceKm: null,
              sheetingM2: null,
              notes: "Recorded by the Assistant",
              files: [],
            },
            ctx,
          );
          loadId = r.movement.id;
          return r.env;
        });
        if (err) return fail(err);
        const m = store.env.movements.find((x) => x.id === loadId);
        return {
          ok: true,
          text: `Waste load recorded (${loadId}). It is saved as a record to check, not verified. A person must confirm its waste class, record any EPA tracking and verify it.`,
          outcome: "Waste load recorded",
          link: { path: m ? `/dashboard/environment/loads/${loadId}` : "/dashboard/environment/loads", label: "Open the load" },
        };
      }
    }
  } catch (e) {
    return fail(
      `That failed: ${e instanceof Error ? e.message : "unknown error"}.`,
    );
  }
  return fail(`Unknown tool ${name}.`);
}
