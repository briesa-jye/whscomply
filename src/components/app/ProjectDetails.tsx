"use client";

import { useState } from "react";
import { Icon } from "../Icons";
import { useStore } from "./DemoStore";
import {
  btnDark,
  btnLight,
  Card,
  CardHead,
  Field,
  field,
} from "./ui";
import type { Project, ProjectStatus } from "@/lib/data";
import { fmtDate } from "@/lib/format";

const STATUSES: ProjectStatus[] = ["Starting", "Live", "Handover", "Complete"];

type Draft = {
  name: string;
  address: string;
  client: string;
  stage: string;
  manager: string;
  status: ProjectStatus;
  start: string;
  assembly: string;
  hospital: string;
  emergencyContact: string;
  wardens: string;
};

const draftOf = (p: Project): Draft => ({
  name: p.name,
  address: p.address,
  client: p.client,
  stage: p.stage,
  manager: p.manager,
  status: p.status,
  start: p.start,
  assembly: p.assembly,
  hospital: p.hospital,
  emergencyContact: p.emergencyContact,
  wardens: p.wardens,
});

/** The project's own details: who, where, emergency arrangements, and the levels and areas used to say where things are. */
export function ProjectDetails({
  project: p,
  readOnly,
}: {
  project: Project;
  readOnly: boolean;
}) {
  const s = useStore();
  const [editing, setEditing] = useState(false);
  const [d, setD] = useState<Draft>(() => draftOf(p));
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const missing = (Object.keys(d) as (keyof Draft)[]).filter(
    (k) => !String(d[k]).trim(),
  );

  const view: [string, string][] = [
    ["Client", p.client],
    ["Stage", p.stage],
    ["Manager", p.manager],
    ["Started", fmtDate(p.start)],
    ["Assembly point", p.assembly],
    ["Nearest hospital", p.hospital],
    ["Emergency contact", p.emergencyContact],
    ["Wardens", p.wardens],
  ];

  const text = (k: keyof Draft, label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <input
        value={d[k]}
        onChange={(e) => set({ [k]: e.target.value } as Partial<Draft>)}
        className={field}
      />
    </Field>
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHead
          title="Project details"
          sub="What the project is, who runs it, and the emergency arrangements shown at induction."
          right={
            !readOnly &&
            !editing && (
              <button
                type="button"
                onClick={() => {
                  setD(draftOf(p));
                  setEditing(true);
                }}
                className={`${btnLight} !px-3 !py-1.5 text-xs`}
              >
                Edit
              </button>
            )
          }
        />
        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (missing.length > 0) return;
              s.updateProject(p.id, {
                name: d.name.trim(),
                address: d.address.trim(),
                client: d.client.trim(),
                stage: d.stage.trim(),
                manager: d.manager.trim(),
                status: d.status,
                start: d.start,
                assembly: d.assembly.trim(),
                hospital: d.hospital.trim(),
                emergencyContact: d.emergencyContact.trim(),
                wardens: d.wardens.trim(),
              });
              setEditing(false);
            }}
            className="space-y-4 p-5"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              {text("name", "Project name")}
              {text("address", "Site address")}
              {text("client", "Client")}
              {text("manager", "Project manager")}
              {text("stage", "Stage", "for example Structure or Fit-out")}
              <Field label="Status">
                <select
                  value={d.status}
                  onChange={(e) =>
                    set({ status: e.target.value as ProjectStatus })
                  }
                  className={field}
                >
                  {STATUSES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label="Start date">
                <input
                  type="date"
                  value={d.start}
                  onChange={(e) => set({ start: e.target.value })}
                  className={field}
                />
              </Field>
              {text("assembly", "Assembly point")}
              {text("hospital", "Nearest hospital")}
              {text("emergencyContact", "Emergency contact")}
              {text("wardens", "Wardens")}
            </div>
            {missing.length > 0 && (
              <p className="rounded-xl bg-accent/15 px-4 py-2.5 text-xs font-medium">
                Every field is needed. Still empty: {missing.length}.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className={btnLight}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={missing.length > 0}
                className={`${btnDark} disabled:cursor-not-allowed disabled:opacity-40`}
              >
                Save the details
              </button>
            </div>
          </form>
        ) : (
          <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2">
            {view.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-ink-soft">{k}</dt>
                <dd className="text-sm font-semibold">{v || "Not set"}</dd>
              </div>
            ))}
          </dl>
        )}
      </Card>

      <Card>
        <CardHead
          title="Locations"
          sub="Levels and areas, used to say where a hazard, permit or defect is."
        />
        <div className="flex flex-wrap items-center gap-1.5 p-5">
          {p.locations.length === 0 && (
            <span className="text-sm text-ink-soft">None added</span>
          )}
          {p.locations.map((l) => (
            <span
              key={l}
              className="inline-flex items-center gap-1 rounded-full bg-tint px-2.5 py-1 text-xs font-medium"
            >
              {l}
              {!readOnly && (
                <button
                  type="button"
                  aria-label={`Remove ${l}`}
                  onClick={() =>
                    s.updateProject(p.id, {
                      locations: p.locations.filter((x) => x !== l),
                    })
                  }
                  className="text-ink-soft hover:text-ink"
                >
                  <Icon name="close" className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
          {!readOnly && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.currentTarget;
                const v = String(new FormData(f).get("loc") ?? "").trim();
                if (v && !p.locations.includes(v))
                  s.updateProject(p.id, { locations: [...p.locations, v] });
                f.reset();
              }}
            >
              <input
                name="loc"
                aria-label={`Add a location to ${p.name}`}
                placeholder="Add level or area"
                className="w-36 rounded-full border border-dashed border-ink-soft/50 bg-transparent px-3 py-1 text-xs"
              />
            </form>
          )}
        </div>
      </Card>

      <Card>
        <CardHead
          title="Site induction"
          sub="What every worker is shown and acknowledges before they are signed on."
        />
        {p.inductionTopics.length === 0 ? (
          <p className="p-5 text-sm text-ink-soft">No topics set.</p>
        ) : (
          <ul className="list-inside list-disc space-y-1 p-5 text-sm">
            {p.inductionTopics.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
