import { worthReporting } from "@/lib/errors";

let sent = 0;

/** Errors in someone's browser that nothing caught. A few per page load is enough to know. */
function report(error: unknown) {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error ?? "");
  if (sent >= 5 || !worthReporting(message)) return;
  sent++;
  navigator.sendBeacon?.("/api/errors", JSON.stringify({ message: message.slice(0, 500), place: location.pathname }));
}

window.addEventListener("error", (e) => report(e.error ?? e.message));
window.addEventListener("unhandledrejection", (e) => report(e.reason));
