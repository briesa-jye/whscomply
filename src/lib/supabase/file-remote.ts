import type { SupabaseClient } from "@supabase/supabase-js";
import type { FileRemote } from "../file-cloud";

const PAGE = 1000;

/** The company's folder in the private "files" bucket. The database decides who can add and read in it. */
export function supabaseFiles(db: SupabaseClient, org: string): FileRemote {
  const bucket = () => db.storage.from("files");
  return {
    async upload(id, file) {
      const { error } = await bucket().upload(`${org}/${id}`, file, { contentType: file.type || "application/octet-stream" });
      // already there from an earlier try
      if (error && !/exists|duplicate/i.test(error.message)) throw error;
    },
    async download(id) {
      const { data, error } = await bucket().download(`${org}/${id}`);
      return error ? undefined : data;
    },
    async list() {
      const names: string[] = [];
      for (let offset = 0; ; offset += PAGE) {
        const { data, error } = await bucket().list(org, { limit: PAGE, offset });
        if (error) throw error;
        names.push(...data.map((f) => f.name));
        if (data.length < PAGE) return names;
      }
    },
  };
}
