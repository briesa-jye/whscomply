/**
 * Reading a PowerPoint (.pptx) into slides. Pure and in the browser: a .pptx is a zip of XML, so this needs no server and no AI.
 *
 * Kept per slide: the title, the text (as paragraphs, tables as one line per row), the pictures and the speaker notes.
 * Not kept: layout and design, charts, SmartArt, animations, audio and video. Each of those is named in `warnings` so the
 * builder knows to look at that slide. Hidden slides are skipped and named. The result is a proposal for the builder to
 * review and edit, never published by itself.
 *
 * Uses `jszip`, which is already installed (the Word reader brings it in); it is now a direct dependency.
 */

import JSZip from "jszip";

export type PptxImage = { name: string; type: string; data: Uint8Array };
export type PptxSlide = { title: string; body: string[]; images: PptxImage[]; notes?: string };
export type PptxDeck = { title: string; slides: PptxSlide[]; warnings: string[] };

const IMAGE_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif" };

const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

/** The paragraphs of a piece of XML: the text of each <a:p>, runs joined, line breaks as spaces, blanks dropped. */
function paragraphs(xml: string): string[] {
  const out: string[] = [];
  for (const m of xml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g)) {
    // a line break is a space between the runs on either side
    const withBreaks = m[1].replace(/<a:br\b[^>]*\/>/g, "<a:t> </a:t>");
    const joined = [...withBreaks.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)].map((x) => x[1]).join("");
    const clean = decode(joined).replace(/\s+/g, " ").trim();
    if (clean) out.push(clean);
  }
  return out;
}

const attr = (xml: string, name: string) => xml.match(new RegExp(`${name}="([^"]*)"`))?.[1];

/** Resolves a relationship target (such as "../media/image1.png") against the folder of the file that holds it. */
function resolve(folder: string, target: string): string {
  if (target.startsWith("/")) return target.slice(1);
  const parts = folder.split("/").filter(Boolean);
  for (const seg of target.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg !== "." && seg !== "") parts.push(seg);
  }
  return parts.join("/");
}

function relationships(xml: string | null): Map<string, { type: string; target: string }> {
  const map = new Map<string, { type: string; target: string }>();
  if (!xml) return map;
  for (const m of xml.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const id = attr(m[1], "Id");
    const target = attr(m[1], "Target");
    if (id && target) map.set(id, { type: attr(m[1], "Type") ?? "", target });
  }
  return map;
}

const NOT_BODY = /<p:ph\b[^>]*type="(?:sldNum|ftr|dt|hdr)"/;
const TITLE = /<p:ph\b[^>]*type="(?:title|ctrTitle)"/;

