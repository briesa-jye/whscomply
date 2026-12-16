/**
 * Reading what people bring from other software. Spreadsheets are recognised by their column headings and files by
 * their names, so nobody has to rearrange an export before uploading it. Everything here is pure; the page applies it.
 */
import { DOC_KINDS, TICKET_KINDS, type Plant, type Project, type ProjectStatus, type Subcontractor, type Worker } from "./data";

export type Cell = string | number | boolean | Date | null | undefined;
export type Rows = Cell[][];

export type ImportKind = "projects" | "subcontractors" | "workers" | "plant";
/** Projects and subcontractors go first, because workers and plant refer to them by name. */
export const IMPORT_ORDER: ImportKind[] = ["projects", "subcontractors", "workers", "plant"];
export const KIND_LABEL: Record<ImportKind, string> = { projects: "Projects", subcontractors: "Subcontractors", workers: "Workers and tickets", plant: "Plant and equipment" };

export type Field = { key: string; label: string; also: string[]; required?: boolean };

export const FIELDS: Record<ImportKind, Field[]> = {
  projects: [
    { key: "name", label: "Project name", also: ["project", "projectname", "job", "jobname", "site", "sitename", "name"], required: true },
    { key: "address", label: "Address", also: ["address", "siteaddress", "location", "projectaddress"] },
    { key: "client", label: "Client", also: ["client", "clientname", "customer", "principal"] },
    { key: "manager", label: "Manager", also: ["manager", "projectmanager", "sitemanager", "supervisor"] },
    { key: "stage", label: "Stage", also: ["stage", "phase"] },
    { key: "status", label: "Status", also: ["status", "projectstatus"] },
    { key: "start", label: "Start date", also: ["start", "startdate", "commencement", "commencementdate"] },
  ],
  subcontractors: [
    { key: "name", label: "Business name", also: ["subcontractor", "subcontractorname", "business", "businessname", "companyname", "company", "supplier", "vendor", "tradingname", "name"], required: true },
    { key: "trade", label: "Trade", also: ["trade", "discipline", "service", "services", "category"] },
    { key: "contact", label: "Contact person", also: ["contact", "contactname", "contactperson", "primarycontact"] },
    { key: "email", label: "Email", also: ["email", "emailaddress", "contactemail"] },
    { key: "phone", label: "Phone", also: ["phone", "mobile", "phonenumber", "contactphone", "contactnumber"] },
    { key: "liability", label: "Public liability expiry", also: ["publicliability", "publicliabilityexpiry", "publicliabilityinsurance", "plexpiry", "pliexpiry", "liabilityexpiry"] },
    { key: "comp", label: "Workers' compensation expiry", also: ["workerscompensation", "workerscompensationexpiry", "workerscomp", "workerscompexpiry", "workcover", "workcoverexpiry", "wcexpiry"] },
    { key: "licence", label: "Contractor licence expiry", also: ["contractorlicence", "contractorlicense", "licenceexpiry", "licenseexpiry", "contractorlicenceexpiry", "builderslicence"] },
  ],
  workers: [
    { key: "name", label: "Full name", also: ["name", "fullname", "worker", "workername", "employee", "employeename", "staffname", "person"], required: true },
    { key: "first", label: "First name", also: ["firstname", "givenname"] },
    { key: "last", label: "Last name", also: ["lastname", "surname", "familyname"] },
    { key: "role", label: "Role", also: ["role", "position", "jobtitle", "occupation", "classification", "trade"] },
    { key: "company", label: "Company", also: ["company", "employer", "business", "subcontractor", "organisation", "organization"] },
    { key: "phone", label: "Phone", also: ["phone", "mobile", "phonenumber", "contactnumber"] },
    { key: "project", label: "Project", also: ["project", "projectname", "job", "site"] },
    // one row per ticket, the way a training register is often exported
    { key: "ticket", label: "Ticket type", also: ["ticket", "tickettype", "licencetype", "licensetype", "qualification", "competency", "course", "coursename", "certificate", "training"] },
    { key: "number", label: "Ticket number", also: ["ticketnumber", "licencenumber", "licensenumber", "certificatenumber", "cardnumber", "number"] },
    { key: "expires", label: "Ticket expiry", also: ["expiry", "expires", "expirydate", "validto", "validuntil", "ticketexpiry"] },
  ],
  plant: [
    { key: "name", label: "Plant name", also: ["plant", "plantname", "equipment", "equipmentname", "asset", "assetname", "machine", "name", "description"], required: true },
    { key: "kind", label: "Type", also: ["type", "planttype", "equipmenttype", "assettype", "category", "kind"] },
    { key: "serial", label: "Serial or asset number", also: ["serial", "serialnumber", "assetnumber", "assetid", "vin", "plantid", "rego", "registration"] },
    { key: "owner", label: "Owner", also: ["owner", "ownedby", "hiredfrom", "hirecompany", "supplier"] },
    { key: "project", label: "Project", also: ["project", "projectname", "job", "site", "location"] },
    { key: "nextService", label: "Next service", also: ["nextservice", "nextservicedate", "servicedue", "serviceduedate"] },
    { key: "tagDue", label: "Test and tag due", also: ["testandtag", "testandtagdue", "tagdue", "tagexpiry", "nexttest"] },
  ],
};

