import { reportError } from "@/lib/errors-server";
import { rateLimit } from "@/lib/rate-limit";

const tooMany = rateLimit(20, 10 * 60 * 1000);

/** A browser telling us something broke. Anyone can call it, so it is limited and only this site is heard. */
export async function POST(req: Request) {
  const done = new Response(null, { status: 204 });
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== req.headers.get("host") || tooMany(req)) return done;
  try {
    const { message, place } = JSON.parse((await req.text()).slice(0, 2000)) as { message?: unknown; place?: unknown };
    if (typeof message === "string") await reportError("browser", message, typeof place === "string" ? place : "");
  } catch {
    // not a report
  }
  return done;
}
