import { accountsOn, supabase } from "./supabase/client";

/** What an AI request is sent with: the person's own sign-in, so the server knows a customer is asking. */
export async function aiHeaders(): Promise<Record<string, string>> {
  const token = accountsOn ? (await supabase().auth.getSession()).data.session?.access_token : undefined;
  return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}
