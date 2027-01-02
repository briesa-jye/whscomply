import { serviceDb } from "@/lib/admin-server";
import { enquiryText, readEnquiry } from "@/lib/enquiry";
import { reportError } from "@/lib/errors-server";
import { adminEmails, sendEmail } from "@/lib/notify";
import { rateLimit } from "@/lib/rate-limit";
import { CONTACT_EMAIL } from "@/lib/site";

const fail = (status: number, message: string) => Response.json({ message }, { status });
const tooMany = rateLimit(5, 10 * 60 * 1000);

/**
 * Takes an Enterprise enquiry. It is saved for the admin page and emailed to ENQUIRY_TO, or to the admins when that is
 * not set. The sender is told it arrived only if one of those worked.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, "The form could not be read.");
  }
  // a field people cannot see: only bots fill it in
  if ((body as { website?: string } | null)?.website) return Response.json({ ok: true });
  if (tooMany(req)) return fail(429, "That is a lot of enquiries. Please wait a few minutes.");
  const { enquiry, error } = readEnquiry(body);
  if (error) return fail(400, error);

  const db = serviceDb();
  const saved = db ? await db.from("enquiries").insert({ details: enquiry }).select("id").single() : null;
  if (saved?.error) await reportError("server", `Enquiry not saved: ${saved.error.message}`, "/api/enquiry");
  const id = saved?.data?.id as number | undefined;

  const to = process.env.ENQUIRY_TO || (await adminEmails(db));
  const emailed = await sendEmail(to, `Enterprise enquiry: ${enquiry.company}`, enquiryText(enquiry), enquiry.email);
  if (emailed && id) await db!.from("enquiries").update({ emailed: true }).eq("id", id);
  if (!emailed) await reportError("server", "Enquiry email was not sent", "/api/enquiry");
  if (!emailed && !id) return fail(502, `That did not send. Please email ${CONTACT_EMAIL} instead.`);
  return Response.json({ ok: true });
}
