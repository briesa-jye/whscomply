"use client";

import { EditButton } from "@/components/app/EditRecord";
import { AssigneeField } from "@/components/app/AssigneeField";
import { LocationField } from "@/components/app/LocationField";
import { Select } from "@/components/app/Select";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, type ComponentProps } from "react";
import { useAddOpen } from "@/components/app/useAddOpen";
import { Icon } from "@/components/Icons";
import { aiBtn, AiPanel, AiProblem, Busy, Sparkle, useAi, AiFilled, filledItems, useAiFill } from "@/components/app/ai";
import { AttachField, Thumb } from "@/components/app/Attachments";
import { useScope } from "@/components/app/DemoStore";
import { Actions, Shell } from "@/components/app/forms";
import {
  btnDark,
  btnLight,
  Card,
  Chips,
  EmptyState,
  Field,
  field,
  PageHeading,
} from "@/components/app/ui";
import type { DefectDraft } from "@/lib/ai-types";
import {
  me,
  addDays,
  DEFECT_FLOW,
  daysUntil,
  type Defect,
  type DefectPriority,
  type DefectStatus,
} from "@/lib/data";
import type { Attachment } from "@/lib/files";
import { fmtDate, todayISO } from "@/lib/format";

const PRIORITIES: DefectPriority[] = ["Low", "Medium", "High", "Critical"];
const FILTERS = ["Open", "All", "Closed"] as const;
/** In a narrow card each defect stacks; from there up it is a table with the same columns as the header. */
const COLUMNS = "@3xl:grid-cols-[3rem_7.25rem_minmax(0,1.15fr)_minmax(0,1.35fr)_7.75rem_8.75rem]";
const HEAD = "border-l border-line px-3 leading-6";
const CELL = "min-w-0 @3xl:px-3";
const DOT: Record<DefectPriority, string> = { Low: "bg-line", Medium: "bg-ink-soft/50", High: "bg-accent", Critical: "bg-accent" };
const shortDate = (iso: string) => fmtDate(iso).replace(/ \d{4}$/, "");
const weekday = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-AU", { weekday: "short" });
const EDIT_FIELDS: ComponentProps<typeof EditButton>["fields"] = [
  { key: "title", label: "Title", type: "text", required: true, wide: true },
  { key: "location", label: "Where", type: "text", required: true },
  { key: "priority", label: "Priority", type: "select", options: PRIORITIES },
  { key: "assignee", label: "Assigned to", type: "person", required: true },
  { key: "due", label: "Due", type: "date", required: true },
  { key: "description", label: "Description", type: "area" },
];

