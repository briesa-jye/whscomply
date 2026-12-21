import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { readPptx } from "../pptx";

/** A small but real .pptx: the same parts PowerPoint writes, with only what the reader uses. */
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const para = (t: string) => `<a:p><a:r><a:t>${t}</a:t></a:r></a:p>`;
const shape = (ph: string | null, ...ps: string[]) => `<p:sp><p:nvSpPr><p:cNvPr id="2" name="s"/><p:cNvSpPr/><p:nvPr>${ph ? `<p:ph type="${ph}"/>` : ""}</p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/>${ps.join("")}</p:txBody></p:sp>`;
const pic = (rid: string) => `<p:pic><p:nvPicPr><p:cNvPr id="4" name="p"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rid}"/></p:blipFill><p:spPr/></p:pic>`;
const slideXml = (inner: string, attrs = "") => `<?xml version="1.0"?><p:sld ${NS}${attrs}><p:cSld><p:spTree>${inner}</p:spTree></p:cSld></p:sld>`;
const rels = (items: [string, string, string][]) => `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.map(([id, type, target]) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`).join("")}</Relationships>`;

type Slide = { xml: string; rels?: [string, string, string][] };
async function build(slides: Slide[], extra: (zip: JSZip) => void = () => {}, title = ""): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file("ppt/presentation.xml", `<?xml version="1.0"?><p:presentation ${NS}><p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`).join("")}</p:sldIdLst></p:presentation>`);
  zip.file("ppt/_rels/presentation.xml.rels", rels(slides.map((_, i) => [`rId${i + 1}`, "slide", `slides/slide${i + 1}.xml`] as [string, string, string])));
  slides.forEach((s, i) => {
    zip.file(`ppt/slides/slide${i + 1}.xml`, s.xml);
    if (s.rels) zip.file(`ppt/slides/_rels/slide${i + 1}.xml.rels`, rels(s.rels));
  });
  if (title) zip.file("docProps/core.xml", `<cp:coreProperties xmlns:cp="x" xmlns:dc="y"><dc:title>${title}</dc:title></cp:coreProperties>`);
  extra(zip);
  return zip.generateAsync({ type: "uint8array" });
}

// a 1 pixel PNG
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

