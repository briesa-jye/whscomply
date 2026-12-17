/**
 * A project's levels, units and rooms. They are kept as paths in the project's existing `locations` list, such as
 * "Level 2 › Unit 205 › Kitchen", so records that already hold a place as text keep working.
 */

export const SEP = " › ";
const clean = (s: string) => s.replace(/›/g, " ").replace(/\s+/g, " ").trim();
const norm = (s: string) => s.toLowerCase();

export type LocNode = { path: string; name: string; depth: number };

/** Every place in tree order, with the levels above a deep place included even if only the deep one was saved. */
export function nodesOf(paths: string[]): LocNode[] {
  const all = new Map<string, LocNode>();
  const add = (path: string) => {
    const parts = path.split(SEP);
    parts.forEach((name, i) => {
      const p = parts.slice(0, i + 1).join(SEP);
      if (!all.has(norm(p))) all.set(norm(p), { path: p, name, depth: i });
    });
  };
  paths.forEach(add);
  // keep the order they were added, but bring each place's children straight under it
  const list = [...all.values()];
  const out: LocNode[] = [];
  const place = (parent: string | null) => {
    for (const n of list) {
      const up = n.depth === 0 ? null : n.path.slice(0, n.path.lastIndexOf(SEP));
      if ((up === null && parent === null) || (up !== null && parent !== null && norm(up) === norm(parent))) {
        out.push(n);
        place(n.path);
      }
    }
  };
  place(null);
  return out;
}

export const hasChildren = (paths: string[], path: string) => nodesOf(paths).some((n) => n.path.startsWith(path + SEP));

/** Adds a place under `parent` (or at the top). Returns the new list, or the reason it cannot be added. */
export function addLocation(paths: string[], parent: string | null, name: string): { paths: string[] } | { error: string } {
  const n = clean(name);
  if (!n) return { error: "Enter a name." };
  const full = parent ? `${parent}${SEP}${n}` : n;
  if (nodesOf(paths).some((x) => norm(x.path) === norm(full))) return { error: `${full} is already there.` };
  return { paths: [...nodesOf(paths).map((x) => x.path), full] };
}

/** Renames a place and everything under it. `map` says what each old path became, for records that hold one. */
export function renameLocation(paths: string[], path: string, name: string): { paths: string[]; from: string; to: string } | { error: string } {
  const n = clean(name);
  if (!n) return { error: "Enter a name." };
  const cut = path.lastIndexOf(SEP);
  const to = cut < 0 ? n : `${path.slice(0, cut)}${SEP}${n}`;
  if (norm(to) !== norm(path) && nodesOf(paths).some((x) => norm(x.path) === norm(to))) return { error: `${to} is already there.` };
  return { paths: nodesOf(paths).map((x) => remap(x.path, path, to)), from: path, to };
}

/** What a stored place becomes when `from` is renamed to `to`. Anything not under `from` is unchanged. */
export const remap = (value: string, from: string, to: string) =>
  value === from ? to : value.startsWith(from + SEP) ? to + value.slice(from.length) : value;

/** Removes a place and everything under it. */
export const removeLocation = (paths: string[], path: string) => nodesOf(paths).map((x) => x.path).filter((p) => p !== path && !p.startsWith(path + SEP));

export const isUnder = (value: string | undefined, path: string) => !!value && (value === path || value.startsWith(path + SEP));

/** How many records sit at a place or anywhere under it. */
export const countAt = (path: string, records: { location?: string }[]) => records.filter((r) => isUnder(r.location, path)).length;

/** Levels and rooms from a pasted list: one per line, and an indent or " > " means "inside the one above". */
export function parseList(text: string): string[] {
  const out: string[] = [];
  const stack: { indent: number; name: string }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const indent = raw.match(/^[\t ]*/)![0].replace(/\t/g, "  ").length;
    const bits = raw.split(/\s*[>›]\s*/).map(clean).filter(Boolean);
    if (!bits.length) continue;
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    const base = stack.map((s) => s.name);
    const path = [...base, ...bits].join(SEP);
    stack.push({ indent, name: bits.join(SEP) });
    out.push(path);
  }
  return out;
}
