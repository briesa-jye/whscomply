import { enquiryText, readEnquiry } from "@/lib/enquiry";

const fail = (status: number, message: string) => Response.json({ message }, { status });

/**
 * Takes an Enterprise enquiry. With RESEND_API_KEY, ENQUIRY_FROM and ENQUIRY_TO set it is emailed;
 * until then it is written to the server log so it can still be read there.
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
  const { enquiry, error } = readEnquiry(body);
  if (error) return fail(400, error);

  const { RESEND_API_KEY: key, ENQUIRY_FROM: from, ENQUIRY_TO: to } = process.env;
  if (!key || !from || !to) {
    console.log(`[enterprise enquiry]\n${enquiryText(enquiry)}`);
    return Response.json({ ok: true });
  }
  const sent = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, reply_to: enquiry.email, subject: `Enterprise enquiry: ${enquiry.company}`, text: enquiryText(enquiry) }),
  }).catch(() => null);
  if (!sent?.ok) {
    console.error(`[enterprise enquiry, email failed ${sent?.status ?? "no response"}]\n${enquiryText(enquiry)}`);
    return fail(502, "That did not send. Please try again in a few minutes.");
  }
  return Response.json({ ok: true });
}
