/** What is kept about an error, and which ones are worth keeping. Pure, and used by both the browser and the server. */

export type Report = { source: "server" | "browser"; message: string; place: string };

/** Takes out what could identify a person: email addresses, long numbers, and the query part of an address. */
export const scrub = (text: string) =>
  text
    .replace(/[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+/g, "[email]")
    .replace(/\?[^\s"')]*/g, "")
    .replace(/\+?\d[\d ]{6,}\d/g, "[number]")
    .slice(0, 500);

// the visitor's connection, their browser or an add-on: nothing here to fix
const NOISE = /^script error\.?$|resizeobserver|extension:\/\/|aborterror|aborted|failed to fetch|load failed|networkerror|fetching the script/i;

export const worthReporting = (message: string) => !!message.trim() && !NOISE.test(message);

/** The same fault gets the same key, whatever ids or counts are in its message. */
export function fingerprint(r: Report) {
  const text = `${r.source}|${r.message.replace(/[0-9a-f]{8}-[0-9a-f-]{27}|\d+/gi, "#")}|${r.place.replace(/\/[^/]*\d[^/]*/g, "/#")}`;
  let a = 5381;
  let b = 52711;
  for (let i = 0; i < text.length; i++) {
    a = (a * 33) ^ text.charCodeAt(i);
    b = (b * 31) ^ text.charCodeAt(i);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