const norm = (v: Cell) => String(v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
export const text = (v: Cell) => (v instanceof Date ? (toDate(v) ?? "") : String(v ?? "").trim());

/** Comma, semicolon or tab separated text, with quoted values. */
export function parseDelimited(input: string): string[][] {
  const src = input.replace(/^﻿/, "");
  const first = src.slice(0, src.indexOf("\n") + 1 || src.length);
  const sep = [",", ";", "\t"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { value += '"'; i++; }
      else if (c === '"') quoted = false;
      else value += c;
    } else if (c === '"' && value === "") quoted = true;
    else if (c === sep) { row.push(value); value = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
    } else value += c;
  }
  if (value !== "" || row.length) rows.push([...row, value]);
  return rows.filter((r) => r.some((v) => v.trim()));
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const iso = (y: number, m: number, d: number) => {
  const year = y < 100 ? 2000 + y : y;
  const t = new Date(Date.UTC(year, m - 1, d));
  return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
};

/** A date as yyyy-mm-dd, or null. Numbers with slashes are read the Australian way, day first. */
export function toDate(v: Cell): string | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 10);
  // Excel keeps a date as the number of days since the end of 1899
  if (typeof v === "number") return v > 20000 && v < 80000 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000).toISOString().slice(0, 10) : null;
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/);
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = s.match(/^(\d{1,2})[\s-]+([a-z]{3})[a-z]*[\s,-]+(\d{4}|\d{2})$/i);
  if (m && MONTHS.includes(m[2].toLowerCase())) return iso(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]);
  return null;
}

const TICKET_WORDS: [RegExp, string][] = [
  [/whitecard|constructioninduction|generalinduction/, TICKET_KINDS[0]],
  [/scaffold/, "High risk work licence, scaffolding"],
  [/dogg|dogman/, "High risk work licence, dogging"],
  [/rigg/, "High risk work licence, rigging"],
  [/crane/, "High risk work licence, crane"],
  [/ewp|elevatingwork|boomlift|scissorlift/, "High risk work licence, EWP"],
  [/forklift/, "High risk work licence, forklift"],
  [/earthmoving|excavator/, "Verification of competency, earthmoving plant"],
  [/piling/, "Verification of competency, piling rig"],
  [/placingboom|concreteboom/, "Verification of competency, concrete placing boom"],
  [/electrical|electrician/, "Electrical licence"],
  [/plumb/, "Plumbing licence"],
  [/height/, "Working at heights"],
  [/confined/, "Confined space"],
  [/firstaid/, "First aid"],
  [/asbestos/, "Asbestos awareness"],
];

/** The ticket a heading or a value means, if we know it. */
export const ticketKind = (v: Cell) => {
  const n = norm(v);
  return TICKET_WORDS.find(([re]) => re.test(n))?.[1] ?? null;
};

export type Mapping = Record<string, number>;

/** Which column holds which field. A column is used once, and earlier names in `also` win. */
export function mapColumns(kind: ImportKind, headers: Cell[]): Mapping {
  const names = headers.map(norm);
  const map: Mapping = {};
  const used = new Set<number>();
  for (const f of FIELDS[kind]) {
    for (const alias of f.also) {
      const i = names.findIndex((n, at) => n === alias && !used.has(at));
      if (i >= 0) { map[f.key] = i; used.add(i); break; }
    }
  }
  return map;
}