export async function readPptx(data: ArrayBuffer | Uint8Array): Promise<PptxDeck> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  // an old binary .ppt starts with the OLE signature
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) throw new Error("This is an old .ppt file. Open it in PowerPoint and save it as .pptx first.");
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw new Error("This does not look like a PowerPoint (.pptx) file.");
  }
  const text = async (path: string) => (await zip.file(path)?.async("string")) ?? null;
  const presentation = await text("ppt/presentation.xml");
  if (!presentation) throw new Error("This does not look like a PowerPoint (.pptx) file.");

  const presRels = relationships(await text("ppt/_rels/presentation.xml.rels"));
  const slideIds = [...presentation.matchAll(/<p:sldId\b([^>]*)\/?>/g)].map((m) => attr(m[1], "r:id")).filter((x): x is string => !!x);
  const warnings: string[] = [];
  const slides: Working[] = [];

  for (let n = 0; n < slideIds.length; n++) {
    const label = `Slide ${n + 1}`;
    const rel = presRels.get(slideIds[n]);
    if (!rel) continue;
    const path = resolve("ppt", rel.target);
    const xml = await text(path);
    if (!xml) continue;
    if (/<p:sld\b[^>]*\bshow="0"/.test(xml)) {
      warnings.push(`${label} is hidden in the presentation, so it was skipped.`);
      continue;
    }
    const folder = path.slice(0, path.lastIndexOf("/"));
    const rels = relationships(await text(`${folder}/_rels/${path.slice(path.lastIndexOf("/") + 1)}.rels`));

    let title = "";
    const body: string[] = [];
    const images: PptxImage[] = [];
    const skipped = new Set<string>();

    for (const m of xml.matchAll(/<p:sp\b[\s\S]*?<\/p:sp>|<p:graphicFrame\b[\s\S]*?<\/p:graphicFrame>|<p:pic\b[\s\S]*?<\/p:pic>/g)) {
      const el = m[0];
      if (el.startsWith("<p:sp")) {
        if (NOT_BODY.test(el)) continue;
        const ps = paragraphs(el);
        if (TITLE.test(el)) title = title ? `${title} ${ps.join(" ")}` : ps.join(" ");
        else body.push(...ps);
      } else if (el.startsWith("<p:graphicFrame")) {
        if (/<a:tbl\b/.test(el)) {
          for (const row of el.matchAll(/<a:tr\b[\s\S]*?<\/a:tr>/g)) {
            const cells = [...row[0].matchAll(/<a:tc\b[\s\S]*?<\/a:tc>/g)].map((c) => paragraphs(c[0]).join(" "));
            if (cells.some((c) => c)) body.push(cells.join(" | "));
          }
        } else if (/<c:chart\b/.test(el)) skipped.add("a chart");
        else if (/<dgm:relIds\b/.test(el)) skipped.add("a SmartArt diagram");
        else skipped.add("an object");
      } else {
        if (/<a:(?:videoFile|audioFile|wavAudioFile)\b/.test(el)) {
          skipped.add("audio or video");
          continue;
        }
        const id = el.match(/<a:blip\b[^>]*r:embed="([^"]*)"/)?.[1];
        const target = id ? rels.get(id)?.target : undefined;
        if (!target) continue;
        const file = resolve(folder, target);
        const ext = file.slice(file.lastIndexOf(".") + 1).toLowerCase();
        const type = IMAGE_TYPES[ext];
        if (!type) {
          skipped.add(`a .${ext} picture`);
          continue;
        }
        const entry = zip.file(file);
        if (entry) images.push({ name: file.slice(file.lastIndexOf("/") + 1), type, data: await entry.async("uint8array") });
      }
    }

    let notes: string | undefined;
    const notesRel = [...rels.values()].find((r) => /\/notesSlide$/.test(r.type));
    if (notesRel) {
      const nx = await text(resolve(folder, notesRel.target));
      if (nx) {
        const parts: string[] = [];
        for (const m of nx.matchAll(/<p:sp\b[\s\S]*?<\/p:sp>/g)) if (/<p:ph\b[^>]*type="body"/.test(m[0])) parts.push(...paragraphs(m[0]));
        if (parts.length) notes = parts.join("\n");
      }
    }

    for (const what of skipped) warnings.push(`${label} has ${what} that was not imported. Check the slide and add what is missing.`);
    slides.push({ title, body, images, ...(notes ? { notes } : {}), number: n + 1 });
  }

  tidyRunning(slides, warnings);
  // with no title box, the first line stands in as the title
  for (const sl of slides) if (!sl.title && sl.body.length) sl.title = sl.body.shift() as string;

  const core = await text("docProps/core.xml");
  const coreTitle = core ? decode(core.match(/<dc:title>([\s\S]*?)<\/dc:title>/)?.[1] ?? "").trim() : "";
  return { title: coreTitle || slides[0]?.title || "", slides: slides.map((x) => ({ title: x.title, body: x.body, images: x.images, ...(x.notes ? { notes: x.notes } : {}) })), warnings };
}

type Working = PptxSlide & { number: number };

/** A fingerprint of a picture's bytes, to tell the same picture on different slides. */
function fingerprint(b: Uint8Array): string {
  let h = 2166136261;
  for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619) >>> 0;
  return `${b.length}:${h}`;
}

/**
 * Decks repeat things on every slide that are not part of what the slide says: a footer typed into a plain text box, the slide number,
 * a logo. Left in, each slide would open with them. In a deck of six or more slides, text that sits on at least 40% of them (and 4 or more),
 * a bare slide number, and a picture on at least 40% of them are left out, and the builder is told. A picture twice on one slide is kept once.
 */
function tidyRunning(slides: Working[], warnings: string[]) {
  const n = slides.length;
  // slide numbers typed as text
  for (const sl of slides) sl.body = sl.body.filter((l) => l !== String(sl.number));
  for (const sl of slides) {
    const seen = new Set<string>();
    sl.images = sl.images.filter((img) => {
      const k = fingerprint(img.data);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  if (n < 6) return;
  const need = Math.max(4, Math.ceil(n * 0.4));

  const lines = new Map<string, number>();
  for (const sl of slides) for (const l of new Set(sl.body)) lines.set(l, (lines.get(l) ?? 0) + 1);
  const gone = [...lines].filter(([, c]) => c >= need).map(([l]) => l);
  if (gone.length) {
    for (const sl of slides) sl.body = sl.body.filter((l) => !gone.includes(l));
    warnings.push(`Text that repeats on most slides (a footer or header) was left out: ${gone.map((g) => `"${g.length > 60 ? `${g.slice(0, 57)}...` : g}"`).join(", ")}.`);
  }

  const pics = new Map<string, number>();
  for (const sl of slides) for (const k of new Set(sl.images.map((i) => fingerprint(i.data)))) pics.set(k, (pics.get(k) ?? 0) + 1);
  const logos = new Set([...pics].filter(([, c]) => c >= need).map(([k]) => k));
  if (logos.size) {
    for (const sl of slides) sl.images = sl.images.filter((i) => !logos.has(fingerprint(i.data)));
    warnings.push(`${logos.size === 1 ? "A picture" : `${logos.size} pictures`} repeated on most slides (probably a logo or background) ${logos.size === 1 ? "was" : "were"} left out.`);
  }
}
