"use client";

import { useState } from "react";
import { AttachField } from "@/components/app/Attachments";
import { useStore } from "@/components/app/DemoStore";
import { btnLight, Card, CardHead, field, Pill } from "@/components/app/ui";
import type { Attachment } from "@/lib/files";
import { todayISO } from "@/lib/format";
import { plantRequirementsFor, plantRequirementStatus, type RequirementStatus } from "@/lib/requirements";

function Row({ plantId, st }: { plantId: string; st: RequirementStatus }) {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const [expires, setExpires] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const r = st.req;
  const ok = st.problems.length === 0;
  const ready = files.length > 0 && (!r.needsExpiry || !!expires);
  return (
    <li className="space-y-2 px-5 py-3.5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{r.label}</span>
          {r.note && <span className="block text-xs text-ink-soft">{r.note}</span>}
          {!ok && <span className="block text-xs font-medium">{st.problems.join(". ")}</span>}
        </span>
        {ok ? (
          <Pill tone="ok">On file</Pill>
        ) : (
          !open && (
            <button type="button" onClick={() => setOpen(true)} className={`${btnLight} !px-3 !py-1.5 text-xs`}>
              {st.found ? "Replace" : "Add document"}
            </button>
          )
        )}
      </div>
      {open && !ok && (
        <div className="space-y-3 rounded-xl bg-tint p-4">
          {r.needsExpiry && (
            <label className="block text-xs font-medium">
              Expiry date
              <input type="date" min={todayISO()} value={expires} onChange={(e) => setExpires(e.target.value)} className={field} />
            </label>
          )}
          <AttachField files={files} onChange={setFiles} label="Attach the document" />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!ready}
              onClick={() => {
                if (s.addPlantRequirementDoc(plantId, r.id, { expires: r.needsExpiry ? expires : null, files })) {
                  setOpen(false);
                  setExpires("");
                  setFiles([]);
                }
              }}
              className={`${btnLight} disabled:opacity-40`}
            >
              Save document
            </button>
            <button type="button" onClick={() => setOpen(false)} className="text-xs font-semibold underline">
              Cancel
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/**
 * What the builder's own requirements ask of this plant, and what it still has to supply. Plant that was approved
 * before a requirement was added keeps working, but cannot be moved to a site that asks for it until it is supplied.
 * A document added here is checked by the site staff afterwards. Used on the plant profile (builder and
 * subcontractor portal) and on the move page, for the site the plant is going to.
 */
export function PlantRequiredDocs({
  plantId,
  onlyFor,
  title = "Asked for by your requirements",
  sub,
  hideWhenMet = false,
}: {
  plantId: string;
  /** ask only about these sites, for example the one the plant is about to be moved to. Default: its own site and any move under way. */
  onlyFor?: string[];
  title?: string;
  sub?: string;
  hideWhenMet?: boolean;
}) {
  const s = useStore();
  const p = s.plant.find((x) => x.id === plantId);
  const reqs = p
    ? onlyFor
      ? plantRequirementsFor(s.settings.requirements, { ownerId: p.ownerId, projectId: onlyFor[0] ?? p.projectId }, onlyFor.slice(1))
      : plantRequirementsFor(s.settings.requirements, p)
    : [];
  if (!p?.onboarding || reqs.length === 0) return null;
  const status = plantRequirementStatus(reqs, p.onboarding.docs);
  const left = status.filter((x) => x.problems.length > 0).length;
  if (hideWhenMet && left === 0) return null;
  return (
    <Card>
      <CardHead
        title={title}
        sub={sub}
        right={left === 0 ? <Pill tone="ok">All on file</Pill> : <Pill tone="owed">{left} to add</Pill>}
      />
      <ul className="divide-y divide-line">
        {status.map((st) => (
          <Row key={st.req.id} plantId={plantId} st={st} />
        ))}
      </ul>
    </Card>
  );
}
