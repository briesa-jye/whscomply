/**
 * Who may see the admin page: a signed-in account whose confirmed email is listed in ADMIN_EMAILS on the server.
 * The list is not in the code, which is public.
 */
import { createClient } from "@supabase/supabase-js";

export const adminList = (value: string | undefined) => (value ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);

export async function adminOnly(req: Request): Promise<Response | null> {
  const fail = (status: number, message: string) => Response.json({ message }, { status });
  const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key, ADMIN_EMAILS } = process.env;
  if (!url || !key) return fail(503, "Accounts are not switched on.");
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return fail(401, "Sign in first.");
  const { data } = await createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).auth.getUser(token);
  const user = data.user;
  if (!user?.email) return fail(401, "Sign in again.");
  const admins = adminList(ADMIN_EMAILS);
  if (!admins.length) return fail(503, "No admin is set up yet. Add ADMIN_EMAILS in Vercel with your email address, then redeploy.");
  if (!user.email_confirmed_at || !admins.includes(user.email.toLowerCase())) return fail(403, "This account is not an admin.");
  return null;
}
