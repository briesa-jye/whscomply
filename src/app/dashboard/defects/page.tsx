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
  Pill,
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
const COLUMNS = "lg:grid-cols-[7.5rem_minmax(0,1.6fr)_minmax(0,1fr)_10rem_minmax(0,11rem)]";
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
  const crit = d.priority === "Critical" || d.priority === "High";
  const next = DEFECT_FLOW[DEFECT_FLOW.indexOf(d.status) + 1];
  const move = (to: DefectStatus) =>
    s.patch("defects", d.id, { status: to }, { area: "Defects", projectId: d.projectId, act: `moved the defect ${d.title} to ${to}`, from: d.status, to });

  return (
    <Shell title={d.title} sub={`Raised ${fmtDate(d.raised)} by ${d.raisedBy}`} onClose={onClose} wide>
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          <Pill tone={crit ? "owed" : "neutral"}>{d.priority}</Pill>
          <Pill tone={d.status === "Closed" ? "ok" : "neutral"}>{d.status}</Pill>
          {d.status !== "Closed" && <Pill tone={n < 0 ? "owed" : "neutral"}>{n < 0 ? `Overdue ${-n}d` : `Due ${fmtDate(d.due)}`}</Pill>}
        </div>
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          {[
            ["Project", project],
            ["Location", d.location],
            ["Assigned to", d.assignee],
          ].map(([term, value]) => (
            <div key={term}>
              <dt className="text-xs text-ink-soft">{term}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="whitespace-pre-line text-sm">{d.description}</p>
        <AttachField files={d.files} onChange={(files) => s.patch("defects", d.id, { files })} disabled={d.status === "Closed"} label="Add photos" />
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
          {next && (
            <button type="button" onClick={() => move(next)} className={btnDark}>
              Move to {next}
            </button>
          )}
          {d.status === "Closed" && (
            <button type="button" onClick={() => move("Open")} className={btnLight}>
              Reopen
            </button>
          )}
          <EditButton coll="defects" record={d as never} area="Defects" what={`defect ${d.title}`} fields={EDIT_FIELDS} />
          <button
            type="button"
            onClick={() => {
              if (!window.confirm("Delete this defect?")) return;
              s.remove("defects", d.id);
              onClose();
            }}
            className="ml-auto text-xs font-semibold text-ink-soft underline hover:text-ink"
          >
            Delete
          </button>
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
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <Chips value={f} options={[...FILTERS]} onChange={setF} />
          <span className="text-xs text-ink-soft">
            {list.length} defect{list.length === 1 ? "" : "s"}
          </span>
        </div>
        {list.length === 0 ? (
          <EmptyState
            title="No defects here."
            body="Log defects as you find them so each one has an owner and a due date."
          />
        ) : (
          <>
            <div aria-hidden className={`hidden gap-4 border-b border-line px-5 py-3 text-xs font-semibold lg:grid ${COLUMNS}`}>
              <span>Raised</span>
              <span>Defect</span>
              <span>Where and who</span>
              <span>Photos</span>
              <span>Status</span>
            </div>
            <ul>
              {list.map((d) => {
                const n = daysUntil(d.due);
                const crit = d.priority === "Critical" || d.priority === "High";
                const photos = d.files.filter((x) => x.mime.startsWith("image/"));
                return (
                  <li
                    key={d.id}
                    onClick={() => show(d.id)}
                    className={`grid cursor-pointer gap-x-4 gap-y-2 border-b border-line px-5 py-4 transition-colors last:border-0 hover:bg-tint lg:items-center ${COLUMNS} ${d.priority === "Critical" && d.status !== "Closed" ? "bg-accent/[0.07] shadow-[inset_3px_0_0_var(--accent)]" : ""}`}
                  >
                    <div className="order-2 text-xs text-ink-soft lg:order-none">
                      <p className="lg:text-sm lg:font-medium lg:text-ink">{fmtDate(d.raised)}</p>
                      <p>{d.raisedBy}</p>
                    </div>
                    <div className="order-1 min-w-0 lg:order-none">
                      <button type="button" className="text-left font-semibold">
                        {d.title}
                      </button>
                      <p className="line-clamp-2 text-sm text-ink-soft">{d.description}</p>
                    </div>
                    <div className="order-3 min-w-0 text-sm lg:order-none">
                      <p className="truncate">{d.assignee}</p>
                      <p className="truncate text-xs text-ink-soft">
                        {s.all && `${projectName(d)} · `}
                        {d.location}
                      </p>
                    </div>
                    <div className={`order-4 items-center gap-1.5 lg:order-none lg:flex ${photos.length ? "flex" : "hidden"}`}>
                      {photos.slice(0, 3).map((x) => (
                        // the row opens the defect, so a press on a photo does the same
                        <Thumb key={x.id} a={x} className="h-11 w-11" onOpen={() => {}} />
                      ))}
                      {photos.length > 3 && <span className="text-xs text-ink-soft">+{photos.length - 3}</span>}
                      {photos.length === 0 && <span className="text-xs text-ink-soft">None</span>}
                    </div>
                    <div className="order-5 flex flex-wrap gap-1.5 lg:order-none">
                      <Pill tone={crit ? "owed" : "neutral"}>{d.priority}</Pill>
                      <Pill tone={d.status === "Closed" ? "ok" : "neutral"}>{d.status}</Pill>
                      {d.status !== "Closed" && <Pill tone={n < 0 ? "owed" : "neutral"}>{n < 0 ? `Overdue ${-n}d` : `Due ${fmtDate(d.due)}`}</Pill>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>
      {adding && <DefectForm onClose={() => setAdding(false)} />}
      {open && <DefectView d={open} project={projectName(open)} onClose={() => router.replace(path, { scroll: false })} />}
    </>
  );
}
