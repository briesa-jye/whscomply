import { actionFrom } from "./links";
import { checkQueue, hrwReminder } from "./hrw-worker";
import { todayISO } from "./format";
import { siteS11 } from "./schedule11";
import { plantLaterDocs, readingLeft, readingTone } from "./plant-types";
import {
  daysUntil,
  expiryOf,
  sdsExpires,
  SDS_SOON_DAYS,
  meetingDue,
  meetingHref,
  meetingStatus,
  plantApproval,
  type Action,
  type Chemical,
  type Defect,
  type Inspection,
  type InspectionSchedule,
  type Rfi,
  type SiteOnboarding,
  type SiteRequest,
  type Doc,
  type Drill,
  type Permit,
  type Plant,
  type Visitor,
  type Incident,
  type Invite,
  type Risk,
  type Subcontractor,
  type Swms,
  type Talk,
  type Worker,
  type ProgTask,
  type Submittal,
  type FormRun,
} from "./data";
import { nextToDo } from "./incidents";
import { submittalCourt } from "./submittals";
import { daysBetween, type InductionReminder } from "./induction";

export type Attention = {
  id: string;
  kind:
    | "ticket"
    | "insurance"
    | "swms"
    | "action"
    | "risk"
    | "incident"
    | "talk"
    | "permit"
    | "plant"
    | "chemical"
    | "drill"
    | "doc"
    | "visitor"
    | "defect"
    | "rfi"
    | "inspection"
    | "invite"
    | "request"
    | "environment"
    | "task"
    | "submittal"
    | "form"
    | "timesheet"
    | "tender"
    | "induction";
  title: string;
  where: string;
  due: string;
  href: string;
  tone: "owed" | "neutral";
  /** lower sorts first */
  rank: number;
  who: string;
  projectId?: string;
};

const dueText = (d: number) =>
  d < 0
    ? `Overdue ${-d} day${d === -1 ? "" : "s"}`
    : d === 0
      ? "Due today"
      : `In ${d} day${d === 1 ? "" : "s"}`;

type Input = {
  workers: Worker[];
  subs: Subcontractor[];
  swms: Swms[];
  invites: Invite[];
  actions: Action[];
  risks: Risk[];
  incidents: Incident[];
  talks: Talk[];
  permits: Permit[];
  plant: Plant[];
  chemicals: Chemical[];
  /** the builder's own chemicals waiting for approval */
  pendingChemicals: Chemical[];
  drills: Drill[];
  docs: Doc[];
  visitors: Visitor[];
  defects: Defect[];
  rfis: Rfi[];
  /** the programme, submittals, forms in progress and timesheets to approve. Optional so older callers still work. */
  tasks?: ProgTask[];
  submittals?: Submittal[];
  formRuns?: FormRun[];
  timesheetsToApprove?: { week: string; count: number; projectId?: string }[];
  /** who has to redo a site induction, and whose runs out soon (from `inductionReminders`). Optional so older callers still work. */
  inductionReminders?: InductionReminder[];
  schedules: InspectionSchedule[];
  inspections: Inspection[];
  requests: SiteRequest[];
  onboardings: SiteOnboarding[];
  warnDays: number;
  notify: {
    tickets: boolean;
    insurances: boolean;
    actions: boolean;
    incidents: boolean;
  };
  projectName: (id: string) => string;
  workerName: (id: string) => string;
  subName: (id: string) => string;
};

const ini = (n: string) =>
  n
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

