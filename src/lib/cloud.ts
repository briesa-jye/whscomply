/** Loads a company's workspace from the database and saves changes back. The database calls are passed in, so this can be tested. */
import type { Role } from "@/lib/data";
import { changes, jsonOf, type Change, type Known, type Stored } from "@/lib/sync";

export type Remote = {
  /** every row of the company that has not been deleted */
  load: () => Promise<Stored[]>;
  /** adds rows that do not exist yet (or brings back deleted ones), returning their versions */
  add: (changes: Change[]) => Promise<number[]>;
  /** saves over a row only if it is still at this version. Null means someone else got there first. */
  change: (change: Change) => Promise<number | null>;
  remove: (change: Change) => Promise<number | null>;
};

const BATCH = 200;

/**
 * Send what has changed. `known` is updated as each write is confirmed, so after a failure only the rest is sent again.
 * Returns the keys that someone else had changed in the meantime.
 */
export async function push(remote: Remote, workspace: object, known: Known, role: Role): Promise<string[]> {
  const todo = changes(workspace, known, role);
  const confirm = (c: Change, version: number) => (known[c.key] = { json: jsonOf(c.row), version, n: c.row.data.n ?? 0 });
  const adds = todo.filter((c) => c.kind === "add");
  for (let i = 0; i < adds.length; i += BATCH) {
    const some = adds.slice(i, i + BATCH);
    const versions = await remote.add(some);
    some.forEach((c, j) => confirm(c, versions[j]));
  }
  const clashed: string[] = [];
  for (const c of todo) {
    if (c.kind === "add") continue;
    const version = c.kind === "change" ? await remote.change(c) : await remote.remove(c);
    if (version === null) clashed.push(c.key);
    else if (c.kind === "change") confirm(c, version);
    else delete known[c.key];
  }
  return clashed;
}
