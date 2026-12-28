import { createClient } from "@supabase/supabase-js";

/**
 * A server's connection made with a person's own sign-in, so the database decides what it can see.
 * The header must be spelled "Authorization": the client library already sets that name, and a second spelling is
 * sent as well as it, not instead of it, which Supabase rejects.
 */
export const asUser = (url: string, key: string, token: string, send?: typeof fetch) =>
  createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` }, fetch: send }, auth: { persistSession: false } });