/** Columns named after a ticket, such as "White card" or "Forklift expiry", as in a training matrix. */
export function ticketColumns(headers: Cell[], map: Mapping) {
  const used = new Set(Object.values(map));
  return headers.flatMap((h, i) => {
    const kind = used.has(i) ? null : ticketKind(h);
    return kind ? [{ column: i, kind, number: /number|no$/.test(norm(h)) }] : [];
  });
}

const hasName = (kind: ImportKind, m: Mapping) => m.name !== undefined || (kind === "workers" && m.first !== undefined);

/** How strongly these headings look like one kind of list. */
function score(kind: ImportKind, headers: Cell[], sheet: string) {
  const map = mapColumns(kind, headers);
  if (!hasName(kind, map)) return 0;
  const tell: Record<ImportKind, string[]> = {
    projects: ["client", "address", "stage", "start", "manager"],
    subcontractors: ["trade", "contact", "liability", "comp", "licence", "email"],
    workers: ["first", "last", "role", "ticket", "company"],
    plant: ["serial", "nextService", "tagDue", "owner", "kind"],
  };
  const said: Record<ImportKind, RegExp> = {
    projects: /project|job|site/,
    subcontractors: /subcontractor|subbie|supplier|vendor|contractor/,
    workers: /worker|staff|employee|people|ticket|training|induction/,
    plant: /plant|equipment|asset|machine/,
  };
  let n = 1 + tell[kind].filter((k) => map[k] !== undefined).length * 2;
  if (kind === "workers") n += ticketColumns(headers, map).length * 2;
  // the heading of the name column, then the tab or file name, settle ties
  const nameHead = norm(headers[map.name ?? map.first]);
  if (said[kind].test(nameHead)) n += 3;
  if (said[kind].test(norm(sheet))) n += 4;
  return n;
}

export type Table = { kind: ImportKind | null; headers: string[]; rows: Rows };

/** Find the heading row (exports often start with a title) and what the list is of. */
export function readTable(all: Rows, sheet = ""): Table {
  let best: { at: number; kind: ImportKind; n: number } | null = null;
  for (let at = 0; at < Math.min(all.length, 10); at++) {
    for (const kind of IMPORT_ORDER) {
      const n = score(kind, all[at], sheet);
      if (n > (best?.n ?? 0)) best = { at, kind, n };
    }
  }
  const at = best?.at ?? 0;
  return {
    kind: best?.kind ?? null,
    headers: (all[at] ?? []).map(text),
    rows: all.slice(at + 1).filter((r) => r.some((v) => text(v))),
  };
}

export type NewTicket = { kind: string; number: string; expires: string | null };
export type Item = {
  name: string;
  values: Record<string, string>;
  tickets: NewTicket[];
  status: "new" | "update" | "skip";
  note: string;
};

export type Existing = {
  projects: Project[];
  subs: Subcontractor[];
  workers: Worker[];
  plant: Plant[];
};

const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export const projectStatus = (v: string): ProjectStatus => {
  const n = norm(v);
  if (/complet|closed|finished/.test(n)) return "Complete";
  if (/handover|defects/.test(n)) return "Handover";
  if (/start|plan|upcoming|tender|notcommenced/.test(n)) return "Starting";
  return "Live";
};

const NO = /^(|no|n|false|0|na|none|notheld|-)$/;

