import { clientAmounts, GST_RATE, sectionsOf, validUntil, type Lead, type Quote } from "@/lib/quotes";

/**
 * What the client sees of a quote, carried inside the link itself so that it opens anywhere. It holds what the client is
 * shown and nothing else: no costs, rates or margin. When the database arrives the link will point at a stored copy
 * instead; this is the same snapshot, so the page that shows it does not change.
 */
export type SharedQuote = {
  v: 1;
  /** the quote's id, used to record an acceptance against it */
  id: string;
  number: string;
  rev: number;
  title: string;
  company: { name: string; abn: string; email: string; phone: string };
  client: { name: string; contact: string; address: string };
  issuedOn: string;
  validUntil: string;
  message: string;
  /** sections, each with its lines as [description, qty, unit, amount] */
  sections: { name: string; lines: [string, number, string, number][] }[];
  exclusions: string;
  terms: string;
};

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function snapshot(q: Quote, lead: Lead | undefined, company: SharedQuote["company"]): SharedQuote {
  const amt = clientAmounts(q);
  return {
    v: 1,
    id: q.id,
    number: q.number,
    rev: q.revision,
    title: q.title,
    company,
    client: { name: lead?.client ?? "", contact: lead?.contact ?? "", address: lead?.address ?? "" },
    issuedOn: q.issuedOn,
    validUntil: validUntil(q),
    message: q.message ?? "",
    sections: sectionsOf(q).map((s) => ({ name: s.name, lines: s.lines.map((l): [string, number, string, number] => [l.description, l.qty, l.unit, amt[l.id] ?? 0]) })),
    exclusions: q.exclusions,
    terms: q.terms,
  };
}

export function sharedTotals(s: SharedQuote) {
  const sections = s.sections.map((x) => ({ name: x.name, total: r2(x.lines.reduce((n, l) => n + l[3], 0)) }));
  const exGst = r2(sections.reduce((n, x) => n + x.total, 0));
  const gst = r2(exGst * GST_RATE);
  return { sections, exGst, gst, total: r2(exGst + gst) };
}

/* ---------- the link ---------- */

const b64 = (bytes: Uint8Array) => {
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64 = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/*
 * To keep links short the snapshot travels as a list in a fixed order, with no field names, dates as day numbers and
 * money as whole cents. The standard terms and exclusions travel as the number 1. These two texts are frozen: a link
 * already sent must keep reading the way it did, even if the defaults for new quotes change. Links made before this
 * (the snapshot written out in full) still open.
 */
const STOCK_TERMS = "Prices are in Australian dollars and include GST where shown. Payment is by progress claims under the contract. Variations are priced and agreed in writing before the work starts.";
const STOCK_EXCLUSIONS = "Council and authority fees. Latent conditions. Work not described in this quote.";

const DAY = 86_400_000;
const EPOCH = Date.UTC(2020, 0, 1);
const toDay = (d: string) => (d ? Math.round((Date.parse(`${d}T00:00:00Z`) - EPOCH) / DAY) : 0);
const fromDay = (n: unknown) => (typeof n === "number" && n > 0 && n < 100_000 ? new Date(EPOCH + n * DAY).toISOString().slice(0, 10) : "");

function pack(s: SharedQuote): unknown[] {
  const from = toDay(s.issuedOn);
  return [
    s.id,
    s.number,
    s.rev,
    s.title,
    [s.company.name, s.company.abn, s.company.email, s.company.phone],
    [s.client.name, s.client.contact, s.client.address],
    from,
    toDay(s.validUntil) - from,
    s.message,
    s.sections.map((x) => [x.name, x.lines.map(([d, qty, unit, amount]) => [d, qty, unit, Math.round(amount * 100)])]),
    s.exclusions === STOCK_EXCLUSIONS ? 1 : s.exclusions,
    s.terms === STOCK_TERMS ? 1 : s.terms,
  ];
}

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** A packed list back into the written-out shape, which is then checked like any other. */
function unpack(a: unknown[]): Record<string, unknown> {
  const [id, number, rev, title, co, cl, from, days, message, sections, exclusions, terms] = a;
  const [name, abn, email, phone] = list(co);
  const [client, contact, address] = list(cl);
  return {
    v: 1,
    id,
    number,
    rev,
    title,
    company: { name, abn, email, phone },
    client: { name: client, contact, address },
    issuedOn: fromDay(from),
    validUntil: fromDay(num(from) + num(days)),
    message,
    sections: list(sections).map((x) => {
      const [section, lines] = list(x);
      return { name: section, lines: list(lines).map((l) => [list(l)[0], list(l)[1], list(l)[2], num(list(l)[3]) / 100]) };
    }),
    exclusions: exclusions === 1 ? STOCK_EXCLUSIONS : exclusions,
    terms: terms === 1 ? STOCK_TERMS : terms,
  };
}

/** Packs the snapshot into text that is safe in a link. Squeezed when the browser can, so the link stays short. */
export async function encodeShare(s: SharedQuote): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(pack(s)));
  if (typeof CompressionStream === "undefined") return `p${b64(raw)}`;
  return `z${b64(await pipe(raw, new CompressionStream("deflate-raw")))}`;
}

const str = (v: unknown, max = 5000) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Reads a link back, or returns null when it is damaged or is not a quote. Everything is re-checked, never trusted. */
export async function decodeShare(text: string): Promise<SharedQuote | null> {
  try {
    const kind = text[0];
    if (kind !== "z" && kind !== "p") return null;
    let bytes = unb64(text.slice(1));
    if (kind === "z") bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
    const o = Array.isArray(parsed) ? unpack(parsed) : (parsed as Record<string, unknown>);
    if (o.v !== 1 || !Array.isArray(o.sections)) return null;
    const co = (o.company ?? {}) as Record<string, unknown>;
    const cl = (o.client ?? {}) as Record<string, unknown>;
    return {
      v: 1,
      id: str(o.id, 80),
      number: str(o.number, 40),
      rev: num(o.rev) || 1,
      title: str(o.title, 300),
      company: { name: str(co.name, 200), abn: str(co.abn, 40), email: str(co.email, 200), phone: str(co.phone, 60) },
      client: { name: str(cl.name, 200), contact: str(cl.contact, 200), address: str(cl.address, 300) },
      issuedOn: str(o.issuedOn, 10),
      validUntil: str(o.validUntil, 10),
      message: str(o.message, 2000),
      sections: (o.sections as unknown[]).slice(0, 60).map((x) => {
        const sec = x as { name?: unknown; lines?: unknown };
        return {
          name: str(sec.name, 200),
          lines: (Array.isArray(sec.lines) ? sec.lines : []).slice(0, 300).map((l): [string, number, string, number] => {
            const a = Array.isArray(l) ? l : [];
            return [str(a[0], 400), num(a[1]), str(a[2], 30), num(a[3])];
          }),
        };
      }),
      exclusions: str(o.exclusions),
      terms: str(o.terms),
    };
  } catch {
    return null;
  }
}

export const shareUrl = (origin: string, code: string) => `${origin}/q#${code}`;
