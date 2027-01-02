/** Keeps an error and emails the admins about a new one. Never throws: reporting must not add a second failure. */
import { serviceDb } from "./admin-server";
import { fingerprint, scrub, worthReporting, type Report } from "./errors";
import { adminEmails, sendEmail } from "./notify";

export async function reportError(source: Report["source"], error: unknown, place: string) {
  try {
    const raw = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    // a developer's machine and preview copies are not the live site
    if (process.env.VERCEL_ENV !== "production" || !worthReporting(raw)) return;
    const report: Report = { source, message: scrub(raw), place: scrub(place).slice(0, 200) };
    const db = serviceDb();
    if (!db) return;
    const { data: tell, error: failed } = await db.rpc("record_error", { fp: fingerprint(report), src: source, msg: report.message, at_place: report.place });
    if (failed) return console.error("error not recorded", failed.message);
    if (tell)
      await sendEmail(
        await adminEmails(db),
        `WHSCOMPLY error: ${report.message.slice(0, 80)}`,
        `${report.message}\n\nWhere: ${report.place || "unknown"} (${source})\n\nSee all errors at https://www.whscomply.com.au/admin`,
      );
  } catch (x) {
    console.error("error not recorded", (x as Error).message);
  }
}
