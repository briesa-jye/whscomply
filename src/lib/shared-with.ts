/**
 * Passports, step 1 (C12): the builders that hold a worker's or subcontractor's record. Pure functions.
 *
 * A builder holds the record if it added the person itself, or if it invited the subcontractor and the invitation was accepted
 * (and the work may since have finished). A builder that was never given the record is never listed, and a builder is never told
 * about another builder's checks. In the demo there is one workspace, so the list is that business plus any builder named on an
 * accepted invitation.
 */

export type Holder = { name: string; /** yyyy-mm-dd or "yyyy-mm-dd hh:mm", the earliest date known */ since?: string };

type Invited = { from: string; date: string; status: string };

const HOLDS = new Set(["Accepted", "Finished"]);

const earliest = (a?: string, b?: string) => (a && b ? (a <= b ? a : b) : (a ?? b));

export function holdersOf(workspace: string, invites: Invited[] = [], since?: string): Holder[] {
  const byName = new Map<string, Holder>();
  const own = workspace.trim();
  if (own) byName.set(own, { name: own, ...(since ? { since } : {}) });
  for (const i of invites) {
    if (!HOLDS.has(i.status) || !i.from.trim()) continue;
    const name = i.from.trim();
    const have = byName.get(name);
    const d = earliest(have?.since, i.date);
    byName.set(name, { name, ...(d ? { since: d } : {}) });
  }
  return [...byName.values()];
}
