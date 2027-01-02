import type { ReactNode } from "react";

/** Inline **bold** and `code`. Everything else is plain text, so model output can never inject markup. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4)
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2)
      return (
        <code
          key={i}
          className="rounded bg-tint px-1 py-0.5 font-mono text-[0.85em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    return part;
  });
}

/** `start` is the number a numbered list was written with, so one interrupted by bullets carries on from there. */
type Block = { kind: "p" | "ul" | "ol" | "h"; lines: string[]; start?: number };

export function parse(src: string): Block[] {
  const blocks: Block[] = [];
  let cur: Block | null = null;
  const push = (kind: Block["kind"], line: string, start?: number) => {
    if (cur && cur.kind === kind) cur.lines.push(line);
    else {
      cur = { kind, lines: [line], start };
      blocks.push(cur);
    }
  };
  for (const raw of src.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      // a blank line between numbered items is still one list
      if ((cur as Block | null)?.kind !== "ol") cur = null;
      continue;
    }
    if (/^#{1,4}\s+/.test(line)) {
      cur = null;
      blocks.push({ kind: "h", lines: [line.replace(/^#{1,4}\s+/, "")] });
    } else if (/^\s*[-*]\s+/.test(line))
      push("ul", line.replace(/^\s*[-*]\s+/, ""));
    else if (/^\s*\d+[.)]\s+/.test(line))
      push("ol", line.replace(/^\s*\d+[.)]\s+/, ""), parseInt(line, 10));
    else push("p", line); // lines of one paragraph stay together
  }
  return blocks;
}

const slug = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** With `anchors`, headings become real headings with ids, so a contents list can link to them. */
export function Markdown({ text, anchors = false }: { text: string; anchors?: boolean }) {
  return (
    <div className="space-y-3 text-[15px] leading-relaxed">
      {parse(text).map((b, i) => {
        if (b.kind === "h" && anchors)
          return (
            <h2 key={i} id={slug(b.lines[0])} className="scroll-mt-24 pt-3 font-display text-lg font-extrabold first:pt-0">
              {inline(b.lines[0])}
            </h2>
          );
        if (b.kind === "h")
          return (
            <p key={i} className="font-display text-base font-extrabold">
              {inline(b.lines[0])}
            </p>
          );
        if (b.kind === "ul")
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {b.lines.map((l, j) => (
                <li key={j}>{inline(l)}</li>
              ))}
            </ul>
          );
        if (b.kind === "ol")
          return (
            <ol key={i} start={b.start} className="list-decimal space-y-1 pl-5">
              {b.lines.map((l, j) => (
                <li key={j}>{inline(l)}</li>
              ))}
            </ol>
          );
        return <p key={i}>{inline(b.lines.join(" "))}</p>;
      })}
    </div>
  );
}
