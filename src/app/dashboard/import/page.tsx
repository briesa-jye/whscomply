"use client";

import { useState, type DragEvent } from "react";
import { useStore } from "@/components/app/DemoStore";
import { Select } from "@/components/app/Select";
import { btnDark, btnLight, Card, CardHead, EmptyState, field, PageHeading, Pill } from "@/components/app/ui";
import { DOC_KINDS, me, TICKET_KINDS } from "@/lib/data";
import { prepareImage, saveAttachment } from "@/lib/files";
import { applyImport, type ImportResult } from "@/lib/import-apply";
import {
  FIELDS,
  guessFile,
  KIND_LABEL,
  IMPORT_ORDER,
  mapColumns,
  parseDelimited,
  planItems,
  readTable,
  TEMPLATES,
  type ImportKind,
  type Mapping,
  type Rows,
  type Table,
} from "@/lib/import";
import { isAdmin, myRole } from "@/lib/roles";

type Sheet = { id: string; source: string; table: Table; map: Mapping };
type Doc = { id: string; file: File; target: string; kind: string; expires: string };

const SHEETS = /\.(csv|tsv|txt|xlsx)$/i;
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const uid = () => Math.random().toString(36).slice(2);

async function readSpreadsheet(file: File): Promise<{ name: string; rows: Rows }[]> {
  if (/\.xlsx$/i.test(file.name)) {
    const { default: readXlsx } = await import("read-excel-file/browser");
    return (await readXlsx(file)).map((s) => ({ name: s.sheet, rows: s.data as Rows }));
  }
  return [{ name: "", rows: parseDelimited(await file.text()) }];
}

function Drop({ label, hint, accept, onFiles }: { label: string; hint: string; accept: string; onFiles: (f: File[]) => void }) {
  const [over, setOver] = useState(false);
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    onFiles(Array.from(e.dataTransfer.files));
  };
  return (
    <label
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      className={`flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors focus-within:border-ink ${over ? "border-accent bg-accent/10" : "border-line hover:border-ink"}`}
    >
      <span className="font-semibold">{label}</span>
      <span className="text-sm text-ink-soft">{hint}</span>
      <input
        type="file"
        multiple
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
    </label>
  );
}