export function attentionFor(i: Input): Attention[] {
  const out: Attention[] = [];

  if (i.notify.tickets)
    for (const w of i.workers)
      for (const t of w.tickets) {
        // high risk work licences and cards are reminded at 90, 30 and 7 days; each stage is its own item so it is raised again
        const hrw = hrwReminder(t);
        const e = hrw ? (hrw.expired ? "expired" : hrw.band ? "soon" : "valid") : expiryOf(t.expires, i.warnDays);
        if (e !== "soon" && e !== "expired") continue;
        const d = daysUntil(t.expires as string);
        out.push({
          id: hrw?.band ? `t-${t.id}-${hrw.band}` : `t-${t.id}`,
          kind: "ticket",
          title: `${w.name}, ${t.kind}`,
          where:
            e === "expired"
              ? "Expired. Flag at sign-on"
              : hrw?.band
                ? `Licence expiring: ${hrw.band}-day reminder`
                : "Ticket expiring",
          due: e === "expired" ? `Expired ${-d} days ago` : `In ${d} days`,
          href: "/dashboard/people",
          tone: "owed",
          rank: d,
          who: ini(w.name),
        });
      }

  // new licences and cards that nobody has checked yet: until they are, the worker cannot sign on
  const waiting = i.notify.tickets ? checkQueue(i.workers).filter((c) => c.group === "new") : [];
  if (waiting.length)
    out.push({
      id: "licence-checks",
      kind: "ticket",
      title: `${waiting.length} ${waiting.length === 1 ? "licence or card" : "licences and cards"} to check`,
      where: "Not checked yet. Blocks sign-on",
      due: "Before the work",
      href: "/dashboard/people/checks",
      tone: "owed",
      // like an approval waiting for review: it stops work today, so it sits with the approvals, ahead of anything overdue by days
      rank: -700,
      who: "LC",
    });

  for (const r of i.inductionReminders ?? []) {
    const again = r.redo.length + r.expired.length;
    if (again)
      out.push({
        id: `induction-redo-${r.projectId}`,
        kind: "induction",
        title: `${again} ${again === 1 ? "worker has" : "workers have"} to redo the site induction`,
        where: `${i.projectName(r.projectId)}. ${r.redo.length ? `${r.redo.length} after a change` : ""}${r.redo.length && r.expired.length ? ", " : ""}${r.expired.length ? `${r.expired.length} expired` : ""}. Blocks sign-on`,
        due: "Before they sign on",
        href: "/dashboard/inductions",
        tone: "owed",
        // like a licence waiting to be checked: it stops sign-on today
        rank: -600,
        who: "IN",
        projectId: r.projectId,
      });
    if (r.soon.length) {
      const next = r.soon.reduce((a, b) => (b.expires < a.expires ? b : a));
      const d = daysBetween(todayISO(), next.expires);
      out.push({
        id: `induction-soon-${r.projectId}`,
        kind: "induction",
        title: `${r.soon.length} site ${r.soon.length === 1 ? "induction runs" : "inductions run"} out soon`,
        where: `${i.projectName(r.projectId)}. ${i.workerName(next.workerId)}${r.soon.length > 1 ? " and others" : ""}`,
        due: dueText(d),
        href: "/dashboard/inductions",
        tone: "neutral",
        rank: d,
        who: "IN",
        projectId: r.projectId,
      });
    }
  }

  if (i.notify.insurances)
    for (const s of i.subs)
      for (const d of s.docs) {
        const e = expiryOf(d.expires, i.warnDays);
        if (e !== "soon" && e !== "expired") continue;
        const n = daysUntil(d.expires as string);
        out.push({
          id: `d-${d.id}`,
          kind: "insurance",
          title: `${s.name}, ${d.kind}`,
          where:
            e === "expired"
              ? "Expired. Subcontractor on site"
              : "Document expiring",
          due: e === "expired" ? `Expired ${-n} days ago` : `In ${n} days`,
          href: "/dashboard/subcontractors",
          tone: "owed",
          rank: n,
          who: ini(s.name),
        });
      }

  for (const s of i.swms) {
    if (s.status !== "Active") continue;
    const owed = s.required.filter((w) => !s.signed.includes(w)).length;
    if (!owed) continue;
    out.push({
      id: `sw-${s.id}`,
      kind: "swms",
      title: `${s.title}: ${owed} unsigned`,
      where: i.projectName(s.projectId),
      due: "Before work starts",
      href: `/dashboard/swms/${s.id}`,
      tone: "owed",
      rank: -1,
      who: ini(s.owner),
      projectId: s.projectId,
    });
  }

  if (i.notify.actions)
    for (const a of i.actions) {
      if (a.status !== "Open") continue;
      const d = daysUntil(a.due);
      if (d > 7) continue;
      out.push({
        id: `a-${a.id}`,
        kind: "action",
        title: a.title,
        where: `${a.source}: ${a.sourceLabel}`,
        due: dueText(d),
        href: "/dashboard/actions",
        tone: d <= 0 ? "owed" : "neutral",
        rank: d,
        who: ini(a.owner),
        projectId: a.projectId,
      });
    }

  for (const r of i.risks) {
    if (r.status === "Closed") continue;
    const d = daysUntil(r.review);
    if (d > 7) continue;
    out.push({
      id: `r-${r.id}`,
      kind: "risk",
      title: `Review risk: ${r.hazard}`,
      where: i.projectName(r.projectId),
      due: dueText(d),
      href: "/dashboard/risks",
      tone: d <= 0 ? "owed" : "neutral",
      rank: d,
      who: ini(r.owner),
      projectId: r.projectId,
    });
  }

  if (i.notify.incidents)
    for (const n of i.incidents) {
      if (n.status === "Closed") continue;
      const todo = nextToDo(
        n,
        i.actions.filter((a) => actionFrom(a, "Incident", n)),
      );
      out.push({
        id: `i-${n.id}`,
        kind: "incident",
        title: n.title,
        where: `${n.type} · ${todo || n.status}`,
        due: n.notifiable === null ? "Assess notifiability" : n.status,
        href: `/dashboard/incidents/${n.id}`,
        tone:
          n.notifiable === null ||
          n.severity === "High" ||
          n.potential === "High" ||
          n.potential === "Extreme"
            ? "owed"
            : "neutral",
        rank: 0,
        who: ini(n.reporter),
        projectId: n.projectId,
      });
    }

  const clock = new Date();
  const hm = `${String(clock.getHours()).padStart(2, "0")}:${String(clock.getMinutes()).padStart(2, "0")}`;
  for (const t of i.talks) {
    const st = meetingStatus(t);
    if (st === "Completed") continue;
    const d = daysUntil(t.date);
    const due = meetingDue(t, todayISO(), hm);
    if (st === "Scheduled" && !due && d > 7) continue;
    const kind = t.kind ?? "Toolbox talk";
    out.push({
      id: `tb-${t.id}`,
      kind: "talk",
      title:
        st === "In progress"
          ? `Finish ${kind.toLowerCase()}: ${t.topic}`
          : `${kind}: ${t.topic}`,
      where: i.projectName(t.projectId),
      due:
        st === "In progress"
          ? "In progress, waiting to be completed"
          : due
            ? d < 0
              ? dueText(d)
              : "Due now, start it"
            : d === 0
              ? `Today ${t.time ?? ""}`.trim()
              : dueText(d),
      href: meetingHref(t),
      tone: due ? "owed" : "neutral",
      // a briefing that is due, or running, comes before older overdue items
      rank: due ? -1000 + Math.min(d, 0) : st === "In progress" ? -500 : d + 2,
      who: ini(t.presenter),
      projectId: t.projectId,
    });
  }

  for (const p of i.permits) {
    if (p.status === "Approved" && daysUntil(p.until) < 0)
      out.push({
        id: `pm-${p.id}`,
        kind: "permit",
        title: `Permit still open: ${p.title}`,
        where: `${p.kind} · ${i.projectName(p.projectId)}`,
        due: `Expired ${-daysUntil(p.until)} day${daysUntil(p.until) === -1 ? "" : "s"} ago`,
        href: "/dashboard/permits",
        tone: "owed",
        rank: daysUntil(p.until),
        who: ini(p.issuedTo),
        projectId: p.projectId,
      });
    else if (p.status === "Requested")
      out.push({
        id: `pm-${p.id}`,
        kind: "permit",
        title: `Permit awaiting approval: ${p.title}`,
        where: `${p.kind} · ${i.projectName(p.projectId)}`,
        due: dueText(daysUntil(p.from)),
        href: "/dashboard/permits",
        tone: "neutral",
        rank: daysUntil(p.from),
        who: ini(p.requestedBy),
        projectId: p.projectId,
      });
  }

  for (const p of i.plant) {
    const approval = plantApproval(p);
    if (approval === "Submitted") {
      out.push({
        id: `pl-${p.id}-onb`,
        kind: "plant",
        title: `Plant waiting for approval: ${p.name}`,
        where: `${p.owner} · ${i.projectName(p.projectId)}`,
        due: "Waiting for review",
        href: `/dashboard/plant/onboarding/${p.id}`,
        tone: "owed",
        // plant cannot start work until this is decided, so it leads the list
        rank: -800,
        who: ini(p.owner),
        projectId: p.projectId,
      });
      continue;
    }
    if (approval !== "Approved") continue;
    if (p.status === "Out of service")
      out.push({
        id: `pl-${p.id}-oos`,
        kind: "plant",
        title: `${p.name} is out of service`,
        where: p.defect || i.projectName(p.projectId),
        due: "Defect open",
        href: "/dashboard/plant",
        tone: "owed",
        rank: -2,
        who: ini(p.name),
        projectId: p.projectId,
      });
    if (p.status === "Off site") continue;
    const svc = daysUntil(p.nextService);
    if (svc <= 7)
      out.push({
        id: `pl-${p.id}-svc`,
        kind: "plant",
        title: `Service due: ${p.name}`,
        where: i.projectName(p.projectId),
        due: dueText(svc),
        href: "/dashboard/plant",
        tone: svc < 0 ? "owed" : "neutral",
        rank: svc,
        who: ini(p.name),
        projectId: p.projectId,
      });
    if (p.tagDue) {
      const tag = daysUntil(p.tagDue);
      if (tag <= 7)
        out.push({
          id: `pl-${p.id}-tag`,
          kind: "plant",
          title: `Test and tag due: ${p.name}`,
          where: i.projectName(p.projectId),
          due: dueText(tag),
          href: "/dashboard/plant",
          tone: tag < 0 ? "owed" : "neutral",
          rank: tag,
          who: ini(p.name),
          projectId: p.projectId,
        });
    }
  }

  for (const c of i.chemicals) {
    if (c.status !== "In use") continue;
    if (!c.hasSds || !c.files?.length)
      out.push({
        id: `ch-${c.id}`,
        kind: "chemical",
        title: `No safety data sheet: ${c.name}`,
        where: i.projectName(c.projectId),
        due: "Attach the SDS",
        href: `/dashboard/chemicals/${c.id}`,
        tone: "owed",
        rank: -1,
        who: ini(c.supplier),
        projectId: c.projectId,
      });
    else {
      const exp = sdsExpires(c.sdsDate, c.sdsExpiry);
      const left = exp ? daysUntil(exp) : null;
      if (left !== null && left <= SDS_SOON_DAYS)
        out.push({
          id: `ch-${c.id}`,
          kind: "chemical",
          title:
            left < 0
              ? `Safety data sheet expired: ${c.name}`
              : `Safety data sheet expiring: ${c.name}`,
          where: i.projectName(c.projectId),
          due:
            left < 0
              ? `Expired ${-left} day${left === -1 ? "" : "s"} ago`
              : left === 0
                ? "Expires today"
                : `Expires in ${left} day${left === 1 ? "" : "s"}`,
          href: `/dashboard/chemicals/${c.id}`,
          tone: left < 0 ? "owed" : "neutral",
          rank: left < 0 ? -1 : left,
          who: ini(c.supplier),
          projectId: c.projectId,
        });
    }
  }

  // placard and manifest quantities, per site
  for (const pid of new Set(i.chemicals.map((c) => c.projectId))) {
    const site = siteS11(i.chemicals.filter((c) => c.projectId === pid));
    for (const r of site.rows) {
      if (r.status !== "placard" && r.status !== "manifest") continue;
      out.push({
        id: `s11-${pid}-${r.key}`,
        kind: "chemical",
        title:
          r.status === "manifest"
            ? `Manifest quantity exceeded: ${r.label}`
            : `Placard quantity exceeded: ${r.label}`,
        where: i.projectName(pid),
        due: r.status === "manifest" ? "Manifest and notice needed" : "Placards needed",
        href: "/dashboard/chemicals",
        tone: "owed",
        rank: -1,
        who: "CH",
        projectId: pid,
      });
    }
  }

  for (const d of i.drills) {
    const later = i.drills.some(
      (x) =>
        x.projectId === d.projectId && x.kind === d.kind && x.date > d.date,
    );
    if (later) continue;
    const n = daysUntil(d.nextDue);
    if (n > 14) continue;
    out.push({
      id: `dr-${d.id}`,
      kind: "drill",
      title: `${d.kind} due`,
      where: i.projectName(d.projectId),
      due: dueText(n),
      href: "/dashboard/emergency",
      tone: n < 0 ? "owed" : "neutral",
      rank: n,
      who: ini(d.by),
      projectId: d.projectId,
    });
  }

  for (const d of i.docs) {
    const n = daysUntil(d.reviewDue);
    if (n > 14) continue;
    out.push({
      id: `dc-${d.id}`,
      kind: "doc",
      title: `Review due: ${d.title}`,
      where:
        d.projectId === "all" ? "Whole business" : i.projectName(d.projectId),
      due: dueText(n),
      href: "/dashboard/documents",
      tone: n < 0 ? "owed" : "neutral",
      rank: n,
      who: ini(d.owner),
      projectId: d.projectId,
    });
  }

  // service by meter reading, and maintenance by date or reading
  for (const p of i.plant) {
    if (plantApproval(p) !== "Approved" || p.status === "Off site") continue;
    // commissioning paperwork has been uploaded and is waiting to be checked
    if (plantLaterDocs(p).some((d) => d.files?.length && !d.verified))
      out.push({
        id: `pl-${p.id}-comm`,
        kind: "plant",
        title: `Commissioning paperwork to verify: ${p.name}`,
        where: i.projectName(p.projectId),
        due: "Cannot be used until verified",
        href: `/dashboard/plant/${p.id}`,
        tone: "owed",
        rank: -700,
        who: ini(p.name),
        projectId: p.projectId,
      });
    for (const which of ["service", "maintenance"] as const) {
      const left = readingLeft(p, which);
      const days =
        which === "maintenance" && p.maintenance
          ? daysUntil(p.maintenance.next)
          : null;
      const byReading = !!left && readingTone(left.left, left.unit) === "owed";
      const byDate = days !== null && days <= 7;
      if (!byReading && !byDate) continue;
      const overdue = (byReading && left!.left < 0) || (days !== null && days < 0);
      out.push({
        id: `pl-${p.id}-${which}-m`,
        kind: "plant",
        title: `${which === "service" ? "Service" : "Maintenance"} due: ${p.name}`,
        where: i.projectName(p.projectId),
        due:
          byReading && left
            ? left.left < 0
              ? `Overdue by ${-left.left} ${left.unit}`
              : `In ${left.left} ${left.unit}`
            : dueText(days as number),
        href: `/dashboard/plant/${p.id}/care?kind=${which}`,
        tone: overdue ? "owed" : "neutral",
        rank: byReading && left ? left.left : (days as number),
        who: ini(p.name),
        projectId: p.projectId,
      });
    }
  }

  for (const c of i.pendingChemicals) {
    if (c.onboarding?.status !== "Submitted") continue;
    out.push({
      id: `chob-${c.id}`,
      kind: "chemical",
      title: `Chemical waiting for approval: ${c.name}`,
      where: i.projectName(c.projectId),
      due: "Waiting for review",
      href: `/dashboard/chemicals/onboarding/item/${c.id}`,
      tone: "owed",
      rank: -800,
      who: ini(c.supplier),
      projectId: c.projectId,
    });
  }

  for (const o of i.onboardings) {
    if (o.status !== "Submitted") continue;
    out.push({
      id: `so-${o.id}`,
      kind: "chemical",
      title: `Site onboarding to review: ${i.subName(o.subId)}`,
      where: i.projectName(o.projectId),
      due: "SWMS and SDS waiting for approval",
      href: `/dashboard/chemicals/onboarding/${o.id}`,
      tone: "owed",
      // its workers cannot start until this is decided, so it leads the list
      rank: -800,
      who: ini(i.subName(o.subId)),
      projectId: o.projectId,
    });
  }

  for (const r of i.requests) {
    if (r.status !== "Pending") continue;
    out.push({
      id: `sr-${r.id}`,
      kind: "request",
      title: `Site access request: ${i.workerName(r.workerId)}`,
      where: i.projectName(r.projectId),
      due: "Waiting for approval",
      href: `/dashboard/projects/${r.projectId}`,
      tone: "owed",
      rank: 0,
      who: ini(i.workerName(r.workerId)),
      projectId: r.projectId,
    });
  }

  for (const v of i.visitors) {
    if (v.outAt || v.inAt.slice(0, 10) >= todayISO()) continue;
    out.push({
      id: `v-${v.id}`,
      kind: "visitor",
      title: `Visitor never signed out: ${v.name}`,
      where: i.projectName(v.projectId),
      due: "Signed in on an earlier day",
      href: `/dashboard/projects/${v.projectId}`,
      tone: "owed",
      rank: -1,
      who: ini(v.name),
      projectId: v.projectId,
    });
  }

  for (const d of i.defects) {
    if (d.status === "Closed") continue;
    const n = daysUntil(d.due);
    if (d.priority !== "Critical" && n > 3) continue;
    out.push({
      id: `df-${d.id}`,
      kind: "defect",
      title: `${d.priority === "Critical" ? "Critical defect" : "Defect"}: ${d.title}`,
      where: `${d.location} · ${d.assignee}`,
      due: dueText(n),
      href: "/dashboard/defects",
      tone: d.priority === "Critical" || n < 0 ? "owed" : "neutral",
      rank: d.priority === "Critical" ? -3 : n,
      who: ini(d.assignee || "Defect"),
      projectId: d.projectId,
    });
  }

  for (const r of i.rfis) {
    if (r.status !== "Open") continue;
    const n = daysUntil(r.due);
    if (n > 2) continue;
    out.push({
      id: `rf-${r.id}`,
      kind: "rfi",
      title: `${r.number} unanswered: ${r.subject}`,
      where: `To ${r.to} · ${i.projectName(r.projectId)}`,
      due: dueText(n),
      href: "/dashboard/rfis",
      tone: n < 0 ? "owed" : "neutral",
      rank: n,
      who: ini(r.raisedBy),
      projectId: r.projectId,
    });
  }

  for (const t of i.tasks ?? []) {
    if (t.progress >= 100) continue;
    const n = daysUntil(t.end);
    if (n >= 0) continue;
    out.push({
      id: `tk-${t.id}`,
      kind: "task",
      title: `Programme task overdue: ${t.name}`,
      where: `${t.assignee || t.trade} · ${i.projectName(t.projectId)}`,
      due: dueText(n),
      href: "/dashboard/programme",
      tone: "owed",
      rank: n,
      who: ini(t.assignee || t.trade || "Task"),
      projectId: t.projectId,
    });
  }

  for (const s of i.submittals ?? []) {
    const c = submittalCourt(s);
    if (c.side === "none") continue;
    const n = daysUntil(s.due);
    if (c.side === "reviewer" && n > 2) continue;
    out.push({
      id: `sb-${s.id}`,
      kind: "submittal",
      title: c.side === "reviewer" ? `${s.number} waiting for review: ${s.title}` : `${s.number} to ${s.status === "Draft" ? "send" : "fix and resend"}: ${s.title}`,
      where: `${c.who} · ${i.projectName(s.projectId)}`,
      due: c.side === "reviewer" ? dueText(n) : s.status === "Draft" ? "Draft" : "Asked to revise",
      href: "/dashboard/submittals",
      tone: c.side === "reviewer" && n < 0 ? "owed" : "neutral",
      rank: c.side === "reviewer" ? n : 3,
      who: ini(c.who || "Submittal"),
      projectId: s.projectId,
    });
  }

  for (const f of i.formRuns ?? []) {
    if (f.status !== "In progress") continue;
    const age = -daysUntil(f.date);
    out.push({
      id: `fm-${f.id}`,
      kind: "form",
      title: `Form not finished: ${f.title}`,
      where: `${f.by} · ${i.projectName(f.projectId)}`,
      due: age <= 0 ? "Started today" : `Started ${age} day${age === 1 ? "" : "s"} ago`,
      href: "/dashboard/forms",
      tone: age >= 2 ? "owed" : "neutral",
      rank: age >= 2 ? -age : 2,
      who: ini(f.by || "Form"),
      projectId: f.projectId,
    });
  }

  for (const w of i.timesheetsToApprove ?? [])
    out.push({
      id: `ts-${w.week}-${w.projectId ?? "all"}`,
      kind: "timesheet",
      title: `${w.count} timesheet${w.count === 1 ? "" : "s"} to approve`,
      where: `Week of ${w.week}${w.projectId ? ` · ${i.projectName(w.projectId)}` : ""}`,
      due: "Waiting for you",
      href: "/dashboard/timesheets",
      tone: "owed",
      rank: -1,
      who: "TS",
      projectId: w.projectId,
    });

  for (const sc of i.schedules) {
    const last = i.inspections
      .filter((x) => x.projectId === sc.projectId && x.kind === sc.kind)
      .map((x) => x.date)
      .sort()
      .pop();
    const n = last ? daysUntil(last) + sc.everyDays : 0;
    if (n > 0) continue;
    out.push({
      id: `sc-${sc.id}`,
      kind: "inspection",
      title: `${sc.kind} due`,
      where: i.projectName(sc.projectId),
      due: n === 0 ? "Due today" : `Overdue ${-n} day${n === -1 ? "" : "s"}`,
      href: "/dashboard/inspections",
      tone: "owed",
      rank: n - 1,
      who: ini(sc.kind),
      projectId: sc.projectId,
    });
  }

  for (const v of i.invites) {
    const sub = i.subs.find((x) => x.id === v.subId)?.name ?? "A subcontractor";
    const age = -daysUntil(v.date);
    if (v.status === "Declined")
      out.push({
        id: `inv-${v.id}`,
        kind: "invite",
        title: `${sub} declined ${i.projectName(v.projectId)}`,
        where: "Invitation declined. Find another subcontractor or ask why",
        due: "Needs a decision",
        href: "/dashboard/subcontractors",
        tone: "owed",
        rank: -100,
        who: ini(sub),
        projectId: v.projectId,
      });
    else if (v.status === "Accepted" && v.finishRequested)
      out.push({
        id: `fin-${v.id}`,
        kind: "invite",
        title: `${sub} says its work on ${i.projectName(v.projectId)} is complete`,
        where: "Confirm it, or ask them to finish",
        due: "Waiting for you",
        href: "/dashboard/subcontractors",
        tone: "owed",
        rank: -60,
        who: ini(sub),
        projectId: v.projectId,
      });
    else if (v.status === "Pending" && age >= 3)
      out.push({
        id: `inv-${v.id}`,
        kind: "invite",
        title: `${sub} has not replied about ${i.projectName(v.projectId)}`,
        where: "Invitation waiting",
        due: `Sent ${age} days ago`,
        href: "/dashboard/subcontractors",
        tone: "neutral",
        rank: 5,
        who: ini(sub),
        projectId: v.projectId,
      });
  }

  return out.sort((a, b) => a.rank - b.rank);
}