describe("readPptx", () => {
  it("reads titles and text in slide order, with the deck's own title", async () => {
    const deck = await readPptx(
      await build(
        [
          { xml: slideXml(shape("ctrTitle", para("Welcome to 14 Marsh Ave")) + shape("subTitle", para("Site induction"))) },
          { xml: slideXml(shape("title", para("Emergency")) + shape("body", para("Assembly point is the north gate"), para("Call 000 first"))) },
        ],
        () => {},
        "Marsh Ave induction",
      ),
    );
    expect(deck.title).toBe("Marsh Ave induction");
    expect(deck.slides.map((s) => s.title)).toEqual(["Welcome to 14 Marsh Ave", "Emergency"]);
    expect(deck.slides[0].body).toEqual(["Site induction"]);
    expect(deck.slides[1].body).toEqual(["Assembly point is the north gate", "Call 000 first"]);
    expect(deck.warnings).toEqual([]);
  });
  it("follows the order in the presentation, not the file names", async () => {
    const zip = await build([{ xml: slideXml(shape("title", para("First"))) }, { xml: slideXml(shape("title", para("Second"))) }]);
    const z = await JSZip.loadAsync(zip);
    // swap the order of the two ids
    const pres = (await z.file("ppt/presentation.xml")!.async("string")).replace('r:id="rId1"', "TMP").replace('r:id="rId2"', 'r:id="rId1"').replace("TMP", 'r:id="rId2"');
    z.file("ppt/presentation.xml", pres);
    const deck = await readPptx(await z.generateAsync({ type: "uint8array" }));
    expect(deck.slides.map((s) => s.title)).toEqual(["Second", "First"]);
  });
  it("decodes entities, joins runs and turns line breaks into spaces", async () => {
    const run = (t: string) => `<a:r><a:t>${t}</a:t></a:r>`;
    const deck = await readPptx(await build([{ xml: slideXml(shape("title", `<a:p>${run("PPE &amp; ")}${run("hard hats")}</a:p>`) + shape(null, `<a:p>${run("Line one")}<a:br/>${run("line two")}</a:p>`, para("Fish &lt;3 chips &#38; more"))) }]));
    expect(deck.slides[0].title).toBe("PPE & hard hats");
    expect(deck.slides[0].body).toEqual(["Line one line two", "Fish <3 chips & more"]);
  });
  it("uses the first line as the title when there is no title box, and drops footers and slide numbers", async () => {
    const deck = await readPptx(await build([{ xml: slideXml(shape(null, para("Site rules"), para("Hard hats")) + shape("sldNum", para("3")) + shape("ftr", para("Northgate Builders"))) }]));
    expect(deck.slides[0]).toMatchObject({ title: "Site rules", body: ["Hard hats"] });
  });
  it("reads a table one row to a line", async () => {
    const cell = (t: string) => `<a:tc><a:txBody><a:bodyPr/>${para(t)}</a:txBody></a:tc>`;
    const table = `<p:graphicFrame><a:graphic><a:graphicData><a:tbl><a:tr>${cell("Role")}${cell("Name")}</a:tr><a:tr>${cell("Site manager")}${cell("Sam")}</a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
    const deck = await readPptx(await build([{ xml: slideXml(shape("title", para("Contacts")) + table) }]));
    expect(deck.slides[0].body).toEqual(["Role | Name", "Site manager | Sam"]);
  });
  it("keeps pictures in order, and names the ones it cannot use", async () => {
    const deck = await readPptx(
      await build(
        [{ xml: slideXml(shape("title", para("Map")) + pic("rId1") + pic("rId2")), rels: [["rId1", "image", "../media/map.png"], ["rId2", "image", "../media/logo.emf"]] }],
        (z) => {
          z.file("ppt/media/map.png", PNG);
          z.file("ppt/media/logo.emf", new Uint8Array([1, 2, 3]));
        },
      ),
    );
    expect(deck.slides[0].images).toHaveLength(1);
    expect(deck.slides[0].images[0]).toMatchObject({ name: "map.png", type: "image/png" });
    expect([...deck.slides[0].images[0].data]).toEqual([...PNG]);
    expect(deck.warnings).toEqual(["Slide 1 has a .emf picture that was not imported. Check the slide and add what is missing."]);
  });
  it("reads the speaker notes", async () => {
    const notes = `<?xml version="1.0"?><p:notes ${NS}><p:cSld><p:spTree>${shape("sldImg")}${shape("body", para("Ask who has done a site induction before"))}</p:spTree></p:cSld></p:notes>`;
    const deck = await readPptx(await build([{ xml: slideXml(shape("title", para("Hello"))), rels: [["rId9", "notesSlide", "../notesSlides/notesSlide1.xml"]] }], (z) => z.file("ppt/notesSlides/notesSlide1.xml", notes)));
    expect(deck.slides[0].notes).toBe("Ask who has done a site induction before");
  });
  it("names what it cannot import: charts, SmartArt, video, and hidden slides are skipped", async () => {
    const frame = (inner: string) => `<p:graphicFrame><a:graphic><a:graphicData>${inner}</a:graphicData></a:graphic></p:graphicFrame>`;
    const video = `<p:pic><p:nvPicPr><p:cNvPr id="5" name="v"/><p:cNvPicPr/><p:nvPr><a:videoFile r:link="rId5"/></p:nvPr></p:nvPicPr><p:blipFill><a:blip r:embed="rId1"/></p:blipFill></p:pic>`;
    const deck = await readPptx(
      await build([
        { xml: slideXml(shape("title", para("Stats")) + frame("<c:chart/>")) },
        { xml: slideXml(shape("title", para("Flow")) + frame("<dgm:relIds/>")) },
        { xml: slideXml(shape("title", para("Clip")) + video) },
        { xml: slideXml(shape("title", para("Hidden")), ' show="0"') },
        { xml: slideXml(shape("title", para("Last"))) },
      ]),
    );
    expect(deck.slides.map((s) => s.title)).toEqual(["Stats", "Flow", "Clip", "Last"]);
    expect(deck.warnings).toEqual([
      "Slide 1 has a chart that was not imported. Check the slide and add what is missing.",
      "Slide 2 has a SmartArt diagram that was not imported. Check the slide and add what is missing.",
      "Slide 3 has audio or video that was not imported. Check the slide and add what is missing.",
      "Slide 4 is hidden in the presentation, so it was skipped.",
    ]);
  });
  it("says so plainly for a file that is not a .pptx, and for an old .ppt", async () => {
    await expect(readPptx(new TextEncoder().encode("hello"))).rejects.toThrow("does not look like a PowerPoint");
    await expect(readPptx(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0]))).rejects.toThrow("old .ppt file");
    const zip = new JSZip();
    zip.file("hello.txt", "x");
    await expect(readPptx(await zip.generateAsync({ type: "uint8array" }))).rejects.toThrow("does not look like a PowerPoint");
  });
  it("falls back to the first slide's title for the deck, and handles a deck with no slides", async () => {
    expect((await readPptx(await build([{ xml: slideXml(shape("title", para("Only slide"))) }]))).title).toBe("Only slide");
    expect(await readPptx(await build([]))).toEqual({ title: "", slides: [], warnings: [] });
  });
  describe("running footers, slide numbers and logos", () => {
    const FOOT = "Site induction, Northgate Builders";
    const slidesOf = (count: number, withRunning: boolean): Slide[] =>
      Array.from({ length: count }, (_, i) => ({
        xml: slideXml(shape("title", para(`Topic ${i + 1}`)) + shape(null, para(`Point for slide ${i + 1}`)) + (withRunning ? shape(null, para(FOOT)) + shape(null, para(String(i + 1))) + pic("rId1") + pic("rId2") : "")),
        rels: withRunning ? ([["rId1", "image", "../media/logo.png"], ["rId2", "image", `../media/own${i}.png`]] as [string, string, string][]) : undefined,
      }));
    const files = (count: number) => (z: JSZip) => {
      z.file("ppt/media/logo.png", PNG);
      for (let i = 0; i < count; i++) z.file(`ppt/media/own${i}.png`, Uint8Array.from([...PNG, i + 1]));
    };
    it("leaves out a footer, the slide numbers and a logo that sit on most slides of a longer deck, and says so", async () => {
      const deck = await readPptx(await build(slidesOf(8, true), files(8)));
      expect(deck.slides.map((s) => s.body)).toEqual(Array.from({ length: 8 }, (_, i) => [`Point for slide ${i + 1}`]));
      expect(deck.slides.every((s) => s.images.length === 1)).toBe(true);
      expect(deck.warnings).toEqual([`Text that repeats on most slides (a footer or header) was left out: "${FOOT}".`, "A picture repeated on most slides (probably a logo or background) was left out."]);
    });
    it("does not touch a short deck, except for a slide number typed as text", async () => {
      const deck = await readPptx(await build(slidesOf(5, true), files(5)));
      expect(deck.slides[0].body).toEqual(["Point for slide 1", FOOT]);
      expect(deck.slides[0].images).toHaveLength(2);
      expect(deck.warnings).toEqual([]);
    });
    it("keeps a line that repeats on only a few slides, and a picture used twice on one slide only once", async () => {
      const list = slidesOf(8, false);
      list[1] = { xml: slideXml(shape("title", para("Topic 2")) + shape(null, para("Repeated note")) + pic("rId1") + pic("rId1")), rels: [["rId1", "image", "../media/logo.png"]] };
      list[2] = { xml: slideXml(shape("title", para("Topic 3")) + shape(null, para("Repeated note"))) };
      const deck = await readPptx(await build(list, (z) => z.file("ppt/media/logo.png", PNG)));
      expect(deck.slides[1].body).toEqual(["Repeated note"]);
      expect(deck.slides[1].images).toHaveLength(1);
      expect(deck.warnings).toEqual([]);
    });
  });
});
