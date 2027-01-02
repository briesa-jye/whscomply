import type { Instrumentation } from "next";
import { reportError } from "@/lib/errors-server";

/** Errors Next.js catches on the server. Ones a route handles itself are reported where they are caught. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  await reportError("server", error, context.routePath || request.path);
};