/** Turn rows into records, joining rows about the same person and marking what is already here. */
export function planItems(kind: ImportKind, table: Table, have: Existing, map: Mapping = mapColumns(kind, table.headers)): Item[] {
  const columns = kind === "workers" ? ticketColumns(table.headers, map) : [];
  const existing = new Set(
    (kind === "projects" ? have.projects : kind === "subcontractors" ? have.subs : kind === "workers" ? have.workers : have.plant).map((x) => key(x.name)),
  );
  const items = new Map<string, Item>();
  table.rows.forEach((row, index) => {
    const get = (f: string) => (map[f] === undefined ? "" : text(row[map[f]]));
    const values = Object.fromEntries(FIELDS[kind].map((f) => [f.key, get(f.key)]));
    const name = values.name || [values.first, values.last].filter(Boolean).join(" ");
    const tickets: NewTicket[] = [];
    if (kind === "workers") {
      const one = values.ticket;
      if (one) tickets.push({ kind: ticketKind(one) ?? one, number: values.number, expires: toDate(map.expires === undefined ? "" : row[map.expires]) });
      for (const c of columns.filter((c) => !c.number)) {
        const cell = row[c.column];
        const date = toDate(cell);
        if (!date && NO.test(norm(cell))) continue;
        const numbered = columns.find((n) => n.number && n.kind === c.kind);
        tickets.push({ kind: c.kind, number: numbered ? text(row[numbered.column]) : "", expires: date });
      }
    }
    // dates typed as numbers by Excel are turned into dates before they are kept
    for (const f of ["start", "liability", "comp", "licence", "nextService", "tagDue"]) {
      if (map[f] !== undefined) values[f] = toDate(row[map[f]]) ?? "";
    }
    if (!name) {
      items.set(`blank-${index}`, { name: "", values, tickets, status: "skip", note: "No name on this row" });
      return;
    }
    const id = key(name);
    const seen = items.get(id);
    if (seen) {
      for (const t of tickets) if (!seen.tickets.some((x) => x.kind === t.kind)) seen.tickets.push(t);
      return;
    }
    const known = existing.has(id);
    // only workers gain anything on a second import: tickets they did not have
    const held = known && kind === "workers" ? have.workers.find((w) => key(w.name) === id)!.tickets.map((t) => t.kind) : [];
    const fresh = tickets.filter((t) => !held.includes(t.kind));
    items.set(id, {
      name,
      values,
      tickets: known ? fresh : tickets,
      status: !known ? "new" : kind === "workers" && fresh.length ? "update" : "skip",
      note: !known ? "" : kind === "workers" && fresh.length ? "Already here, adds tickets" : "Already here",
    });
  });
  return [...items.values()];
}

export type FileGuess = { target: { type: "sub" | "worker"; id: string } | null; kind: string; expires: string };

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
// words that say nothing about which business a file belongs to
const GENERIC = new Set(["pty", "ltd", "the", "and", "group", "services", "electrical", "plumbing", "concrete", "construction", "constructions", "building", "scaffolding"]);

const DOC_WORDS: [RegExp, string][] = [
  [/publicliability|liability|pli/, DOC_KINDS[0]],
  [/workerscomp|workcover|compensation/, DOC_KINDS[1]],
  [/contractorli[cs]en[cs]e|builderli[cs]en[cs]e/, DOC_KINDS[2]],
  [/safetypolicy|whspolicy|whsplan/, DOC_KINDS[3]],
  [/prequal/, DOC_KINDS[4]],
];

/** Who a file is about, what it is and when it runs out, as far as its name says. */
export function guessFile(filename: string, subs: Subcontractor[], workers: Worker[]): FileGuess {
  const base = filename.replace(/\.[a-z0-9]+$/i, "");
  const said = new Set(words(base));
  const flat = norm(base);
  const match = (name: string) => {
    if (flat.includes(norm(name))) return 100 + norm(name).length;
    const own = words(name).filter((w) => !GENERIC.has(w) && w.length > 2);
    return own.length && own.every((w) => said.has(w)) ? own.join("").length : 0;
  };
  const ticket = ticketKind(base);
  const doc = DOC_WORDS.find(([re]) => re.test(flat))?.[1] ?? null;
  const people = workers.map((w) => ({ type: "worker" as const, id: w.id, n: match(w.name) }));
  const firms = subs.map((s) => ({ type: "sub" as const, id: s.id, n: match(s.name) }));
  // a ticket belongs to a person and an insurance to a business, so look there first
  const pool = ticket && !doc ? [people, firms] : [firms, people];
  const found = pool.map((list) => list.filter((x) => x.n > 0).sort((a, b) => b.n - a.n)[0]).find(Boolean);
  const target = found ? { type: found.type, id: found.id } : null;
  const isWorker = target ? target.type === "worker" : !!ticket && !doc;
  const date = base.match(/\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[-.]\d{1,2}[-.]\d{4}|\d{1,2}[\s_-](?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s_-]\d{4}/i)?.[0];
  return { target, kind: isWorker ? (ticket ?? "") : (doc ?? ""), expires: date ? (toDate(date.replace(/_/g, " ")) ?? "") : "" };
}

/** A starting spreadsheet for someone whose old software cannot export. */
export const TEMPLATES: Record<ImportKind, string> = {
  projects: "Project name,Address,Client,Manager,Status,Start date\n",
  subcontractors: "Business name,Trade,Contact person,Email,Phone,Public liability expiry,Workers compensation expiry\n",
  workers: "Full name,Role,Company,Phone,Project,White card number,White card,First aid,Working at heights\n",
  plant: "Plant name,Type,Serial number,Owner,Project,Next service,Test and tag due\n",
};
