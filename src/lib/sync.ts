/**
 * How the app's workspace (one object of lists and settings) maps to rows in the database, and what changed since the last
 * save. Pure functions only. Each item of a list is its own row, so two people editing different items do not collide.
 */
import type { Role } from "@/lib/data";

export type Row = { collection: string; id: string; project_id: string | null; data: { v: unknown; n?: number } };
/** What the database last confirmed for a row: its contents, version, and place in its list. */
export type Known = Record<string, { json: string; version: number; n: number }>;
export type Change = { kind: "add" | "change" | "remove"; row: Row; version: number; key: string };

/** Kept per person or per browser, never shared through the database. The team list comes from real memberships. */
const LOCAL = ["projectId", "members"];
const PERSONAL_SETTINGS = ["user", "account", "subId", "workerId", "card"];
export const ONE = "_";

const MONEY = ["leads", "quotes", "rates", "tenders", "jobBudgets", "variations", "claims"];
const ADMIN_ONLY = ["settings", "members", "formDefs", "siteInductions"];

const isAdmin = (role: Role) => role === "Owner" || role === "Admin";

/** The same rules the database enforces, so the app does not send what would be refused. */
export function canSave(role: Role, collection: string) {
  if (isAdmin(role)) return true;
  return role === "Site manager" && !ADMIN_ONLY.includes(collection);
}
export const canSee = (role: Role, collection: string) => role === "Owner" || role === "Admin" || role === "Site manager" || (role === "Inspector" && !MONEY.includes(collection));

export const keyOf = (collection: string, id: string) => `${collection}/${id}`;

/** JSON with keys in a fixed order: the database does not keep the order, and a different order is not a change. */
export function stable(value: unknown): string {
  return JSON.stringify(value, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
  );
}

type Item = { id: string; projectId?: unknown };
const isItems = (v: unknown): v is Item[] => Array.isArray(v) && v.every((x) => !!x && typeof x === "object" && typeof (x as Item).id === "string" && (x as Item).id !== ONE);

/** A place in the list for each item, keeping the numbers already given so adding one does not rewrite the rest. */
function places(ids: string[], had: (id: string) => number | undefined): number[] {
  const out: (number | undefined)[] = ids.map(had);
  // drop numbers that are out of order (the list was re-sorted)
  let last = -Infinity;
  for (let i = 0; i < out.length; i++) {
    const n = out[i];
    if (n === undefined) continue;
    if (n <= last) out[i] = undefined;
    else last = n;
  }
  for (let i = 0; i < out.length; ) {
    if (out[i] !== undefined) {
      i++;
      continue;
    }
    let j = i;
    while (j < out.length && out[j] === undefined) j++;
    const before = i > 0 ? (out[i - 1] as number) : undefined;
    const after = j < out.length ? (out[j] as number) : undefined;
    const gap = j - i;
    for (let k = 0; k < gap; k++)
      out[i + k] = before !== undefined && after !== undefined ? before + ((after - before) * (k + 1)) / (gap + 1) : before !== undefined ? before + k + 1 : after !== undefined ? after - gap + k : k;
    i = j;
  }
  return out as number[];
}

/** The workspace as rows. */
export function toRows(workspace: object, known: Known): Row[] {
  const rows: Row[] = [];
  for (const [collection, value] of Object.entries(workspace)) {
    if (LOCAL.includes(collection) || value === undefined) continue;
    if (isItems(value)) {
      const n = places(value.map((x) => x.id), (id) => known[keyOf(collection, id)]?.n);
      value.forEach((item, i) => rows.push({ collection, id: item.id, project_id: typeof item.projectId === "string" ? item.projectId : null, data: { v: item, n: n[i] } }));
    } else {
      const v = collection === "settings" ? Object.fromEntries(Object.entries(value as object).filter(([k]) => !PERSONAL_SETTINGS.includes(k))) : value;
      rows.push({ collection, id: ONE, project_id: null, data: { v } });
    }
  }
  return rows;
}

export const jsonOf = (row: Row) => stable({ p: row.project_id, d: row.data });

/** What has to be sent for the database to match the workspace, limited to what this role may write. */
export function changes(workspace: object, known: Known, role: Role): Change[] {
  const out: Change[] = [];
  const present = new Set<string>();
  for (const row of toRows(workspace, known)) {
    const key = keyOf(row.collection, row.id);
    present.add(key);
    if (!canSave(role, row.collection)) continue;
    const was = known[key];
    if (!was) out.push({ kind: "add", row, version: 0, key });
    else if (was.json !== jsonOf(row)) out.push({ kind: "change", row, version: was.version, key });
  }
  for (const [key, was] of Object.entries(known)) {
    if (present.has(key)) continue;
    const [collection, id] = [key.slice(0, key.indexOf("/")), key.slice(key.indexOf("/") + 1)];
    // only an Owner or Admin deletes. Whole-object entries stay, and a list this app version does not know is left alone
    if (id === ONE || !(collection in workspace) || !isAdmin(role)) continue;
    out.push({ kind: "remove", row: { collection, id, project_id: null, data: { v: null } }, version: was.version, key });
  }
  return out;
}

export type Stored = Row & { version: number };

/**
 * Rows back into a workspace. `blank` gives the shape: every list it has starts empty, so nothing from the demo can leak
 * in, and whole objects keep their blank value when nothing is stored.
 */
export function fromRows<T extends object>(blank: T, rows: Stored[]): { workspace: T; known: Known } {
  const out: Record<string, unknown> = {};
  const known: Known = {};
  for (const [k, v] of Object.entries(blank)) out[k] = Array.isArray(v) && !LOCAL.includes(k) ? [] : v;
  const lists: Record<string, Stored[]> = {};
  for (const r of rows) {
    if (LOCAL.includes(r.collection)) continue;
    known[keyOf(r.collection, r.id)] = { json: jsonOf(r), version: r.version, n: r.data.n ?? 0 };
    if (r.id === ONE) out[r.collection] = r.collection === "settings" ? { ...(out.settings as object), ...(r.data.v as object) } : r.data.v;
    else (lists[r.collection] ??= []).push(r);
  }
  for (const [collection, list] of Object.entries(lists))
    out[collection] = list.sort((a, b) => (a.data.n ?? 0) - (b.data.n ?? 0) || a.id.localeCompare(b.id)).map((r) => r.data.v);
  return { workspace: out as T, known };
}