function DefectForm({ onClose }: { onClose: () => void }) {
  const s = useScope();
  const ai = useAi();
  const [story, setStory] = useState("");
  const [projectId, setProjectId] = useState(s.all ? "" : s.scopeId);
  const [v, setV] = useState({
    title: "",
    description: "",
    location: "",
    priority: "Medium",
    assignee: "",
    due: addDays(7),
  });
  const [files, setFiles] = useState<Attachment[]>([]);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) =>
    setV((p) => ({ ...p, [k]: e.target.value }));
  const filled = useAiFill(v, (p) => setV((x) => ({ ...x, ...p })));
  const proj = s.projects.find((p) => p.id === projectId);
  const assignees = [
    ...s.subs.map((x) => x.name),
    proj?.manager ?? "",
    "Own crew",
  ].filter(Boolean);

  const fill = async () => {
    const r = await ai.run<DefectDraft>("defect", { text: story, assignees });
    if (!r) return;
    filled.fill((p) => ({
      ...p,
      title: r.title || p.title,
      description: r.description || p.description,
      location: r.location || p.location,
      priority: r.priority,
      assignee: r.assignee || p.assignee,
      due: addDays(r.days),
    }));
  };

  return (
    <Shell
      title="Log a defect"
      sub="Describe it and tap AI fill, or type the fields yourself."
      onClose={onClose}
      wide
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          s.add(
            "defects",
            {
              projectId,
              title: v.title,
              description: v.description,
              location: v.location,
              priority: v.priority as DefectPriority,
              assignee: v.assignee,
              due: v.due,
              raised: todayISO(),
              raisedBy: me.name,
              status: "Open",
              files,
            },
            {
              area: "Defects",
              projectId,
              act: `logged the defect ${v.title}`,
              to: "Open",
            },
          );
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <AiPanel
            title="Describe the defect"
            hint="Type it or use your keyboard's microphone. Include where it is and who should fix it."
          >
            <textarea
              value={story}
              onChange={(e) => setStory(e.target.value)}
              rows={2}
              aria-label="Describe the defect"
              placeholder="Cracked tile in the ensuite, unit 12, high priority, Ridgeline to fix by Friday."
              className={field}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={ai.busy || story.trim().length < 8}
                onClick={() => void fill()}
                className={aiBtn}
              >
                <Sparkle /> AI fill
              </button>
              {ai.busy && <Busy label="Working" />}
            </div>
            <AiProblem problem={ai.problem} />
            <AiFilled
              onUndo={filled.undo}
              items={filledItems(filled.keys, { ...v, due: fmtDate(v.due) }, {
                title: "Title",
                description: "Description",
                location: "Location",
                priority: "Priority",
                assignee: "Who should fix it",
                due: "Due",
              })}
            />
          </AiPanel>
        </div>
        <Field label="Title" className="sm:col-span-2">
          <input
            required
            value={v.title}
            onChange={set("title")}
            className={field}
          />
        </Field>
        <Field label="Project">
          <Select
            required
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className={field}
          >
            {s.all && (
              <option value="" disabled>
                Choose a project
              </option>
            )}
            {s.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Location">
          <LocationField projectId={projectId} required value={v.location} onChange={(x) => setV((p) => ({ ...p, location: x }))} />
        </Field>
        <Field label="Priority">
          <Select
            value={v.priority}
            onChange={set("priority")}
            className={field}
          >
            {PRIORITIES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
        </Field>
        <Field label="Assigned to">
          <AssigneeField required value={v.assignee} onChange={(x) => setV((p) => ({ ...p, assignee: x }))} />
        </Field>
        <Field label="Due">
          <input
            type="date"
            required
            value={v.due}
            onChange={set("due")}
            className={field}
          />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <textarea
            required
            rows={3}
            value={v.description}
            onChange={set("description")}
            className={field}
          />
        </Field>
        <div className="sm:col-span-2">
          <p className="mb-1 text-sm font-medium">Photos</p>
          <AttachField files={files} onChange={setFiles} />
        </div>
        <div className="sm:col-span-2">
          <Actions onClose={onClose} submit="Log defect" />
        </div>
      </form>
    </Shell>
  );
}

/** One defect opened from the list: everything about it, and what can be done with it. */
function DefectView({ d, project, onClose }: { d: Defect; project: string; onClose: () => void }) {
  const s = useScope();
  const n = daysUntil(d.due);
  const next = DEFECT_FLOW[DEFECT_FLOW.indexOf(d.status) + 1];
  const move = (to: DefectStatus) =>
    s.patch("defects", d.id, { status: to }, { area: "Defects", projectId: d.projectId, act: `moved the defect ${d.title} to ${to}`, from: d.status, to });

  const step = DEFECT_FLOW.indexOf(d.status);
  const late = d.status !== "Closed" && n < 0;

  return (
    <Shell title={d.title} sub={`${project} · ${d.location}`} onClose={onClose} bare>
      <div className="grid items-start gap-4 @3xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-4">
          <Card>
            <div className="px-6 py-5">
              <h2 className="text-sm font-semibold text-ink-soft">Description</h2>
              <p className="mt-2 whitespace-pre-line leading-7">{d.description}</p>
            </div>
          </Card>
          <Card>
            <div className="@container px-6 py-5">
              <h2 className="mb-3 text-sm font-semibold text-ink-soft">
                Photos{d.files.length > 0 && ` (${d.files.length})`}
              </h2>
              {d.status === "Closed" && d.files.length === 0 && <p className="text-sm text-ink-soft">No photos were added.</p>}
              <AttachField gallery files={d.files} onChange={(files) => s.patch("defects", d.id, { files })} disabled={d.status === "Closed"} label="Add photos" />
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <div className="p-5">
              <h2 className="text-sm font-semibold text-ink-soft">Progress</h2>
              <ol className="mt-3">
                {DEFECT_FLOW.map((name, i) => {
                  const done = i < step || d.status === "Closed";
                  const now = i === step && d.status !== "Closed";
                  return (
                    <li key={name} aria-current={i === step ? "step" : undefined} className="relative flex items-center gap-3 pb-4 text-sm last:pb-0">
                      {i < DEFECT_FLOW.length - 1 && <span aria-hidden className={`absolute left-[0.6875rem] top-6 h-[calc(100%-1.5rem)] w-px ${done ? "bg-ink" : "bg-line"}`} />}
                      <span aria-hidden className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${done ? "border-ink bg-ink text-bg" : now ? "border-accent" : "border-line"}`}>
                        {done ? <Icon name="check" className="h-3.5 w-3.5" /> : now ? <span className="h-2.5 w-2.5 rounded-full bg-accent" /> : null}
                      </span>
                      <span className={now ? "font-semibold" : done ? "" : "text-ink-soft"}>{name}</span>
                    </li>
                  );
                })}
              </ol>
              {next && (
                <button type="button" onClick={() => move(next)} className={`${btnDark} mt-5 w-full justify-center`}>
                  Move to {next}
                </button>
              )}
              {d.status === "Closed" && (
                <button type="button" onClick={() => move("Open")} className={`${btnLight} mt-5 w-full justify-center`}>
                  Reopen
                </button>
              )}
            </div>
          </Card>

          <Card>
            <div className="px-5 py-2">
              <dl className="divide-y divide-line text-sm">
                {[
                  [
                    "Priority",
                    <span key="p" className="inline-flex items-center gap-2">
                      <span aria-hidden className={`h-2 w-2 rounded-full ${DOT[d.priority]}`} />
                      {d.priority}
                    </span>,
                  ],
                  [
                    "Due",
                    <span key="d" className={late ? "text-accent-ink" : ""}>
                      {fmtDate(d.due)}
                      {late && ` · ${-n}d overdue`}
                    </span>,
                  ],
                  ["Assigned to", d.assignee],
                  ["Project", project],
                  ["Location", d.location],
                  ["Raised by", d.raisedBy],
                  ["Raised", fmtDate(d.raised)],
                ].map(([term, value]) => (
                  <div key={String(term)} className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="shrink-0 text-ink-soft">{term}</dt>
                    <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Card>

          <div className="flex items-center justify-between px-1">
            <EditButton coll="defects" record={d as never} area="Defects" what={`defect ${d.title}`} fields={EDIT_FIELDS} />
            <button
              type="button"
              onClick={() => {
                if (!window.confirm("Delete this defect?")) return;
                s.remove("defects", d.id);
                onClose();
              }}
              className="text-xs font-semibold text-ink-soft underline hover:text-ink"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </Shell>
  );
}

export default function DefectsPage() {
  const s = useScope();
  const [f, setF] = useState<(typeof FILTERS)[number]>("Open");
  const [adding, setAdding] = useAddOpen();

  const list = s.defectsIn
    .filter(
      (d) =>
        f === "All" ||
        (f === "Closed" ? d.status === "Closed" : d.status !== "Closed"),
    )
    .sort(
      (a, b) =>
        PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority) ||
        a.due.localeCompare(b.due),
    );

  const router = useRouter();
  const path = usePathname();
  const openId = useSearchParams().get("defect");
  const open = s.defectsIn.find((d) => d.id === openId);
  const show = (id: string) => router.push(`${path}?defect=${id}`, { scroll: false });
  const projectName = (d: Defect) => s.projects.find((p) => p.id === d.projectId)?.name ?? "";
  const [ticked, setTicked] = useState<string[]>([]);
  // only what is on screen counts, so a filter change can't act on rows nobody can see
  const selected = list.filter((d) => ticked.includes(d.id));
  const tick = (id: string) => setTicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]));
  const advance = () => {
    for (const d of selected) {
      const to = DEFECT_FLOW[DEFECT_FLOW.indexOf(d.status) + 1];
      if (to) s.patch("defects", d.id, { status: to }, { area: "Defects", projectId: d.projectId, act: `moved the defect ${d.title} to ${to}`, from: d.status, to });
    }
    setTicked([]);
  };
  const removeSelected = () => {
    if (!window.confirm(`Delete ${selected.length} defect${selected.length === 1 ? "" : "s"}?`)) return;
    for (const d of selected) s.remove("defects", d.id);
    setTicked([]);
  };

  return (
    <>
      <PageHeading
        title="Defects"
        sub="Log and close defects, with photos, a location and someone responsible. Critical ones, such as missing edge protection, rise to the top."
        actions={
          <button
            type="button"
            onClick={() => setAdding(true)}
            className={btnDark}
          >
            <Icon name="plus" className="h-4 w-4" /> Log defect
          </button>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <Chips value={f} options={[...FILTERS]} onChange={setF} />
          <span className="text-sm text-ink-soft">
            {list.length} defect{list.length === 1 ? "" : "s"}
          </span>
        </div>
        {list.length === 0 ? (
          <EmptyState
            title="No defects here."
            body="Log defects as you find them so each one has an owner and a due date."
          />
        ) : (
          <div className="@container">
            <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-5 py-3 text-sm">
              <label className="flex cursor-pointer items-center gap-3 font-semibold">
                <input
                  type="checkbox"
                  checked={selected.length === list.length}
                  onChange={() => setTicked(selected.length === list.length ? [] : list.map((d) => d.id))}
                  className="h-5 w-5 accent-[var(--accent)]"
                />
                {selected.length} selected
              </label>
              {selected.length > 0 && (
                <>
                  {selected.some((d) => d.status !== "Closed") && (
                    <button type="button" onClick={advance} className={`${btnLight} !px-3 !py-1.5 text-xs`}>
                      Move to next step
                    </button>
                  )}
                  <button type="button" onClick={removeSelected} className="text-xs font-semibold text-ink-soft underline hover:text-ink">
                    Delete
                  </button>
                </>
              )}
            </div>
            <div aria-hidden className={`hidden border-b border-line py-5 text-sm font-semibold @3xl:grid ${COLUMNS}`}>
              <span />
              <span className={HEAD}>Date</span>
              <span className={HEAD}>Where and who</span>
              <span className={HEAD}>Defect</span>
              <span className={HEAD}>Photos</span>
              <span className={HEAD}>Status</span>
            </div>
            <ul>
              {list.map((d) => {
                const n = daysUntil(d.due);
                const photos = d.files.filter((x) => x.mime.startsWith("image/"));
                const late = d.status !== "Closed" && n < 0;
                return (
                  <li
                    key={d.id}
                    onClick={() => show(d.id)}
                    className={`relative grid cursor-pointer gap-y-3 border-b border-line py-5 pl-14 pr-5 transition-colors last:border-0 hover:bg-tint @3xl:items-center @3xl:gap-y-0 @3xl:px-0 @3xl:py-6 ${COLUMNS} ${ticked.includes(d.id) ? "bg-tint" : d.priority === "Critical" && d.status !== "Closed" ? "bg-accent/[0.05]" : ""}`}
                  >
                    {/* ticking a row must not open it */}
                    <label onClick={(e) => e.stopPropagation()} className="absolute left-2 top-3 flex h-11 w-11 cursor-pointer items-center justify-center @3xl:static @3xl:ml-2">
                      <input type="checkbox" aria-label={`Select ${d.title}`} checked={ticked.includes(d.id)} onChange={() => tick(d.id)} className="h-5 w-5 accent-[var(--accent)]" />
                    </label>
                    <div className={`${CELL} order-2 text-sm @3xl:order-none`}>
                      <p className="font-medium">
                        {weekday(d.raised)} {shortDate(d.raised)}
                      </p>
                      <p className="mt-0.5 text-ink-soft">{d.raisedBy}</p>
                    </div>
                    <div className={`${CELL} order-3 text-sm @3xl:order-none`}>
                      <p className="flex items-start gap-2">
                        <Icon name="user" className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" />
                        <span className="line-clamp-2">{d.assignee}</span>
                      </p>
                      <p className="mt-1.5 flex items-start gap-2 text-ink-soft">
                        <Icon name="pin" className="mt-0.5 h-4 w-4 shrink-0" />
                        <span className="line-clamp-2" title={s.all ? `${projectName(d)} · ${d.location}` : d.location}>
                          {s.all && `${projectName(d)} · `}
                          {d.location}
                        </span>
                      </p>
                    </div>
                    <div className={`${CELL} order-1 @3xl:order-none`}>
                      <button type="button" className="text-left text-sm font-semibold leading-6">
                        {d.title}
                      </button>
                      <p className="mt-0.5 line-clamp-2 text-sm leading-6 text-ink-soft">{d.description}</p>
                    </div>
                    <div className={`${CELL} order-4 items-center gap-1.5 @3xl:order-none @3xl:flex ${photos.length ? "flex" : "hidden"}`}>
                      {photos.slice(0, 2).map((x) => (
                        // the row opens the defect, so a press on a photo does the same
                        <Thumb key={x.id} a={x} className="h-9 w-9" onOpen={() => {}} />
                      ))}
                      {photos.length > 2 && <span className="text-sm text-ink-soft">+{photos.length - 2}</span>}
                      {photos.length === 0 && <span className="text-sm text-ink-soft">None</span>}
                    </div>
                    <div className={`${CELL} order-5 text-sm @3xl:order-none`}>
                      <p className="flex items-center gap-2 font-medium">
                        <span aria-hidden title={`${d.priority} priority`} className={`h-2 w-2 shrink-0 rounded-full ${DOT[d.priority]}`} />
                        <span>{d.status}</span>
                      </p>
                      <p className="mt-0.5 text-ink-soft">{d.priority}</p>
                      <p className={`mt-0.5 ${late ? "font-semibold text-accent-ink" : "text-ink-soft"}`}>{late ? `${-n}d overdue` : `Due ${shortDate(d.due)}`}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Card>
      {adding && <DefectForm onClose={() => setAdding(false)} />}
      {open && <DefectView d={open} project={projectName(open)} onClose={() => router.replace(path, { scroll: false })} />}
    </>
  );
}
