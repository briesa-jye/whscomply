import { createClient } from "@supabase/supabase-js";
import { serviceDb } from "@/lib/admin-server";
import { emailOf, emailProblem } from "@/lib/auth";
import { reportError } from "@/lib/errors-server";
import { adminEmails, sendEmail } from "@/lib/notify";
import { rateLimit } from "@/lib/rate-limit";
import { CONTACT_EMAIL } from "@/lib/site";

const fail = (status: number, message: string) => Response.json({ message }, { status });
const tooMany = rateLimit(3, 10 * 60 * 1000);

/** The address of whoever is signed in, as the sign-in service knows it, or null. */
async function signedIn(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return null;
  const { data } = await createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).auth.getUser(token);
  return data.user?.email ?? null;
}

/**
 * Takes a request to delete an account. Nothing is deleted here: it is saved for the admin page and emailed, and a person
 * checks who is asking before removing anything.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { email?: unknown; note?: unknown; website?: unknown } | null;
  if (!body) return fail(400, "The form could not be read.");
  // a field people cannot see: only bots fill it in
  if (body.website) return Response.json({ ok: true });
  if (tooMany(req)) return fail(429, "Please wait a few minutes and try again.");

  const proven = await signedIn(req);
  const email = proven ?? emailOf(typeof body.email === "string" ? body.email : "");
  const problem = proven ? "" : emailProblem(email);
  if (problem) return fail(400, problem);
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 1000) : "";
  const details = {
    name: "Account deletion request",
    email,
    company: proven ? "Sent while signed in" : "Sent without signing in: confirm the address first",
    message: `ACCOUNT DELETION REQUEST${note ? `\n${note}` : ""}`,
  };

  const db = serviceDb();
  const saved = db ? await db.from("enquiries").insert({ details }).select("id").single() : null;
  if (saved?.error) await reportError("server", `Deletion request not saved: ${saved.error.message}`, "/api/delete-account");
  const id = saved?.data?.id as number | undefined;

  const to = process.env.ENQUIRY_TO || (await adminEmails(db));
  const emailed = await sendEmail(to, "Account deletion request", `${details.message}\n\nAccount: ${email}\n${details.company}`, email);
  if (emailed && id) await db!.from("enquiries").update({ emailed: true }).eq("id", id);
  if (!emailed) await reportError("server", "Deletion request email was not sent", "/api/delete-account");
  if (!emailed && !id) return fail(502, `That did not send. Please email ${CONTACT_EMAIL} instead.`);
  return Response.json({ ok: true });
}
