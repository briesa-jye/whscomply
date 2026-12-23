import type { SupabaseClient } from "@supabase/supabase-js";
import type { Remote } from "@/lib/cloud";
import type { Stored } from "@/lib/sync";

const PAGE = 1000;

export function supabaseRemote(db: SupabaseClient, org: string): Remote {
  const records = () => db.from("records");
  const one = (collection: string, id: string) => ({ org_id: org, collection, id });
  return {
    async load() {
      const rows: Stored[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await records().select("collection,id,project_id,data,version").eq("org_id", org).is("deleted_at", null).order("collection").order("id").range(from, from + PAGE - 1);
        if (error) throw error;
        rows.push(...(data as Stored[]));
        if (data.length < PAGE) return rows;
      }
    },
    async add(changes) {
      const rows = changes.map((c) => ({ ...c.row, org_id: org }));
      const { data, error } = await records().insert(rows).select("collection,id,version");
      if (!error) return rows.map((r) => data.find((d) => d.collection === r.collection && d.id === r.id)!.version as number);
      // one of them was deleted earlier under the same id: bring back and overwrite, one at a time
      if (error.code !== "23505") throw error;
      const versions: number[] = [];
      for (const r of rows) {
        const res = await records().upsert({ ...r, deleted_at: null }, { onConflict: "org_id,collection,id" }).select("version").single();
        if (res.error) throw res.error;
        versions.push(res.data.version as number);
      }
      return versions;
    },
    async change(c) {
      const { data, error } = await records().update({ data: c.row.data, project_id: c.row.project_id }).match(one(c.row.collection, c.row.id)).eq("version", c.version).is("deleted_at", null).select("version");
      if (error) throw error;
      return data.length ? (data[0].version as number) : null;
    },
    async remove(c) {
      const { data, error } = await records().update({ deleted_at: new Date().toISOString() }).match(one(c.row.collection, c.row.id)).eq("version", c.version).select("version");
      if (error) throw error;
      return data.length ? (data[0].version as number) : null;
    },
  };
}
