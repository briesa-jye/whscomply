/**
 * Who may see the admin pages: a signed-in account whose confirmed email is in the platform_admins table, or listed in
 * ADMIN_EMAILS on the server. Neither list is in the code, which is public.
 */
import { createClient } from "@supabase/supabase-js";

export const adminList = (value: string | undefined) => (value ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);

const quiet = { auth: { persistSession: false, autoRefreshToken: false } };

export const serviceDb = () => {
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret } = process.env;
  return url && secret ? createClient(url, secret, quiet) : null;
};

const fail = (status: number, message: string) => Response.json({ message }, { status });

/** The admin's email, or the Response that turns them away. */
export async function adminOnly(req: Request): Promise<Response | { email: string }> {
  const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key, ADMIN_EMAILS } = process.env;
  if (!url || !key) return fail(503, "Accounts are not switched on.");
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return fail(401, "Sign in first.");
  const { data } = await createClient(url, key, quiet).auth.getUser(token);
  const user = data.user;
  if (!user?.email) return fail(401, "Sign in again.");
  const email = user.email.toLowerCase();
  const no = fail(403, "This account is not an admin.");
  if (!user.email_confirmed_at) return no;
  if (adminList(ADMIN_EMAILS).includes(email)) return { email };
  const db = serviceDb();
  if (!db) return fail(503, "Add SUPABASE_SECRET_KEY in Vercel, then redeploy.");
  const found = await db.from("platform_admins").select("email").eq("email", email).maybeSingle();
  if (found.error) return fail(502, "Your account could not be checked just now.");
  return found.data ? { email } : no;
}
