/**
 * Changes made but not yet confirmed by the database, kept on the device so that closing or reloading the page with no
 * signal does not lose them. They are put back on top of the company's records the next time it opens, then sent.
 */
import { jsonOf, keyOf, type Change, type Stored } from "@/lib/sync";

/**
 * Unsent changes on top of the records as they are now. One that somebody else got in ahead of is left out and named in
 * `clashed`; one the database already has is named in `settled`. Both can be forgotten.
 */
export function replay(rows: Stored[], pending: Change[]) {
  const now = new Map(rows.map((r) => [keyOf(r.collection, r.id), r]));
  const clashed: string[] = [];
  const settled: string[] = [];
  const applied: string[] = [];
  for (const c of pending) {
    const there = now.get(c.key);
    if (c.kind === "remove") {
      if (!there) settled.push(c.key);
      else if (there.version !== c.version) clashed.push(c.key);
      else {
        now.delete(c.key);
        applied.push(c.key);
      }
    } else if (there && jsonOf(there) === jsonOf(c.row)) settled.push(c.key);
    else if (c.kind === "add" ? there : there?.version !== c.version) clashed.push(c.key);
    else {
      now.set(c.key, { ...c.row, version: there?.version ?? 0 });
      applied.push(c.key);
    }
  }
  return { rows: [...now.values()], applied, clashed, settled };
}

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

/** One person's unsent changes for one company. Two open tabs share it, so each only removes what it wrote itself. */
export function outbox(storage: Storage, name: string) {
  let mine = new Set<string>();
  const read = (): Record<string, Change> => {
    try {
      return JSON.parse(storage.getItem(name) ?? "{}") as Record<string, Change>;
    } catch {
      return {};
    }
  };
  /** False when the device would not keep it: storage full or blocked. */
  const write = (all: Record<string, Change>) => {
    try {
      if (Object.keys(all).length) storage.setItem(name, JSON.stringify(all));
      else storage.removeItem(name);
      return true;
    } catch {
      return false;
    }
  };
  return {
    list: () => Object.values(read()),
    /** Takes over changes found from an earlier visit, so they are removed once sent. */
    adopt: (keys: string[]) => keys.forEach((k) => mine.add(k)),
    drop(keys: string[]) {
      if (!keys.length) return;
      const all = read();
      for (const k of keys) {
        delete all[k];
        mine.delete(k);
      }
      write(all);
    },
    /** Records exactly what is unsent now. */
    keep(pending: Change[]) {
      if (!pending.length && !mine.size) return true;
      const all = read();
      const next = new Set(pending.map((c) => c.key));
      for (const k of mine) if (!next.has(k)) delete all[k];
      for (const c of pending) all[c.key] = c;
      mine = next;
      return write(all);
    },
  };
}
