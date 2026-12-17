"use client";

import { useState } from "react";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { Select } from "@/components/app/Select";
import { btnDark, btnLight, Card, CardHead, EmptyState, Field, field, PageHeading } from "@/components/app/ui";
import { addLocation, countAt, nodesOf, parseList, remap, removeLocation, renameLocation } from "@/lib/locations";

export default function LocationsPage() {
  const s = useScope();
  const open = s.projects.filter((p) => !p.closedAt);
  const [picked, setPicked] = useState("");
  const project = s.all ? (open.find((p) => p.id === picked) ?? open[0]) : s.project;
  const [adding, setAdding] = useState<string | null | undefined>(undefined); // undefined: closed, null: top level
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [paste, setPaste] = useState("");
  const [from, setFrom] = useState("");

  if (!project) return <EmptyState title="No project yet." body="Create a project first, then list its levels and rooms here." />;
  const paths = project.locations ?? [];
  const nodes = nodesOf(paths);
  const defects = s.defects.filter((d) => d.projectId === project.id);
  const actions = s.actions.filter((a) => a.projectId === project.id);
  const permits = s.permits.filter((p) => p.projectId === project.id);
  const save = (next: string[], what: string) => s.updateProject(project.id, { locations: next }, what);
  const done = (msg = "") => {
    setAdding(undefined);
    setRenaming(null);
    setName("");
    setError("");
    setNotice(msg);
  };

  const add = () => {
    const r = addLocation(paths, adding ?? null, name);
    if ("error" in r) return setError(r.error);
    save(r.paths, "the levels and areas");
    // stay open on the same parent so a run of rooms goes in quickly
    setName("");
    setError("");
    setNotice(`Added ${name.trim()}.`);
  };

  const rename = (path: string) => {
    const r = renameLocation(paths, path, name);
    if ("error" in r) return setError(r.error);
    save(r.paths, "the levels and areas");
    let n = 0;
    for (const d of defects) {
      const to = remap(d.location, r.from, r.to);
      if (to !== d.location) {
        s.patch("defects", d.id, { location: to });
        n++;
      }
    }
    for (const a of actions) {
      const to = a.location ? remap(a.location, r.from, r.to) : "";
      if (a.location && to !== a.location) {
        s.updateAction(a.id, { location: to });
        n++;
      }
    }
    done(`Renamed to ${r.to}.${n ? ` ${n} defect${n === 1 ? "" : "s"} and actions followed it.` : ""}`);
  };

  const remove = (path: string) => {
    const inside = nodes.filter((x) => x.path === path || x.path.startsWith(`${path} › `)).length;
    const used = countAt(path, defects) + countAt(path, actions) + countAt(path, permits);
    if (!window.confirm(`Remove ${path}${inside > 1 ? ` and the ${inside - 1} place${inside === 2 ? "" : "s"} inside it` : ""}?${used ? ` ${used} record${used === 1 ? "" : "s"} already use it and will keep the name as written.` : ""}`)) return;
    save(removeLocation(paths, path), "the levels and areas");
    done(`Removed ${path}.`);
  };

  const importList = () => {
    const incoming = parseList(paste);
    if (!incoming.length) return setError("Paste at least one level or room.");
    const next = [...nodes.map((x) => x.path)];
    let added = 0;
    for (const p of incoming) {
      if (!nodesOf(next).some((x) => x.path.toLowerCase() === p.toLowerCase())) {
        next.push(p);
        added++;
      }
    }
    save(nodesOf(next).map((x) => x.path), "the levels and areas");
    setPaste("");
    done(`${added} new place${added === 1 ? "" : "s"} added.`);
  };

  const copyFrom = () => {
    const src = s.projects.find((p) => p.id === from)?.locations ?? [];
    const next = nodesOf([...paths, ...src]).map((x) => x.path);
    save(next, "the levels and areas");
    setFrom("");
    done(`Copied from ${s.projects.find((p) => p.id === from)?.name}. Places you already had are kept.`);
  };

  const others = s.projects.filter((p) => p.id !== project.id && (p.locations ?? []).length);

  return (
    <>
      <PageHeading
        title="Locations"
        sub="Name the levels, units and rooms once. Defects, actions and permits then point to the exact place, and you can see what is open where."
        actions={
          <button type="button" onClick={() => { setAdding(null); setName(""); setError(""); }} className={btnDark}>
            <Icon name="plus" className="h-4 w-4" /> Add a level or area
          </button>
        }
      />

      {s.all && (
        <div className="mb-4 max-w-sm">
          <Field label="Project">
            <Select value={project.id} onChange={(e) => { setPicked(e.target.value); done(); }} className={field}>
              {open.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      )}
      {notice && (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-xl bg-tint px-4 py-3 text-sm font-semibold">
          <Icon name="check" className="h-4 w-4" /> {notice}
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card>
          <CardHead title={project.name} sub={`${nodes.length} place${nodes.length === 1 ? "" : "s"}`} />
          {adding === null && (
            <AddRow label="New level or area at the top" name={name} setName={setName} onAdd={add} onCancel={() => done()} error={error} />
          )}
          {nodes.length === 0 && adding !== null ? (
            <EmptyState title="No levels or areas yet." body="Add a level to start, or paste a list from your drawings on the right." />
          ) : (
            <ul>
              {nodes.map((n) => {
                const d = countAt(n.path, defects.filter((x) => x.status !== "Closed"));
                const a = countAt(n.path, actions.filter((x) => x.status === "Open"));
                const p = countAt(n.path, permits.filter((x) => x.status === "Approved" || x.status === "Requested"));
                return (
                  <li key={n.path} className="border-b border-line last:border-0">
                    <div className="flex flex-wrap items-center gap-2 py-2.5 pr-3" style={{ paddingLeft: `${1.25 + n.depth * 1.5}rem` }}>
                      {n.depth > 0 && <span aria-hidden="true" className="text-ink-soft">↳</span>}
                      {renaming === n.path ? (
                        <span className="flex min-w-0 flex-1 gap-2">
                          <input autoFocus aria-label="New name" className={`${field} !py-1.5`} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && rename(n.path)} />
                          <button type="button" className={`${btnDark} !px-3 !py-1.5 text-xs`} onClick={() => rename(n.path)}>
                            Save
                          </button>
                          <button type="button" className={`${btnLight} !px-3 !py-1.5 text-xs`} onClick={() => done()}>
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <>
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{n.name}</span>
                          <span className="flex gap-1.5 text-[11px] font-semibold text-ink-soft">
                            {d > 0 && <span className="rounded-full bg-tint px-2 py-0.5">{d} defect{d === 1 ? "" : "s"}</span>}
                            {a > 0 && <span className="rounded-full bg-tint px-2 py-0.5">{a} action{a === 1 ? "" : "s"}</span>}
                            {p > 0 && <span className="rounded-full bg-tint px-2 py-0.5">{p} permit{p === 1 ? "" : "s"}</span>}
                          </span>
                          <span className="flex">
                            <IconBtn label={`Add a place inside ${n.path}`} icon="plus" onClick={() => { setAdding(n.path); setName(""); setError(""); }} />
                            <IconBtn label={`Rename ${n.path}`} icon="pencil" onClick={() => { setRenaming(n.path); setName(n.name); setError(""); setAdding(undefined); }} />
                            <IconBtn label={`Remove ${n.path}`} icon="trash" onClick={() => remove(n.path)} />
                          </span>
                        </>
                      )}
                    </div>
                    {renaming === n.path && error && <p role="alert" className="px-5 pb-2 text-sm font-semibold text-red-600">{error}</p>}
                    {adding === n.path && <AddRow label={`New place inside ${n.name}`} name={name} setName={setName} onAdd={add} onCancel={() => done()} error={error} indent={n.depth + 1} />}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="border-t border-line bg-bg px-5 py-3 text-xs text-ink-soft">
            Counts show what is still open at that place and inside it. Permits keep the name they were issued under if you rename a place.
          </p>
        </Card>

        <div className="space-y-6 xl:self-start">
          <Card>
            <CardHead title="Paste a list" sub="One place per line. Indent a line, or use >, to put it inside the one above." />
            <div className="space-y-3 p-5">
              <textarea aria-label="List of levels and rooms" className={`${field} min-h-36 font-mono text-xs`} placeholder={"Level 1\n  Lobby\n  Plant room\nLevel 2 > Unit 205 > Kitchen"} value={paste} onChange={(e) => setPaste(e.target.value)} />
              {!!error && adding === undefined && renaming === null && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}
              <button type="button" className={btnLight} onClick={importList}>
                Add these
              </button>
            </div>
          </Card>
          {others.length > 0 && (
            <Card>
              <CardHead title="Copy from another job" sub="Adds its places to this list. Nothing you have is removed." />
              <div className="flex gap-2 p-5">
                <Select aria-label="Copy from" value={from} onChange={(e) => setFrom(e.target.value)} className={field}>
                  <option value="">Choose a project</option>
                  {others.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
                <button type="button" disabled={!from} className={`${btnLight} disabled:opacity-50`} onClick={copyFrom}>
                  Copy
                </button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function IconBtn({ label, icon, onClick }: { label: string; icon: "plus" | "pencil" | "trash"; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft hover:bg-tint hover:text-ink">
      <Icon name={icon} className="h-4 w-4" />
    </button>
  );
}

function AddRow({ label, name, setName, onAdd, onCancel, error, indent = 0 }: { label: string; name: string; setName: (v: string) => void; onAdd: () => void; onCancel: () => void; error: string; indent?: number }) {
  return (
    <div className="border-b border-line bg-bg py-3 pr-4" style={{ paddingLeft: `${1.25 + indent * 1.5}rem` }}>
      <div className="flex gap-2">
        <input autoFocus aria-label={label} placeholder={label} className={`${field} !py-2`} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onAdd()} />
        <button type="button" className={btnDark} onClick={onAdd}>
          Add
        </button>
        <button type="button" className={btnLight} onClick={onCancel}>
          Done
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
    </div>
  );
}