function template(kind: ImportKind) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([TEMPLATES[kind]], { type: "text/csv" }));
  a.download = `whscomply-${kind}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function ImportPage() {
  const s = useStore();
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [problem, setProblem] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [filed, setFiled] = useState("");
  const [plantProject, setPlantProject] = useState("");
  const [busy, setBusy] = useState(false);

  if (!isAdmin(myRole(s.members))) {
    return (
      <>
        <PageHeading title="Import data" />
        <Card>
          <EmptyState title="Ask an admin" body="Only admins can import records into the business." />
        </Card>
      </>
    );
  }

  const have = { projects: s.projects, subs: s.subs, workers: s.workers, plant: s.plant };
  const planned = sheets.map((x) => ({ ...x, items: x.table.kind ? planItems(x.table.kind, x.table, have, x.map) : [] }));
  const ready = planned.reduce((n, x) => n + x.items.filter((i) => i.status !== "skip").length, 0);
  const open = s.projects.filter((p) => !p.closedAt);
  const needsProject = planned.some((x) => x.table.kind === "plant");

  async function addSheets(files: File[]) {
    setProblem("");
    setResult(null);
    for (const file of files) {
      if (!SHEETS.test(file.name)) {
        setProblem(`${file.name} is not a CSV or Excel (.xlsx) file. In older Excel, use Save as and pick .xlsx. Certificates go in the box below.`);
        continue;
      }
      try {
        const read = await readSpreadsheet(file);
        const found = read.flatMap((sheet) => {
          if (sheet.rows.length < 2) return [];
          const table = readTable(sheet.rows, sheet.name || file.name);
          return [{ id: uid(), source: read.length > 1 ? `${file.name}, ${sheet.name}` : file.name, table, map: table.kind ? mapColumns(table.kind, table.headers) : {} }];
        });
        if (found.length) setSheets((now) => [...now, ...found]);
        else setProblem(`${file.name} has no rows under its headings.`);
      } catch {
        setProblem(`${file.name} could not be read. Try saving it as CSV.`);
      }
    }
  }

  const change = (id: string, patch: Partial<Sheet>) => setSheets((now) => now.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  function run() {
    const done = applyImport(
      planned.flatMap((x) => (x.table.kind ? [{ kind: x.table.kind, items: x.items }] : [])),
      have,
      s,
      { business: s.settings.company.name, manager: me.name, plantProject },
    );
    setResult(done);
    setSheets([]);
  }

  function addDocs(files: File[]) {
    setFiled("");
    setDocs((now) => [
      ...now,
      ...files.map((file) => {
        const g = guessFile(file.name, s.subs, s.workers);
        return { id: uid(), file, target: g.target ? `${g.target.type}:${g.target.id}` : "", kind: g.kind, expires: g.expires };
      }),
    ]);
  }

  const complete = docs.filter((d) => d.target && d.kind);

  async function saveDocs() {
    setBusy(true);
    setProblem("");
    const saved: string[] = [];
    for (const d of complete) {
      const [type, id] = d.target.split(":");
      try {
        const files = [await saveAttachment(await prepareImage(d.file))];
        if (type === "sub") s.addDoc(id, { kind: d.kind, expires: d.expires || null, files });
        else {
          // a card for a ticket already recorded goes onto it, not beside it
          const held = s.workers.find((w) => w.id === id)?.tickets.find((t) => t.kind === d.kind);
          if (held) s.removeTicket(id, held.id);
          s.addTicket(id, { kind: d.kind, number: held?.number ?? "", expires: d.expires || held?.expires || null, files: [...(held?.files ?? []), ...files] });
        }
        saved.push(d.id);
      } catch (x) {
        setProblem(`${d.file.name}: ${(x as Error).message || "could not be saved"}`);
      }
    }
    setDocs((now) => now.filter((d) => !saved.includes(d.id)));
    setFiled(`${count(saved.length, "file")} sorted.`);
    setBusy(false);
  }

  const setDoc = (id: string, patch: Partial<Doc>) => setDocs((now) => now.map((d) => (d.id === id ? { ...d, ...patch } : d)));

  return (
    <>
      <PageHeading title="Import data" sub="Bring your records from other software. Upload what you can export, check what we found, then import." />
      <div className="space-y-6">
        {problem && (
          <p role="alert" className="rounded-xl border border-accent bg-accent/10 px-4 py-3 text-sm">
            {problem}
          </p>
        )}

        <Card>
          <CardHead title="1. Spreadsheets" sub="Projects, subcontractors, workers and tickets, plant. Columns are matched for you." />
          <div className="space-y-5 p-5">
            <Drop label="Drop your exports here, or click to choose" hint="CSV or Excel (.xlsx), several at once is fine" accept=".csv,.tsv,.txt,.xlsx" onFiles={addSheets} />
            <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
              No export? Start from a blank one:
              {IMPORT_ORDER.map((k) => (
                <button key={k} type="button" onClick={() => template(k)} className="font-semibold text-ink underline underline-offset-4">
                  {KIND_LABEL[k]}
                </button>
              ))}
            </div>

            {result && (
              <div role="status" className="rounded-xl border border-line bg-tint px-4 py-3 text-sm">
                <p className="font-semibold">
                  Imported {count(result.added.projects, "project")}, {count(result.added.subcontractors, "subcontractor")}, {count(result.added.workers, "worker")} and {count(result.added.plant, "plant item")}.
                  {result.updated > 0 && ` Added tickets to ${count(result.updated, "worker")} already here.`}
                </p>
                {result.notes.map((n) => (
                  <p key={n} className="mt-1">{n}</p>
                ))}
              </div>
            )}

            {planned.map((x) => {
              const kind = x.table.kind;
              const added = x.items.filter((i) => i.status === "new").length;
              const updated = x.items.filter((i) => i.status === "update").length;
              const skipped = x.items.length - added - updated;
              return (
                <section key={x.id} className="rounded-2xl border border-line">
                  <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
                    <h3 className="min-w-0 flex-1 truncate font-semibold">{x.source}</h3>
                    <label className="flex items-center gap-2 whitespace-nowrap text-sm">
                      This is a list of
                      <Select
                        value={kind ?? ""}
                        onChange={(e) => {
                          const next = (e.target.value || null) as ImportKind | null;
                          change(x.id, { table: { ...x.table, kind: next }, map: next ? mapColumns(next, x.table.headers) : {} });
                        }}
                        className={field}
                      >
                        <option value="">Choose…</option>
                        {IMPORT_ORDER.map((k) => (
                          <option key={k} value={k}>{KIND_LABEL[k]}</option>
                        ))}
                      </Select>
                    </label>
                    <button type="button" onClick={() => setSheets((now) => now.filter((o) => o.id !== x.id))} className="text-xs font-semibold text-ink-soft hover:text-ink">
                      Remove
                    </button>
                  </div>

                  {!kind ? (
                    <p className="px-4 py-3 text-sm text-ink-soft">We could not tell what this is. Choose what it lists.</p>
                  ) : (
                    <>
                      <p className="flex flex-wrap items-center gap-2 px-4 pt-3 text-sm">
                        <Pill tone="ok">{added} new</Pill>
                        {updated > 0 && <Pill tone="ok">{updated} gain tickets</Pill>}
                        {skipped > 0 && <Pill>{skipped} skipped</Pill>}
                      </p>
                      <ul className="divide-y divide-line px-4 text-sm">
                        {x.items.slice(0, 8).map((i, n) => (
                          <li key={n} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                            <span className={i.status === "skip" ? "text-ink-soft line-through" : "font-semibold"}>{i.name || "Unnamed row"}</span>
                            <span className="text-xs text-ink-soft">
                              {i.note ||
                                [i.values.trade, i.values.role, i.values.company, i.values.address, i.values.kind, i.values.project, i.tickets.length ? count(i.tickets.length, "ticket") : ""]
                                  .filter(Boolean)
                                  .join(" · ")}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {x.items.length > 8 && <p className="px-4 pb-2 text-xs text-ink-soft">and {x.items.length - 8} more</p>}
                      <details className="border-t border-line">
                        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Check the columns</summary>
                        <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-3">
                          {FIELDS[kind].map((f) => (
                            <label key={f.key} className="text-xs font-semibold">
                              {f.label}
                              <Select
                                value={String(x.map[f.key] ?? "")}
                                onChange={(e) => {
                                  const map = { ...x.map };
                                  if (e.target.value === "") delete map[f.key];
                                  else map[f.key] = Number(e.target.value);
                                  change(x.id, { map });
                                }}
                                className={field}
                              >
                                <option value="">Not in this file</option>
                                {x.table.headers.map((h, i) => (
                                  <option key={i} value={String(i)}>{h || `Column ${i + 1}`}</option>
                                ))}
                              </Select>
                            </label>
                          ))}
                        </div>
                      </details>
                    </>
                  )}
                </section>
              );
            })}

            {needsProject && open.length > 0 && (
              <label className="block max-w-sm text-sm font-semibold">
                Project for plant that does not name one
                <Select value={plantProject} onChange={(e) => setPlantProject(e.target.value)} className={field}>
                  <option value="">Leave it out</option>
                  {open.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </Select>
              </label>
            )}

            {sheets.length > 0 && (
              <div className="flex flex-wrap gap-3">
                <button type="button" disabled={!ready} onClick={run} className={btnDark}>
                  Import {count(ready, "record")}
                </button>
                <button type="button" onClick={() => setSheets([])} className={btnLight}>
                  Start again
                </button>
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHead title="2. Certificates and files" sub="Upload them all at once. We read each file name to work out whose it is, what it is and when it expires." />
          <div className="space-y-4 p-5">
            <Drop label="Drop certificates here, or click to choose" hint="PDFs and photos, for example “Apex Scaffolding public liability 30-06-2027.pdf”" accept=".pdf,.png,.jpg,.jpeg,.heic,.doc,.docx" onFiles={addDocs} />
            {filed && <p role="status" className="text-sm font-semibold">{filed}</p>}
            {docs.length > 0 && (
              <>
                <ul className="divide-y divide-line">
                  {docs.map((d) => {
                    const person = d.target.startsWith("worker:");
                    return (
                      <li key={d.id} className="grid items-end gap-3 py-3 lg:grid-cols-[1.4fr_1.2fr_1.2fr_1fr_auto]">
                        <div className="min-w-0 self-center">
                          <p className="truncate text-sm font-semibold">{d.file.name}</p>
                          {!(d.target && d.kind) && <Pill tone="owed">Needs a look</Pill>}
                        </div>
                        <label className="text-xs font-semibold">
                          Belongs to
                          <Select value={d.target} onChange={(e) => setDoc(d.id, { target: e.target.value, ...(e.target.value.startsWith("worker:") !== person ? { kind: "" } : {}) })} className={field}>
                            <option value="">Choose…</option>
                            {s.subs.map((x) => (
                              <option key={x.id} value={`sub:${x.id}`}>{x.name}</option>
                            ))}
                            {s.workers.map((w) => (
                              <option key={w.id} value={`worker:${w.id}`}>{w.name}</option>
                            ))}
                          </Select>
                        </label>
                        <label className="text-xs font-semibold">
                          What it is
                          <Select value={d.kind} onChange={(e) => setDoc(d.id, { kind: e.target.value })} className={field}>
                            <option value="">Choose…</option>
                            {(person ? TICKET_KINDS : DOC_KINDS).map((k) => (
                              <option key={k} value={k}>{k}</option>
                            ))}
                          </Select>
                        </label>
                        <label className="text-xs font-semibold">
                          Expires
                          <input type="date" value={d.expires} onChange={(e) => setDoc(d.id, { expires: e.target.value })} className={field} />
                        </label>
                        <button type="button" onClick={() => setDocs((now) => now.filter((o) => o.id !== d.id))} className="pb-3 text-xs font-semibold text-ink-soft hover:text-ink">
                          Remove
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <button type="button" disabled={!complete.length || busy} onClick={saveDocs} className={btnDark}>
                  {busy ? "Saving…" : `Save ${count(complete.length, "file")}`}
                </button>
              </>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
