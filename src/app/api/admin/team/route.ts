import { adminList, adminOnly, serviceDb } from "@/lib/admin-server";
import { emailOf, emailProblem } from "@/lib/auth";
import { SITE_URL } from "@/lib/site";

const fail = (status: number, message: string) => Response.json({ message }, { status });

async function context(req: Request) {
  const who = await adminOnly(req);
  if (who instanceof Response) return who;
  const db = serviceDb();
  return db ? { db, me: who.email } : fail(503, "Add SUPABASE_SECRET_KEY in Vercel, then redeploy.");
}

export async function GET(req: Request) {
  const c = await context(req);
  if (c instanceof Response) return c;
  const rows = await c.db.from("platform_admins").select("email,invited_by,created_at").order("created_at");
  if (rows.error) return fail(502, rows.error.message);
  const fixed = adminList(process.env.ADMIN_EMAILS);
  return Response.json(
    {
      me: c.me,
      admins: [...fixed.map((email) => ({ email, fixed: true })), ...rows.data.filter((r) => !fixed.includes(r.email)).map((r) => ({ email: r.email as string, fixed: false }))],
    },
    { headers: { "cache-control": "no-store" } },
  );
}

async function emailFrom(req: Request) {
  const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
  return emailOf(typeof body?.email === "string" ? body.email : "");
}

export async function POST(req: Request) {
  const c = await context(req);
  if (c instanceof Response) return c;
  const email = await emailFrom(req);
  const problem = emailProblem(email);
  if (problem) return fail(400, problem);
  const added = await c.db.from("platform_admins").upsert({ email, invited_by: c.me }, { onConflict: "email", ignoreDuplicates: true });
  if (added.error) return fail(502, added.error.message);

  const link = `${SITE_URL}/admin`;
  const { RESEND_API_KEY, REMINDERS_FROM } = process.env;
  const sent = RESEND_API_KEY
    ? await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: REMINDERS_FROM || "WHSCOMPLY <noreply@whscomply.com.au>",
          to: email,
          reply_to: c.me,
          subject: "You have been invited to WHSCOMPLY admin",
          text: `${c.me} has invited you to the WHSCOMPLY admin page.\n\nOpen ${link} and choose "Create my password" using this email address (${email}). If you already have a WHSCOMPLY account with this email, just sign in.\n`,
        }),
      }).then((r) => r.ok, () => false)
    : false;
  return Response.json({ message: sent ? `Invitation emailed to ${email}.` : `${email} is now an admin. The email did not send, so give them this link: ${link}` });
}

export async function DELETE(req: Request) {
  const c = await context(req);
  if (c instanceof Response) return c;
  const email = await emailFrom(req);
  if (email === c.me) return fail(400, "You cannot remove yourself.");
  const gone = await c.db.from("platform_admins").delete().eq("email", email);
  if (gone.error) return fail(502, gone.error.message);
  return Response.json({ message: `${email} can no longer open the admin page.` });
}
